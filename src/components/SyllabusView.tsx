import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  FileUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Chapter,
  ChapterChecklist,
  Difficulty,
  ExtractedChapterDraft,
  PdfExtractionResult,
  PdfUploadRecord,
  SubBranch,
  Subject,
  Weightage,
} from '../types/neet';
import {
  CHECKLIST_KEYS_BY_SUBJECT,
  OFFICIAL_NEET_SYLLABUS,
} from '../data/officialNeetSyllabus';
import {
  calculateChapterProgress,
  calculateSubjectProgress,
  canMarkChapterFullyComplete,
  findMissingOfficialChapters,
} from '../utils/neetCalculations';

interface SyllabusViewProps {
  chapters: Chapter[];
  pdfUploads: PdfUploadRecord[];
  initialSubject: Subject;
  onAddChapter: (chapter: Omit<Chapter, 'id' | 'userId'>) => Promise<void>;
  onUpdateChapter: (chapterId: string, updates: Partial<Omit<Chapter, 'id' | 'userId'>>) => Promise<void>;
  onDeleteChapter: (chapterId: string) => Promise<void>;
  onRecordPdfUpload: (record: Omit<PdfUploadRecord, 'id' | 'userId'>) => Promise<void>;
  onChapterCompleted: (chapter: Chapter) => Promise<void>;
}

