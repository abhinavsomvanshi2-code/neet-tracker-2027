import { Chapter, DailyTask, MockTest, Subject, UserProfile } from '../types/neet';
import { CHECKLIST_KEYS_BY_SUBJECT, OFFICIAL_NEET_SYLLABUS } from '../data/officialNeetSyllabus';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function daysBetween(startISO: string, endISO: string): number {
  const [y1, m1, d1] = startISO.split('-').map(Number);
  const [y2, m2, d2] = endISO.split('-').map(Number);
  const a = new Date(y1, m1 - 1, d1).getTime();
  const b = new Date(y2, m2 - 1, d2).getTime();
  return Math.ceil((b - a) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO;
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayMonth(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO;
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDuration(mins: number): string {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Computes actual chapter completion percentage based strictly on
 * completed checklist items + lecture ratio when specified.
 * Never returns 100% from lectures alone: theory, practice, AND revision are required.
 */
export function calculateChapterProgress(chapter: Chapter): number {
  const items = CHECKLIST_KEYS_BY_SUBJECT[chapter.subject];
  if (!items || items.length === 0) return 0;

  let doneWeight = 0;
  let totalWeight = items.length;

  for (const item of items) {
    if (item.key === 'lectureDone' && chapter.lectureCount > 0) {
      const ratio = Math.min(1, Math.max(0, chapter.lecturesCompleted / chapter.lectureCount));
      doneWeight += chapter.checklist.lectureDone ? Math.max(ratio, 1) : ratio;
    } else if (chapter.checklist[item.key]) {
      doneWeight += 1;
    }
  }

  return Math.round((doneWeight / totalWeight) * 100);
}

/**
 * Enforces rule: lectures alone cannot mark a chapter fully complete.
 * Requires at least 1 theory item, 1 practice item, AND revision done.
 */
export function canMarkChapterFullyComplete(chapter: Chapter): boolean {
  const items = CHECKLIST_KEYS_BY_SUBJECT[chapter.subject];
  const hasTheory = items.some((i) => i.category === 'theory' && chapter.checklist[i.key]);
  const hasPractice = items.some((i) => i.category === 'practice' && chapter.checklist[i.key]);
  const hasRevision = Boolean(chapter.checklist.revisionDone);
  const lecturesOk = chapter.lectureCount === 0 || chapter.lecturesCompleted >= chapter.lectureCount;
  return hasTheory && hasPractice && hasRevision && lecturesOk;
}

export function calculateSubjectProgress(chapters: Chapter[], subject: Subject): number {
  const list = chapters.filter((c) => c.subject === subject);
  if (list.length === 0) return 0;
  const total = list.reduce((sum, ch) => sum + calculateChapterProgress(ch), 0);
  return Math.round(total / list.length);
}

export function calculateOverallProgress(chapters: Chapter[]): number {
  if (chapters.length === 0) return 0;
  const total = chapters.reduce((sum, ch) => sum + calculateChapterProgress(ch), 0);
  return Math.round(total / chapters.length);
}

export function findMissingOfficialChapters(chapters: Chapter[], subject: Subject): string[] {
  const existing = chapters
    .filter((c) => c.subject === subject)
    .map((c) => c.name.toLowerCase().replace(/[^a-z0-9]/g, ''));

  return OFFICIAL_NEET_SYLLABUS[subject]
    .filter((ref) => {
      const refNorm = ref.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      return !existing.some(
        (ex) =>
          ex === refNorm ||
          ex.includes(refNorm.slice(0, Math.min(12, refNorm.length))) ||
          refNorm.includes(ex.slice(0, Math.min(12, ex.length)))
      );
    })
    .map((r) => r.name);
}

export function computeNeetMarks(correct: number, incorrect: number, unattempted: number) {
  const c = Math.max(0, Math.floor(correct || 0));
  const i = Math.max(0, Math.floor(incorrect || 0));
  const u = Math.max(0, Math.floor(unattempted || 0));
  return {
    correct: c,
    incorrect: i,
    unattempted: u,
    marks: c * 4 - i * 1,
    total: c + i + u,
  };
}

export function calculateMockTestStats(input: {
  physicsCorrect: number;
  physicsIncorrect: number;
  physicsUnattempted: number;
  chemistryCorrect: number;
  chemistryIncorrect: number;
  chemistryUnattempted: number;
  biologyCorrect: number;
  biologyIncorrect: number;
  biologyUnattempted: number;
}) {
  const p = computeNeetMarks(input.physicsCorrect, input.physicsIncorrect, input.physicsUnattempted);
  const c = computeNeetMarks(input.chemistryCorrect, input.chemistryIncorrect, input.chemistryUnattempted);
  const b = computeNeetMarks(input.biologyCorrect, input.biologyIncorrect, input.biologyUnattempted);
  const totalCorrect = p.correct + c.correct + b.correct;
  const totalAttempted = totalCorrect + p.incorrect + c.incorrect + b.incorrect;
  const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 1000) / 10 : 0;

  return {
    physicsMarks: p.marks,
    chemistryMarks: c.marks,
    biologyMarks: b.marks,
    totalMarks: p.marks + c.marks + b.marks,
    totalQuestions: p.total + c.total + b.total,
    accuracy,
  };
}

export interface PreparationPhase {
  index: number;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  days: number;
  isCurrent: boolean;
}

export function calculatePreparationPhases(profile: UserProfile, overallProgressPct: number): PreparationPhase[] {
  const today = getTodayISO();
  const totalDays = Math.max(4, daysBetween(today, profile.examDate));

  // Adapt shares based on student's current syllabus completion & prep level
  let shares = profile.phaseShares?.length === 4 ? [...profile.phaseShares] : [45, 25, 20, 10];
  if (overallProgressPct >= 85 || profile.prepLevel === 'revision') {
    shares = [15, 25, 35, 25];
  } else if (overallProgressPct >= 50 || profile.prepLevel === 'advanced') {
    shares = [30, 30, 25, 15];
  }
  const sum = shares.reduce((a, b) => a + b, 0) || 100;
  const normalized = shares.map((s) => Math.max(1, Math.round((totalDays * s) / sum)));

  const definitions = [
    { title: 'Phase 1: Syllabus Completion', subtitle: 'Lectures, NCERT core, DPPs & base PYQs' },
    { title: 'Phase 2: First Revision & Practice', subtitle: 'Chapter-wise drilling & weak-area fixes' },
    { title: 'Phase 3: Full Syllabus & Mock Tests', subtitle: 'Timed 720-mark tests & error analysis' },
    { title: 'Phase 4: Final Revision', subtitle: 'Formula sheets, high-yield NCERT & composure' },
  ];

  let cursor = today;
  return definitions.map((def, idx) => {
    const isLast = idx === 3;
    const span = isLast ? Math.max(1, daysBetween(cursor, profile.examDate)) : normalized[idx];
    const startDate = cursor;
    const endDate = isLast ? profile.examDate : addDaysISO(cursor, Math.max(0, span - 1));
    cursor = addDaysISO(endDate, 1);
    return {
      index: idx + 1,
      title: def.title,
      subtitle: def.subtitle,
      startDate,
      endDate,
      days: Math.max(1, span),
      isCurrent: idx === 0,
    };
  });
}

export function getStreakDays(tasks: DailyTask[]): number {
  const completedDates = new Set(tasks.filter((t) => t.status === 'completed').map((t) => t.date));
  let streak = 0;
  let cursor = getTodayISO();
  if (!completedDates.has(cursor)) {
    cursor = addDaysISO(cursor, -1);
  }
  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function buildWeakChaptersFromTests(tests: MockTest[]): string[] {
  const counts = new Map<string, number>();
  for (const t of tests) {
    for (const ch of t.weakChapters) {
      const k = ch.trim();
      if (!k) continue;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);
}
