import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

// Retry helper for transient upstream errors
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('ECONNRESET');
      if (!retryable || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: 'AI service key is missing. Please verify your GEMINI_API_KEY in Settings > Secrets.' };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return { status: 403, message: 'AI API key could not be verified. Please check your key in Settings > Secrets.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'AI quota limit reached. Please try again shortly or upgrade your key billing tier.' };
  }
  if (raw.includes('Request entity too large') || raw.includes('PAYLOAD_TOO_LARGE')) {
    return { status: 413, message: 'PDF file is too large. Please upload a PDF under 12 MB.' };
  }
  return { status: 502, message: `AI processing error: ${raw.slice(0, 260)}` };
}

// Zod validation schemas
const extractPdfSchema = z.object({
  subject: z.enum(['physics', 'chemistry', 'biology']),
  fileName: z.string().min(1).max(200),
  pdfBase64: z.string().min(20).max(20_000_000),
  referenceChapters: z.array(z.string().max(160)).max(80).optional(),
});

const chapterSummarySchema = z.object({
  id: z.string().max(128).optional(),
  subject: z.enum(['physics', 'chemistry', 'biology']),
  subBranch: z.enum(['physics', 'physical', 'organic', 'inorganic', 'botany', 'zoology']),
  name: z.string().min(1).max(180),
  lectureCount: z.number().int().min(0).max(100),
  lecturesCompleted: z.number().int().min(0).max(100),
  recommendedDate: z.string().max(20).optional().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  weightage: z.enum(['low', 'medium', 'high']),
  dppTarget: z.number().int().min(0).max(50),
  dppDone: z.number().int().min(0).max(50),
  pyqTarget: z.number().int().min(0).max(500),
  pyqDone: z.number().int().min(0).max(500),
  isComplete: z.boolean(),
  progressPct: z.number().min(0).max(100),
});

const taskInputSchema = z.object({
  id: z.string().max(128).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subject: z.enum(['physics', 'chemistry', 'biology', 'general']),
  chapterName: z.string().max(180),
  title: z.string().max(220),
  taskType: z.string().max(30),
  estimatedMinutes: z.number().int().min(5).max(600),
  priority: z.enum(['high', 'medium', 'low']),
  status: z.enum(['pending', 'completed', 'backlog']),
});

const generatePlanSchema = z.object({
  studentName: z.string().max(100),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  daysRemaining: z.number().int().min(1).max(1500),
  dailyStudyHours: z.number().min(1).max(18),
  prepLevel: z.enum(['beginner', 'intermediate', 'advanced', 'revision']),
  weeklyTestDay: z.string().max(20),
  daysToGenerate: z.number().int().min(1).max(7).default(4),
  startingAlternateSubject: z.enum(['chemistry', 'physics']).default('chemistry'),
  chapters: z.array(chapterSummarySchema).max(150),
  existingBacklog: z.array(taskInputSchema).max(60),
  revisionsDue: z.array(z.object({
    chapterId: z.string().max(128).optional(),
    chapterName: z.string().max(180),
    subject: z.enum(['physics', 'chemistry', 'biology']),
    subBranch: z.enum(['physics', 'physical', 'organic', 'inorganic', 'botany', 'zoology']),
    intervalDay: z.number().int().min(0).max(180),
  })).max(30),
  weakChapters: z.array(z.string().max(140)).max(30),
  mode: z.enum(['generate', 'reschedule']).default('generate'),
});