const SUB_BRANCHES: Record<Subject, { id: SubBranch | 'all'; label: string }[]> = {
  physics: [{ id: 'all', label: 'All Physics' }],
  chemistry: [
    { id: 'all', label: 'All Chemistry' },
    { id: 'physical', label: 'Physical' },
    { id: 'organic', label: 'Organic' },
    { id: 'inorganic', label: 'Inorganic' },
  ],
  biology: [
    { id: 'all', label: 'All Biology' },
    { id: 'botany', label: 'Botany' },
    { id: 'zoology', label: 'Zoology' },
  ],
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  chapters,
  pdfUploads,
  initialSubject,
  onAddChapter,
  onUpdateChapter,
  onDeleteChapter,
  onRecordPdfUpload,
  onChapterCompleted,
}) => {
  const [activeSubject, setActiveSubject] = useState<Subject>(initialSubject);
  const [activeBranch, setActiveBranch] = useState<SubBranch | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showGaps, setShowGaps] = useState(false);

  // PDF Extraction state
  const [extractingSubject, setExtractingSubject] = useState<Subject | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<{
    subject: Subject;
    fileName: string;
    version: number;
    result: PdfExtractionResult;
    drafts: ExtractedChapterDraft[];
  } | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  const fileInputRefs: Record<Subject, React.RefObject<HTMLInputElement | null>> = {
    physics: useRef<HTMLInputElement | null>(null),
    chemistry: useRef<HTMLInputElement | null>(null),
    biology: useRef<HTMLInputElement | null>(null),
  };

  // Manual Add Chapter form state
  const [newName, setNewName] = useState('');
  const [newBranch, setNewBranch] = useState<SubBranch>('physics');
  const [newLectures, setNewLectures] = useState(0);
  const [newDuration, setNewDuration] = useState(90);
  const [newDate, setNewDate] = useState('');
  const [newTopics, setNewTopics] = useState('');
  const [newDifficulty, setNewDifficulty] = useState<Difficulty>('medium');
  const [newWeightage, setNewWeightage] = useState<Weightage>('medium');
  const [newDppTarget, setNewDppTarget] = useState(0);
  const [newPyqTarget, setNewPyqTarget] = useState(0);
  const [savingManual, setSavingManual] = useState(false);

  const handleSelectSubject = (subj: Subject) => {
    setActiveSubject(subj);
    setActiveBranch('all');
    setNewBranch(subj === 'physics' ? 'physics' : subj === 'chemistry' ? 'physical' : 'botany');
  };

  const subjectChapters = useMemo(() => {
    return chapters
      .filter((c) => c.subject === activeSubject)
      .filter((c) => activeBranch === 'all' || c.subBranch === activeBranch)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [chapters, activeSubject, activeBranch]);

  const missingOfficial = useMemo(
    () => findMissingOfficialChapters(chapters, activeSubject),
    [chapters, activeSubject]
  );

  const handlePdfPick = async (subject: Subject, file: File | undefined) => {
    if (!file) return;
    setExtractError(null);

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setExtractError('Please choose a valid PDF file (.pdf).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setExtractError('PDF is larger than 12 MB. Please split or compress the file first.');
      return;
    }

    setExtractingSubject(subject);
    try {
      const pdfBase64 = await fileToBase64(file);
      const refNames = OFFICIAL_NEET_SYLLABUS[subject].map((r) => r.name);

      const response = await fetch('/api/ai/extract-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          fileName: file.name,
          pdfBase64,
          referenceChapters: refNames,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze PDF.');
      }

      const prevCount = pdfUploads.filter((u) => u.subject === subject).length;
      const drafts: ExtractedChapterDraft[] = (data.chapters || []).map((ch: ExtractedChapterDraft) => ({
        ...ch,
        subBranch:
          subject === 'physics'
            ? 'physics'
            : ch.subBranch === 'physics'
              ? subject === 'chemistry'
                ? 'physical'
                : 'botany'
              : ch.subBranch,
        topics: Array.isArray(ch.topics) ? ch.topics : [],
        missingFields: Array.isArray(ch.missingFields) ? ch.missingFields : [],
        lectureCount: ch.lectureCount ?? null,
        lectureDurationMin: ch.lectureDurationMin ?? null,
        recommendedDate: ch.recommendedDate ?? null,
        dppTarget: ch.dppTarget ?? null,
        pyqTarget: ch.pyqTarget ?? null,
      }));

      setReviewData({
        subject,
        fileName: file.name,
        version: prevCount + 1,
        result: data as PdfExtractionResult,
        drafts,
      });
      setActiveSubject(subject);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'PDF extraction failed.');
    } finally {
      setExtractingSubject(null);
      if (fileInputRefs[subject].current) {
        fileInputRefs[subject].current!.value = '';
      }
    }
  };

  const handleConfirmImport = async () => {
    if (!reviewData) return;
    setSavingReview(true);
    try {
      for (const draft of reviewData.drafts) {
        if (!draft.name.trim()) continue;
        await onAddChapter({
          subject: reviewData.subject,
          subBranch: draft.subBranch,
          name: draft.name.trim(),
          sourceType: 'pdf',
          sourceFileName: reviewData.fileName,
          sourceVersion: reviewData.version,
          topics: draft.topics.slice(0, 40),
          lectureCount: Math.max(0, Math.round(draft.lectureCount || 0)),
          lectureDurationMin: Math.max(0, Math.round(draft.lectureDurationMin || 0)),
          lecturesCompleted: 0,
          recommendedDate: draft.recommendedDate || undefined,
          difficulty: draft.difficulty || 'medium',
          weightage: 'medium',
          missingFields: draft.missingFields || [],
          notes: [draft.revisionCheckpoint, draft.completionRequirements].filter(Boolean).join(' · '),
          dppTarget: Math.max(0, Math.round(draft.dppTarget || 0)),
          dppDone: 0,
          pyqTarget: Math.max(0, Math.round(draft.pyqTarget || 0)),
          pyqDone: 0,
          mcqTarget: 0,
          mcqDone: 0,
          checklist: {},
          isComplete: false,
          revisionStage: 0,
        });
      }

      await onRecordPdfUpload({
        subject: reviewData.subject,
        fileName: reviewData.fileName,
        version: reviewData.version,
        uploadedAt: new Date().toISOString(),
        chaptersExtracted: reviewData.drafts.length,
        summary: reviewData.result.summary || `Extracted ${reviewData.drafts.length} chapters.`,
        missingInfoNotes: (reviewData.result.missingInfoNotes || []).slice(0, 15),
      });

      setReviewData(null);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Failed to save imported chapters.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleAddManualChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingManual(true);
    try {
      await onAddChapter({
        subject: activeSubject,
        subBranch: newBranch,
        name: newName.trim(),
        sourceType: 'manual',
        sourceVersion: 1,
        topics: newTopics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 40),
        lectureCount: Math.max(0, newLectures),
        lectureDurationMin: Math.max(0, newDuration),
        lecturesCompleted: 0,
        recommendedDate: newDate || undefined,
        difficulty: newDifficulty,
        weightage: newWeightage,
        missingFields: [],
        notes: '',
        dppTarget: Math.max(0, newDppTarget),
        dppDone: 0,
        pyqTarget: Math.max(0, newPyqTarget),
        pyqDone: 0,
        mcqTarget: 0,
        mcqDone: 0,
        checklist: {},
        isComplete: false,
        revisionStage: 0,
      });
      setNewName('');
      setNewLectures(0);
      setNewTopics('');
      setNewDate('');
      setNewDppTarget(0);
      setNewPyqTarget(0);
      setShowAddForm(false);
    } finally {
      setSavingManual(false);
    }
  };

  const handleToggleChecklist = async (chapter: Chapter, key: keyof ChapterChecklist) => {
    const nextChecklist: ChapterChecklist = {
      ...chapter.checklist,
      [key]: !chapter.checklist[key],
    };
    const nextChapter: Chapter = { ...chapter, checklist: nextChecklist };
    const verifiedComplete = canMarkChapterFullyComplete(nextChapter);
    const newlyCompleted = verifiedComplete && !chapter.isComplete;

    await onUpdateChapter(chapter.id, {
      checklist: nextChecklist,
      isComplete: verifiedComplete,
      completedAt: newlyCompleted ? new Date().toISOString() : chapter.completedAt,
    });

    if (newlyCompleted) {
      await onChapterCompleted(nextChapter);
    }
  };

  const handleLectureDelta = async (chapter: Chapter, delta: number) => {
    const maxLec = Math.max(chapter.lectureCount, chapter.lecturesCompleted + (delta > 0 ? 1 : 0));
    const nextDone = Math.max(0, Math.min(maxLec || 100, chapter.lecturesCompleted + delta));
    const nextChecklist: ChapterChecklist = {
      ...chapter.checklist,
      lectureDone: chapter.lectureCount > 0 ? nextDone >= chapter.lectureCount : chapter.checklist.lectureDone,
    };
    const updated: Chapter = { ...chapter, lecturesCompleted: nextDone, checklist: nextChecklist };
    const verifiedComplete = canMarkChapterFullyComplete(updated);
    await onUpdateChapter(chapter.id, {
      lecturesCompleted: nextDone,
      checklist: nextChecklist,
      isComplete: verifiedComplete,
    });
  };

  const handleQuickAddOfficial = async (refName: string) => {
    const ref = OFFICIAL_NEET_SYLLABUS[activeSubject].find((r) => r.name === refName);
    if (!ref) return;
    await onAddChapter({
      subject: activeSubject,
      subBranch: ref.subBranch,
      name: ref.name,
      sourceType: 'neet_reference',
      sourceVersion: 1,
      topics: [],
      lectureCount: 0,
      lectureDurationMin: 0,
      lecturesCompleted: 0,
      difficulty: 'medium',
      weightage: ref.weightage,
      missingFields: ['lectureCount'],
      notes: 'Added from official NEET syllabus reference — update lecture count if needed.',
      dppTarget: 0,
      dppDone: 0,
      pyqTarget: 0,
      pyqDone: 0,
      mcqTarget: 0,
      mcqDone: 0,
      checklist: {},
      isComplete: false,
      revisionStage: 0,
    });
  };

  return (
    <div className="space-y-7 animate-fade-in">
      {/* Three Independent PDF Upload Zones */}
      <section className="space-y-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            My Syllabus & Study Plan PDFs
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Upload Physics, Chemistry, and Biology PDFs separately. Gemini extracts actual chapters, topics, lectures, and dates for your review before saving.
          </p>
        </div>

        {extractError && (
          <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex items-start justify-between gap-3">
            <span>{extractError}</span>
            <button type="button" onClick={() => setExtractError(null)} className="shrink-0 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['physics', 'chemistry', 'biology'] as Subject[]).map((subj, idx) => {
            const label = subj === 'physics' ? 'Physics' : subj === 'chemistry' ? 'Chemistry' : 'Biology';
            const uploads = pdfUploads.filter((u) => u.subject === subj);
            const pct = calculateSubjectProgress(chapters, subj);
            const busy = extractingSubject === subj;

            return (
              <div
                key={subj}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {idx === 0 ? 'A.' : idx === 1 ? 'B.' : 'C.'} Study Plan PDF
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {label}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {uploads.length > 0
                      ? `Latest: ${uploads[uploads.length - 1].fileName} (v${uploads[uploads.length - 1].version})`
                      : 'No PDF uploaded yet'}
                  </p>
                </div>

                <input
                  ref={fileInputRefs[subj]}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => handlePdfPick(subj, e.target.files?.[0])}
                />

                <button
                  type="button"
                  disabled={extractingSubject !== null}
                  onClick={() => fileInputRefs[subj].current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-600 dark:hover:border-teal-500 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-colors min-h-[44px] disabled:opacity-60 cursor-pointer"
                >
                  <FileUp className="w-4 h-4" />
                  {busy ? 'Reading PDF with AI...' : uploads.length > 0 ? 'Upload Updated PDF' : `Upload ${label} PDF`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subject Switcher & Actions */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
            {(['physics', 'chemistry', 'biology'] as Subject[]).map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => handleSelectSubject(subj)}
                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors cursor-pointer min-h-[38px] ${
                  activeSubject === subj
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGaps((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              Official gaps ({missingOfficial.length})
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-medium transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Chapter
            </button>
          </div>
        </div>

        {/* Sub-branch filter tabs for Chemistry & Biology */}
        {SUB_BRANCHES[activeSubject].length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {SUB_BRANCHES[activeSubject].map((br) => (
              <button
                key={br.id}
                type="button"
                onClick={() => setActiveBranch(br.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[36px] ${
                  activeBranch === br.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {br.label}
              </button>
            ))}
          </div>
        )}

        {/* Official NEET Syllabus Gap Panel */}
        {showGaps && (
          <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Official NEET {activeSubject} chapters not yet in your list
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Comparison only — these chapters were not fabricated from your PDF. Add any you plan to study.
                </p>
              </div>
              <button type="button" onClick={() => setShowGaps(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            {missingOfficial.length === 0 ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                All official NEET {activeSubject} chapters appear covered in your tracker.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto pt-1">
                {missingOfficial.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleQuickAddOfficial(name)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 hover:border-teal-600 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Manual Add Chapter Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddManualChapter}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add {activeSubject} chapter manually
              </h3>
              <button type="button" onClick={() => setShowAddForm(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Chapter name"
                className="sm:col-span-2 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              {activeSubject !== 'physics' && (
                <select
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value as SubBranch)}
                  className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {SUB_BRANCHES[activeSubject]
                    .filter((b) => b.id !== 'all')
                    .map((b) => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                </select>
              )}
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>Lectures</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newLectures}
                  onChange={(e) => setNewLectures(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>Min / lec</span>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>DPP target</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={newDppTarget}
                  onChange={(e) => setNewDppTarget(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>PYQ target</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={newPyqTarget}
                  onChange={(e) => setNewPyqTarget(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>Difficulty</span>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as Difficulty)}
                  className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
              <label className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <span>Weightage</span>
                <select
                  value={newWeightage}
                  onChange={(e) => setNewWeightage(e.target.value as Weightage)}
                  className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>

            <input
              type="text"
              value={newTopics}
              onChange={(e) => setNewTopics(e.target.value)}
              placeholder="Topics separated by commas (optional)"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingManual}
                className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
              >
                {savingManual ? 'Saving...' : 'Save Chapter'}
              </button>
            </div>
          </form>
        )}

        {/* Chapter List */}
        {subjectChapters.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              No {activeSubject} chapters added yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Upload your {activeSubject} study plan PDF above to let AI extract your exact chapters and lecture counts, or add chapters manually.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {subjectChapters.map((ch) => {
              const pct = calculateChapterProgress(ch);
              const expanded = expandedId === ch.id;
              const checklistItems = CHECKLIST_KEYS_BY_SUBJECT[ch.subject];
              const canComplete = canMarkChapterFullyComplete(ch);

              return (
                <div
                  key={ch.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : ch.id)}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {ch.name}
                        </span>
                        {ch.isComplete && (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                            · Verified
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        <span className="capitalize">{ch.subBranch}</span>
                        <span>·</span>
                        <span>
                          {ch.lectureCount > 0
                            ? `${ch.lecturesCompleted}/${ch.lectureCount} lectures`
                            : 'Lectures unspecified'}
                        </span>
                        {ch.recommendedDate && (
                          <>
                            <span>·</span>
                            <span>Target {ch.recommendedDate}</span>
                          </>
                        )}
                        {ch.missingFields.length > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              Needs {ch.missingFields.join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-20 sm:w-28 hidden sm:block">
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              ch.subject === 'physics'
                                ? 'bg-blue-600'
                                : ch.subject === 'chemistry'
                                  ? 'bg-amber-600'
                                  : 'bg-emerald-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums w-10 text-right">
                        {pct}%
                      </span>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-5">
                      {/* Lecture & Numeric Progress Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                          <div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Lectures done</div>
                            <div className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                              {ch.lecturesCompleted} / {ch.lectureCount || '?'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLectureDelta(ch, -1)}
                              className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLectureDelta(ch, 1)}
                              className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <label className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500 dark:text-slate-400">Total lectures</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={ch.lectureCount}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value));
                              const updatedMissing = ch.missingFields.filter((f) => f !== 'lectureCount');
                              onUpdateChapter(ch.id, { lectureCount: val, missingFields: updatedMissing });
                            }}
                            className="w-16 h-8 px-2 text-right font-mono text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </label>

                        <label className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500 dark:text-slate-400">PYQs solved</span>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            value={ch.pyqDone}
                            onChange={(e) =>
                              onUpdateChapter(ch.id, { pyqDone: Math.max(0, Number(e.target.value)) })
                            }
                            className="w-16 h-8 px-2 text-right font-mono text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </label>
                      </div>

                      {/* Subject-specific checklist */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span>Completion checklist</span>
                          <span>
                            {canComplete
                              ? 'Theory, practice, and revision verified'
                              : 'Requires theory + practice + revision to complete'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {checklistItems.map((item) => {
                            const checked = Boolean(ch.checklist[item.key]);
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => handleToggleChecklist(ch, item.key)}
                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-sm transition-colors min-h-[44px] cursor-pointer ${
                                  checked
                                    ? 'border-teal-600/50 bg-teal-50/60 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200'
                                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                              >
                                <span
                                  className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                                    checked
                                      ? 'bg-teal-700 border-teal-700 text-white'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {checked && <Check className="w-3.5 h-3.5" />}
                                </span>
                                <span className="truncate">{item.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {ch.topics.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Extracted topics</div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {ch.topics.join(' · ')}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Source: {ch.sourceFileName || ch.sourceType}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteChapter(ch.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline min-h-[36px] px-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete chapter
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PDF Extraction Review & Confirmation Modal */}
      {reviewData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  Review Extracted {reviewData.subject} Syllabus
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {reviewData.fileName} (v{reviewData.version}) · {reviewData.drafts.length} chapters found. Edit or fill missing values before importing.
                </p>
              </div>
              <button type="button" onClick={() => setReviewData(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {reviewData.result.summary && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {reviewData.result.summary}
                </div>
              )}

              {reviewData.result.coverageNotes?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <div className="font-semibold">Official NEET chapters not detected in this PDF:</div>
                  <p>{reviewData.result.coverageNotes.join(' · ')}</p>
                </div>
              )}

              <div className="space-y-3">
                {reviewData.drafts.map((draft, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => {
                          const next = [...reviewData.drafts];
                          next[idx] = { ...draft, name: e.target.value };
                          setReviewData({ ...reviewData, drafts: next });
                        }}
                        className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = reviewData.drafts.filter((_, i) => i !== idx);
                          setReviewData({ ...reviewData, drafts: next });
                        }}
                        className="p-2 text-red-600 dark:text-red-400 cursor-pointer"
                        aria-label="Remove chapter from import"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-500">Lectures</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="Missing"
                          value={draft.lectureCount ?? ''}
                          onChange={(e) => {
                            const next = [...reviewData.drafts];
                            next[idx] = {
                              ...draft,
                              lectureCount: e.target.value === '' ? null : Number(e.target.value),
                            };
                            setReviewData({ ...reviewData, drafts: next });
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500">Min / lec</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="Missing"
                          value={draft.lectureDurationMin ?? ''}
                          onChange={(e) => {
                            const next = [...reviewData.drafts];
                            next[idx] = {
                              ...draft,
                              lectureDurationMin: e.target.value === '' ? null : Number(e.target.value),
                            };
                            setReviewData({ ...reviewData, drafts: next });
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500">Date</span>
                        <input
                          type="text"
                          placeholder="YYYY-MM-DD"
                          value={draft.recommendedDate ?? ''}
                          onChange={(e) => {
                            const next = [...reviewData.drafts];
                            next[idx] = { ...draft, recommendedDate: e.target.value || null };
                            setReviewData({ ...reviewData, drafts: next });
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500">DPP target</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="Missing"
                          value={draft.dppTarget ?? ''}
                          onChange={(e) => {
                            const next = [...reviewData.drafts];
                            next[idx] = {
                              ...draft,
                              dppTarget: e.target.value === '' ? null : Number(e.target.value),
                            };
                            setReviewData({ ...reviewData, drafts: next });
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </label>
                    </div>

                    {draft.topics.length > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Topics: {draft.topics.join(', ')}
                      </p>
                    )}
                    {draft.missingFields.length > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        Not stated in PDF: {draft.missingFields.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewData(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingReview || reviewData.drafts.length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {savingReview ? 'Importing...' : `Import ${reviewData.drafts.length} Chapters`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