const dailyBriefSchema = z.object({
  studentName: z.string().max(100),
  daysRemaining: z.number().int().min(0).max(1500),
  overallProgress: z.number().min(0).max(100),
  pendingToday: z.number().int().min(0).max(200),
  completedToday: z.number().int().min(0).max(200),
  backlogCount: z.number().int().min(0).max(500),
  revisionDueCount: z.number().int().min(0).max(200),
  latestTestScore: z.number().nullable().optional(),
  targetScore: z.number().int().min(100).max(720),
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '22mb' }));

  // Basic security headers (never set X-Frame-Options because preview runs in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Extract syllabus from uploaded PDF using Gemini Interactions API
  app.post('/api/ai/extract-pdf', async (req: Request, res: Response) => {
    try {
      const parsed = extractPdfSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid PDF extraction request.', details: parsed.error.flatten() });
      }

      const { subject, fileName, pdfBase64, referenceChapters = [] } = parsed.data;

      // Strip data URL prefix if present and verify PDF magic header (%PDF-)
      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/, '').trim();
      const headBuf = Buffer.from(cleanBase64.slice(0, 16), 'base64');
      if (!headBuf.toString('utf8').startsWith('%PDF-')) {
        return res.status(400).json({ error: 'Uploaded file does not appear to be a valid PDF document.' });
      }

      const ai = getGeminiClient();

      const allowedSubBranches =
        subject === 'physics'
          ? '["physics"]'
          : subject === 'chemistry'
            ? '["physical", "organic", "inorganic"]'
            : '["botany", "zoology"]';

      const prompt = [
        `You are an expert NEET 2027 academic syllabus parser.`,
        `Analyze the attached ${subject.toUpperCase()} study plan PDF titled "${fileName}".`,
        ``,
        `STRICT ACCURACY RULES:`,
        `1. Extract ONLY chapters, topics, subtopics, lecture counts, lecture durations, recommended dates, DPP assignments, PYQ targets, and revision checkpoints that ACTUALLY appear in this PDF.`,
        `2. NEVER invent lecture counts, dates, or chapters not present in the PDF.`,
        `3. If a lecture count, duration, recommended date, DPP count, or PYQ count is NOT stated in the PDF, return null for that field and include that field name inside "missingFields" (e.g. ["lectureCount", "recommendedDate"]).`,
        `4. For Chemistry, assign subBranch as "physical", "organic", or "inorganic". For Biology, assign "botany" or "zoology". For Physics, assign "physics". Allowed values: ${allowedSubBranches}.`,
        `5. Preserve original chapter names as accurately as possible.`,
        `6. Compare the extracted chapter names against this reference list of official NEET ${subject} chapters (separate comparison only — do NOT add missing reference chapters to the extracted "chapters" array!): ${JSON.stringify(referenceChapters)}. List any major official chapters that seem absent from the PDF inside "coverageNotes".`,
        `7. Keep "summary" concise (under 400 characters). Limit "topics" to max 20 concise items per chapter.`,
      ].join('\n');

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction:
            'You extract structured NEET study-plan syllabus data strictly from attached PDF documents. Never fabricate missing lecture counts, dates, or chapters. Always return clean JSON matching the requested schema.',
          input: [
            {
              type: 'document',
              mime_type: 'application/pdf',
              data: cleanBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                subjectDetected: { type: 'string', enum: ['physics', 'chemistry', 'biology'] },
                summary: { type: 'string' },
                missingInfoNotes: { type: 'array', items: { type: 'string' } },
                coverageNotes: { type: 'array', items: { type: 'string' } },
                chapters: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      subBranch: {
                        type: 'string',
                        enum: ['physics', 'physical', 'organic', 'inorganic', 'botany', 'zoology'],
                      },
                      topics: { type: 'array', items: { type: 'string' } },
                      lectureCount: { type: 'integer' },
                      lectureDurationMin: { type: 'integer' },
                      recommendedDate: { type: 'string' },
                      dppTarget: { type: 'integer' },
                      pyqTarget: { type: 'integer' },
                      revisionCheckpoint: { type: 'string' },
                      completionRequirements: { type: 'string' },
                      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                      missingFields: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['name', 'subBranch', 'topics', 'difficulty', 'missingFields'],
                  },
                },
              },
              required: ['subjectDetected', 'summary', 'chapters', 'missingInfoNotes', 'coverageNotes'],
            },
          },
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        return res.status(502).json({ error: 'Gemini returned an empty response while reading the PDF.' });
      }

      const result = JSON.parse(text);
      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Generate AI daily timetable OR reschedule unfinished work
  app.post('/api/ai/generate-plan', async (req: Request, res: Response) => {
    try {
      const parsed = generatePlanSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid planning request.', details: parsed.error.flatten() });
      }

      const payload = parsed.data;
      const ai = getGeminiClient();

      const totalMinutesPerDay = Math.round(payload.dailyStudyHours * 60);
      const isReschedule = payload.mode === 'reschedule';

      // Build explicit strict alternating day-by-day lecture schedule:
      // Every day: 1 full Biology chapter + 1 full alternating subject (Chemistry <-> Physics)
      // Every alternate day (Day 2, Day 4, ...): include at least 1 timed test match on the previous day's chapters
      const [sy, sm, sd] = payload.todayDate.split('-').map(Number);
      const scheduledDays: { iso: string; altSubj: 'chemistry' | 'physics'; hasTestMatch: boolean }[] = [];
      const rotationLines: string[] = [];
      for (let i = 0; i < payload.daysToGenerate; i++) {
        const dt = new Date(sy, sm - 1, sd + i);
        const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        const altSubj: 'chemistry' | 'physics' =
          i % 2 === 0
            ? payload.startingAlternateSubject
            : payload.startingAlternateSubject === 'chemistry'
              ? 'physics'
              : 'chemistry';
        const hasTestMatch = i % 2 === 1;
        scheduledDays.push({ iso, altSubj, hasTestMatch });
        const altLabel = altSubj === 'chemistry' ? 'CHEMISTRY' : 'PHYSICS';
        rotationLines.push(
          `  - ${iso} (Day ${i + 1}): 1 COMPLETE BIOLOGY chapter (lecture) + 1 COMPLETE ${altLabel} chapter (lecture)${hasTestMatch ? ' + AT LEAST 1 TIMED TEST MATCH covering Day ' + i + ' chapters' : ''} (NO ${altSubj === 'chemistry' ? 'Physics' : 'Chemistry'} lecture/chapter on this day!)`
        );
      }

      const prompt = [
        `You are an expert NEET 2027 study planner.`,
        `Mode: ${isReschedule ? 'SMART RESCHEDULE (redistribute overdue backlog while protecting revision and mock test prep)' : 'GENERATE DAILY STUDY PLAN'}.`,
        `Student: ${payload.studentName}`,
        `Start Date (today): ${payload.todayDate}`,
        `Exam Date: ${payload.examDate} (${payload.daysRemaining} days remaining)`,
        `Available Study Time per Day: ${payload.dailyStudyHours} hours (${totalMinutesPerDay} minutes MAXIMUM — NEVER exceed ${totalMinutesPerDay} minutes on any single day!)`,
        `Preparation Level: ${payload.prepLevel}`,
        `Weekly Mock Test Day: ${payload.weeklyTestDay}`,
        `Generate tasks for the next ${payload.daysToGenerate} consecutive day(s) starting from ${payload.todayDate}.`,
        ``,
        `MANDATORY DAILY CHAPTER ROTATION (STRICT — FOLLOW EXACTLY):`,
        ...rotationLines,
        ``,
        `SYLLABUS CHAPTERS (actual student chapters from uploaded PDFs/manual entries):`,
        JSON.stringify(payload.chapters.slice(0, 60)),
        ``,
        `CURRENT OVERDUE / BACKLOG TASKS (prioritize high-priority overdue work, distribute realistically across days, never silently drop):`,
        JSON.stringify(payload.existingBacklog.slice(0, 25)),
        ``,
        `REVISIONS DUE (PROTECT revision slots — never sacrifice all revision time for lectures):`,
        JSON.stringify(payload.revisionsDue.slice(0, 15)),
        ``,
        `WEAK CHAPTERS FROM MOCK TESTS:`,
        JSON.stringify(payload.weakChapters.slice(0, 15)),
        ``,
        `CRITICAL PLANNING RULES:`,
        `1. STRICT ALTERNATING ROTATION: Each day MUST include "taskType": "lecture" for ONE FULL Biology chapter AND "taskType": "lecture" for ONE FULL alternating chapter from that day's assigned subject (Chemistry OR Physics — NEVER both Physics and Chemistry lectures on the same day). Advance to a DIFFERENT uncompleted chapter on subsequent days.`,
        `2. ALTERNATE-DAY TEST MATCH: Every second day (after a day of lectures — Day 2, Day 4, Day 6, etc.), MUST include at least ONE timed test match ("taskType": "test") quizzing the chapters studied on the previous day (e.g. 45–60 min timed MCQ test match).`,
        `3. If a subject has no chapters yet in the uploaded syllabus, suggest a practical official NEET chapter as that day's full-chapter focus and clearly label its chapterName.`,
        `4. NEVER assume lectures alone complete a chapter — pair each day's full-chapter lecture task with targeted practice (DPP/PYQ/MCQ) and brief NCERT/formula review so theory, practice, and revision all progress together.`,
        `5. Sum of estimatedMinutes for each date MUST be <= ${totalMinutesPerDay} minutes (target ~85–95% of available time; split study minutes efficiently between the day's Biology chapter, the alternating Chemistry/Physics chapter, protected revision, and any test match).`,
        `6. Include a mock test / analysis block if any generated date falls on the weekly test day (${payload.weeklyTestDay}).`,
        `7. Return exact date strings in YYYY-MM-DD format starting from ${payload.todayDate}.`,
        `8. Keep titles sharp and actionable (max 100 chars) and descriptions concise (max 220 chars). In "strategyNote", explicitly mention the alternating Bio+Chem / Bio+Phy chapter rotation and the next-day test match cadence.`,
      ].join('\n');

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction:
            'You are a pragmatic NEET 2027 academic coach and scheduler. Strictly enforce the requested daily chapter rotation: 1 complete Biology chapter every day paired with alternating Chemistry and Physics complete chapters (never mixing Physics and Chemistry lectures on the same day). Fit strictly within the student daily hour budget and protect spaced revision time.',
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                strategyNote: { type: 'string' },
                tasks: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      date: { type: 'string' },
                      subject: { type: 'string', enum: ['physics', 'chemistry', 'biology', 'general'] },
                      subBranch: {
                        type: 'string',
                        enum: ['physics', 'physical', 'organic', 'inorganic', 'botany', 'zoology', 'general'],
                      },
                      chapterName: { type: 'string' },
                      title: { type: 'string' },
                      description: { type: 'string' },
                      taskType: {
                        type: 'string',
                        enum: [
                          'lecture',
                          'theory',
                          'ncert',
                          'formula',
                          'diagram',
                          'dpp',
                          'pyq',
                          'mcq',
                          'revision',
                          'test',
                          'analysis',
                          'backlog',
                        ],
                      },
                      estimatedMinutes: { type: 'integer' },
                      priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                    },
                    required: [
                      'date',
                      'subject',
                      'subBranch',
                      'chapterName',
                      'title',
                      'description',
                      'taskType',
                      'estimatedMinutes',
                      'priority',
                    ],
                  },
                },
              },
              required: ['strategyNote', 'tasks'],
            },
          },
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        return res.status(502).json({ error: 'Gemini returned an empty schedule.' });
      }

      const result = JSON.parse(text) as {
        strategyNote: string;
        tasks: Array<{
          date: string;
          subject: 'physics' | 'chemistry' | 'biology' | 'general';
          subBranch: 'physics' | 'physical' | 'organic' | 'inorganic' | 'botany' | 'zoology' | 'general';
          chapterName: string;
          title: string;
          description: string;
          taskType: string;
          estimatedMinutes: number;
          priority: 'high' | 'medium' | 'low';
        }>;
      };

      const tasksList = Array.isArray(result.tasks) ? [...result.tasks] : [];

      // Enforce guaranteed alternate-day test match (after each study day)
      for (let i = 0; i < scheduledDays.length; i++) {
        const day = scheduledDays[i];
        if (!day.hasTestMatch) continue;
        const hasTest = tasksList.some((t) => t.date === day.iso && t.taskType === 'test');
        if (!hasTest) {
          const prevDay = scheduledDays[i - 1];
          const prevChapters = prevDay
            ? Array.from(
                new Set(
                  tasksList
                    .filter((t) => t.date === prevDay.iso && t.chapterName)
                    .map((t) => t.chapterName)
                )
              ).slice(0, 2)
            : [];
          const label = prevChapters.length > 0 ? prevChapters.join(' & ') : 'previous day chapters';
          tasksList.push({
            date: day.iso,
            subject: 'general',
            subBranch: 'general',
            chapterName: label.slice(0, 180),
            title: `Timed test match: ${label}`.slice(0, 220),
            description: 'Complete a timed NEET-style MCQ test match on the previous day chapters and review mistakes.',
            taskType: 'test',
            estimatedMinutes: Math.min(60, Math.max(30, Math.round(totalMinutesPerDay * 0.12))),
            priority: 'high',
          });
        }
      }

      return res.json({
        strategyNote: result.strategyNote,
        tasks: tasksList,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Personalized motivational brief grounded in real student data
  app.post('/api/ai/daily-brief', async (req: Request, res: Response) => {
    try {
      const parsed = dailyBriefSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid daily brief payload.' });
      }
      const d = parsed.data;
      const ai = getGeminiClient();

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          generation_config: { thinking_level: 'low' },
          system_instruction:
            'Write one calm, grounded, genuinely motivating 1-2 sentence study message for a NEET 2027 medical aspirant. No fluff, no clichés, no emojis, under 220 characters.',
          input: `Student: ${d.studentName}. Days left: ${d.daysRemaining}. Syllabus complete: ${d.overallProgress}%. Today: ${d.completedToday} done / ${d.pendingToday} pending. Backlog: ${d.backlogCount}. Revisions due: ${d.revisionDueCount}. Target score: ${d.targetScore}/720. Latest mock score: ${d.latestTestScore ?? 'none yet'}.`,
        })
      );

      const message = (interaction.output_text || '').trim().slice(0, 320);
      return res.json({ message });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vite middleware in dev / static dist in prod
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEET 2027 Mission Control running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
