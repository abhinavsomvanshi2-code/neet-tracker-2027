import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { X } from 'lucide-react';
import { auth, googleProvider } from './firebase/config';
import {
  addChapterDoc,
  addMockTestDoc,
  addPdfUploadDoc,
  addTaskDoc,
  batchAddTasks,
  batchDeleteTasks,
  batchMarkBacklog,
  createUserProfile,
  deleteChapterDoc,
  deleteMockTestDoc,
  deleteTaskDoc,
  fetchChapters,
  fetchMockTests,
  fetchPdfUploads,
  fetchTasks,
  fetchUserProfile,
  updateChapterDoc,
  updateTaskDoc,
  updateUserProfile,
} from './firebase/firestoreService';
import {
  AppView,
  Chapter,
  DailyTask,
  MockTest,
  PdfUploadRecord,
  Subject,
  UserProfile,
} from './types/neet';
import {
  addDaysISO,
  buildWeakChaptersFromTests,
  calculateChapterProgress,
  calculateOverallProgress,
  daysBetween,
  getTodayISO,
} from './utils/neetCalculations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthLanding } from './components/AuthLanding';
import { OnboardingWizard } from './components/OnboardingWizard';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { SyllabusView } from './components/SyllabusView';
import { DailyTasksView } from './components/DailyTasksView';
import { CalendarView } from './components/CalendarView';
import { MockTestsView } from './components/MockTestsView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfileView } from './components/ProfileView';

function MissionControlApp() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('neet2027_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [mockTests, setMockTests] = useState<MockTest[]>([]);
  const [pdfUploads, setPdfUploads] = useState<PdfUploadRecord[]>([]);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [syllabusSubject, setSyllabusSubject] = useState<Subject>('physics');
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  const [aiBusy, setAiBusy] = useState(false);
  const [briefBusy, setBriefBusy] = useState(false);
  const [strategyNote, setStrategyNote] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);
  const [rotationStart, setRotationStart] = useState<'chemistry' | 'physics'>(() => {
    try {
      const saved = localStorage.getItem('neet2027_rotation_start');
      return saved === 'physics' ? 'physics' : 'chemistry';
    } catch {
      return 'chemistry';
    }
  });

  const handleChangeRotationStart = useCallback((subj: 'chemistry' | 'physics') => {
    setRotationStart(subj);
    try {
      localStorage.setItem('neet2027_rotation_start', subj);
    } catch {
      // ignore storage errors
    }
  }, []);

  const notify = useCallback((kind: 'error' | 'info', message: string) => {
    setToast({ kind, message });
  }, []);

  // Sync dark mode class onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('neet2027_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [darkMode]);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (user && profile) {
        updateUserProfile(user.uid, { theme: next ? 'dark' : 'light' }).catch(() => {});
      }
      return next;
    });
  }, [user, profile]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user's Firestore data on login
  const loadStudentData = useCallback(async (uid: string) => {
    setDataLoading(true);
    try {
      const [prof, chList, taskList, testList, uploadList] = await Promise.all([
        fetchUserProfile(uid),
        fetchChapters(uid),
        fetchTasks(uid),
        fetchMockTests(uid),
        fetchPdfUploads(uid),
      ]);

      setProfile(prof);
      if (prof?.theme) {
        setDarkMode(prof.theme === 'dark');
      }
      setChapters(chList);
      setMockTests(testList);
      setPdfUploads(uploadList);

      // Automatically move overdue pending tasks into backlog without silently deleting
      const today = getTodayISO();
      const overdue = taskList.filter((t) => t.status === 'pending' && t.date < today);
      if (overdue.length > 0) {
        await batchMarkBacklog(
          uid,
          overdue.map((t) => ({ id: t.id, date: t.date }))
        );
        const overdueIds = new Set(overdue.map((t) => t.id));
        setTasks(
          taskList.map((t) =>
            overdueIds.has(t.id) ? { ...t, status: 'backlog', originalDate: t.date } : t
          )
        );
      } else {
        setTasks(taskList);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load your saved progress.');
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authReady && user) {
      loadStudentData(user.uid);
    } else if (authReady && !user) {
      setProfile(null);
      setChapters([]);
      setTasks([]);
      setMockTests([]);
      setPdfUploads([]);
    }
  }, [authReady, user, loadStudentData]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was canceled or blocked.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveView('dashboard');
    setStrategyNote(null);
  };

  const handleOnboardingComplete = async (newProfile: UserProfile) => {
    setSavingOnboarding(true);
    try {
      await createUserProfile(newProfile);
      setProfile(newProfile);
      notify('info', 'Your NEET 2027 workspace is ready. Upload your study plan PDFs to begin.');
    } finally {
      setSavingOnboarding(false);
    }
  };

  const handleSaveProfile = async (updates: Partial<Omit<UserProfile, 'userId'>>) => {
    if (!user || !profile) return;
    await updateUserProfile(user.uid, updates);
    setProfile({ ...profile, ...updates });
  };

  // Chapters CRUD
  const handleAddChapter = async (ch: Omit<Chapter, 'id' | 'userId'>) => {
    if (!user) return;
    const saved = await addChapterDoc(user.uid, ch);
    setChapters((prev) => [...prev, saved]);
  };

  const handleUpdateChapter = async (
    chapterId: string,
    updates: Partial<Omit<Chapter, 'id' | 'userId'>>
  ) => {
    if (!user) return;
    await updateChapterDoc(user.uid, chapterId, updates);
    setChapters((prev) => prev.map((c) => (c.id === chapterId ? { ...c, ...updates } : c)));
  };

  const handleDeleteChapter = async (chapterId: string) => {
    if (!user) return;
    await deleteChapterDoc(user.uid, chapterId);
    setChapters((prev) => prev.filter((c) => c.id !== chapterId));
  };

  const handleRecordPdfUpload = async (record: Omit<PdfUploadRecord, 'id' | 'userId'>) => {
    if (!user) return;
    const saved = await addPdfUploadDoc(user.uid, record);
    setPdfUploads((prev) => [...prev, saved]);
    notify('info', `Imported ${record.chaptersExtracted} chapters from ${record.fileName}.`);
  };

  // Automatic spaced revision scheduling when a chapter is verified complete
  const handleChapterCompleted = async (chapter: Chapter) => {
    if (!user || !profile) return;
    const today = getTodayISO();
    const intervals = profile.revisionIntervals?.length ? profile.revisionIntervals : [0, 1, 7, 14, 30];

    const revisionDrafts: Omit<DailyTask, 'id' | 'userId'>[] = intervals
      .map((dayOffset, idx) => {
        const revDate = addDaysISO(today, dayOffset);
        if (revDate > profile.examDate) return null;
        const label = dayOffset === 0 ? 'Same-day' : dayOffset === 1 ? 'Next-day' : `${dayOffset}-day`;
        return {
          date: revDate,
          subject: chapter.subject,
          subBranch: chapter.subBranch,
          chapterId: chapter.id,
          chapterName: chapter.name,
          title: `${label} revision: ${chapter.name}`,
          description: 'Active recall of formulas, NCERT highlights, diagrams, and previously missed questions.',
          taskType: 'revision' as const,
          estimatedMinutes: 30,
          priority: idx <= 1 ? ('high' as const) : ('medium' as const),
          status: 'pending' as const,
          revisionIntervalDay: dayOffset,
          order: 50 + idx,
        };
      })
      .filter(Boolean) as Omit<DailyTask, 'id' | 'userId'>[];

    // Also ensure a final pre-exam revision checkpoint 7 days before exam if not already covered
    const finalRevDate = addDaysISO(profile.examDate, -7);
    if (finalRevDate > today && !revisionDrafts.some((r) => r.date === finalRevDate)) {
      revisionDrafts.push({
        date: finalRevDate,
        subject: chapter.subject,
        subBranch: chapter.subBranch,
        chapterId: chapter.id,
        chapterName: chapter.name,
        title: `Final revision: ${chapter.name}`,
        description: 'Quick pre-exam review of high-yield points and mistakes log.',
        taskType: 'revision',
        estimatedMinutes: 25,
        priority: 'high',
        status: 'pending',
        revisionIntervalDay: Math.max(1, daysBetween(today, finalRevDate)),
        order: 90,
      });
    }

    if (revisionDrafts.length > 0) {
      const created = await batchAddTasks(user.uid, revisionDrafts);
      setTasks((prev) => [...prev, ...created]);
      const nextDate = revisionDrafts[0].date;
      await updateChapterDoc(user.uid, chapter.id, { nextRevisionDate: nextDate, revisionStage: 1 });
      setChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, nextRevisionDate: nextDate, revisionStage: 1 } : c))
      );
      notify('info', `Scheduled ${revisionDrafts.length} spaced revision checkpoints for ${chapter.name}.`);
    }
  };

  // Tasks CRUD
  const handleAddTask = async (task: Omit<DailyTask, 'id' | 'userId'>) => {
    if (!user) return;
    const saved = await addTaskDoc(user.uid, task);
    setTasks((prev) => [...prev, saved]);
  };

  const handleToggleTask = async (task: DailyTask) => {
    if (!user) return;
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    const completedAt = nextStatus === 'completed' ? new Date().toISOString() : undefined;
    await updateTaskDoc(user.uid, task.id, { status: nextStatus, completedAt });
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus, completedAt } : t))
    );
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;
    await deleteTaskDoc(user.uid, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleMoveTaskDate = async (taskId: string, newDate: string) => {
    if (!user) return;
    const today = getTodayISO();
    const nextStatus = newDate >= today ? 'pending' : 'backlog';
    await updateTaskDoc(user.uid, taskId, { date: newDate, status: nextStatus });
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, date: newDate, status: nextStatus } : t))
    );
    notify('info', `Moved task to ${newDate}.`);
  };

  // AI Daily Plan / Reschedule
  const handleGeneratePlan = async (mode: 'generate' | 'reschedule', days = 4) => {
    if (!user || !profile) return;
    setAiBusy(true);
    setStrategyNote(null);

    try {
      const today = getTodayISO();
      const daysLeft = Math.max(1, daysBetween(today, profile.examDate));
      const backlog = tasks.filter(
        (t) => t.status === 'backlog' || (t.status === 'pending' && t.date < today)
      );
      const revisionsDue = tasks
        .filter((t) => t.taskType === 'revision' && t.status !== 'completed' && t.date <= addDaysISO(today, 3))
        .map((t) => ({
          chapterId: t.chapterId,
          chapterName: t.chapterName,
          subject: (t.subject === 'general' ? 'biology' : t.subject) as Subject,
          subBranch: (t.subBranch === 'general' ? 'botany' : t.subBranch) as Chapter['subBranch'],
          intervalDay: t.revisionIntervalDay ?? 1,
        }));

      const weakChapters = buildWeakChaptersFromTests(mockTests);

      const response = await fetch('/api/ai/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: profile.name,
          todayDate: today,
          examDate: profile.examDate,
          daysRemaining: daysLeft,
          dailyStudyHours: profile.dailyStudyHours,
          prepLevel: profile.prepLevel,
          weeklyTestDay: profile.weeklyTestDay,
          daysToGenerate: days,
          startingAlternateSubject: rotationStart,
          chapters: chapters.map((c) => ({
            id: c.id,
            subject: c.subject,
            subBranch: c.subBranch,
            name: c.name,
            lectureCount: c.lectureCount,
            lecturesCompleted: c.lecturesCompleted,
            recommendedDate: c.recommendedDate || null,
            difficulty: c.difficulty,
            weightage: c.weightage,
            dppTarget: c.dppTarget,
            dppDone: c.dppDone,
            pyqTarget: c.pyqTarget,
            pyqDone: c.pyqDone,
            isComplete: c.isComplete,
            progressPct: calculateChapterProgress(c),
          })),
          existingBacklog: backlog.map((t) => ({
            id: t.id,
            date: t.date,
            subject: t.subject,
            chapterName: t.chapterName,
            title: t.title,
            taskType: t.taskType,
            estimatedMinutes: t.estimatedMinutes,
            priority: t.priority,
            status: t.status,
          })),
          revisionsDue,
          weakChapters,
          mode,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate daily plan.');
      }

      const generatedList: Omit<DailyTask, 'id' | 'userId'>[] = (data.tasks || []).map(
        (t: Omit<DailyTask, 'id' | 'userId'>, idx: number) => ({
          date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : today,
          subject: t.subject || 'general',
          subBranch: t.subBranch || 'general',
          chapterName: t.chapterName || 'NEET Focus',
          title: t.title || 'Study Task',
          description: t.description || '',
          taskType: t.taskType || 'theory',
          estimatedMinutes: Math.max(10, Math.min(360, Math.round(t.estimatedMinutes || 45))),
          priority: t.priority || 'medium',
          status: 'pending' as const,
          order: idx,
        })
      );

      if (generatedList.length === 0) {
        throw new Error('AI did not return any tasks. Please try again.');
      }

      // Only replace uncompleted non-revision pending tasks on regenerated dates (+ old backlog if rescheduling)
      const genDates = new Set(generatedList.map((g) => g.date));
      const idsToReplace = tasks
        .filter(
          (t) =>
            t.status !== 'completed' &&
            t.taskType !== 'revision' &&
            (genDates.has(t.date) || (mode === 'reschedule' && t.status === 'backlog'))
        )
        .map((t) => t.id);

      const created = await batchAddTasks(user.uid, generatedList);
      if (idsToReplace.length > 0) {
        await batchDeleteTasks(user.uid, idsToReplace);
      }

      const replacedSet = new Set(idsToReplace);
      setTasks((prev) => [...prev.filter((t) => !replacedSet.has(t.id)), ...created]);
      setStrategyNote(data.strategyNote || null);
      setActiveView('tasks');
      notify(
        'info',
        mode === 'reschedule'
          ? `Rescheduled ${created.length} tasks across ${days} days while protecting revision slots.`
          : `Generated ${created.length} personalized tasks for the next ${days} days.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to generate AI plan.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleRefreshBrief = async () => {
    if (!user || !profile) return;
    setBriefBusy(true);
    try {
      const today = getTodayISO();
      const todayList = tasks.filter((t) => t.date === today);
      const latest = mockTests.length
        ? [...mockTests].sort((a, b) => b.date.localeCompare(a.date))[0].totalMarks
        : null;

      const res = await fetch('/api/ai/daily-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: profile.name,
          daysRemaining: Math.max(0, daysBetween(today, profile.examDate)),
          overallProgress: calculateOverallProgress(chapters),
          pendingToday: todayList.filter((t) => t.status === 'pending').length,
          completedToday: todayList.filter((t) => t.status === 'completed').length,
          backlogCount: tasks.filter((t) => t.status === 'backlog').length,
          revisionDueCount: tasks.filter((t) => t.taskType === 'revision' && t.status !== 'completed' && t.date <= today).length,
          latestTestScore: latest,
          targetScore: profile.targetScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not refresh daily note.');
      await handleSaveProfile({
        lastMotivation: data.message,
        lastMotivationDate: today,
      });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load daily note.');
    } finally {
      setBriefBusy(false);
    }
  };

  // Mock tests CRUD
  const handleAddMockTest = async (test: Omit<MockTest, 'id' | 'userId'>) => {
    if (!user) return;
    const saved = await addMockTestDoc(user.uid, test);
    setMockTests((prev) => [...prev, saved]);
    notify('info', `Recorded ${saved.name} (${saved.totalMarks} marks, ${saved.accuracy}% accuracy).`);
  };

  const handleDeleteMockTest = async (testId: string) => {
    if (!user) return;
    await deleteMockTestDoc(user.uid, testId);
    setMockTests((prev) => prev.filter((t) => t.id !== testId));
  };

  const backlogCount = useMemo(() => {
    const today = getTodayISO();
    return tasks.filter((t) => t.status === 'backlog' || (t.status === 'pending' && t.date < today)).length;
  }, [tasks]);

  const daysRemaining = profile ? Math.max(0, daysBetween(getTodayISO(), profile.examDate)) : 0;

  // Loading state
  if (!authReady || (user && dataLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading Mission Control...</p>
        </div>
      </div>
    );
  }

  // Signed-out Landing
  if (!user) {
    return (
      <AuthLanding
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
        darkMode={darkMode}
        onToggleTheme={toggleTheme}
      />
    );
  }

  // First-time Onboarding
  if (!profile || !profile.onboardingCompleted) {
    return (
      <OnboardingWizard
        userId={user.uid}
        initialName={user.displayName || ''}
        initialEmail={user.email || undefined}
        onComplete={handleOnboardingComplete}
        saving={savingOnboarding}
      />
    );
  }

  return (
    <AppShell
      activeView={activeView}
      onSelectView={(view) => setActiveView(view)}
      studentName={profile.name}
      daysRemaining={daysRemaining}
      darkMode={darkMode}
      onToggleTheme={toggleTheme}
      backlogCount={backlogCount}
    >
      {toast && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-sm flex items-start justify-between gap-3 ${
            toast.kind === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
              : 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/60 text-teal-900 dark:text-teal-200'
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="shrink-0 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeView === 'dashboard' && (
        <DashboardView
          profile={profile}
          chapters={chapters}
          tasks={tasks}
          mockTests={mockTests}
          onNavigate={(view, subject) => {
            if (subject) setSyllabusSubject(subject);
            setActiveView(view);
          }}
          onGeneratePlan={(mode) => handleGeneratePlan(mode, 4)}
          onRefreshBrief={handleRefreshBrief}
          aiBusy={aiBusy}
          briefBusy={briefBusy}
        />
      )}

      {activeView === 'syllabus' && (
        <SyllabusView
          chapters={chapters}
          pdfUploads={pdfUploads}
          initialSubject={syllabusSubject}
          onAddChapter={handleAddChapter}
          onUpdateChapter={handleUpdateChapter}
          onDeleteChapter={handleDeleteChapter}
          onRecordPdfUpload={handleRecordPdfUpload}
          onChapterCompleted={handleChapterCompleted}
        />
      )}

      {activeView === 'tasks' && (
        <DailyTasksView
          profile={profile}
          tasks={tasks}
          onToggleTask={handleToggleTask}
          onDeleteTask={handleDeleteTask}
          onAddTask={handleAddTask}
          onMoveTaskDate={handleMoveTaskDate}
          onGeneratePlan={handleGeneratePlan}
          aiBusy={aiBusy}
          strategyNote={strategyNote}
          rotationStart={rotationStart}
          onChangeRotationStart={handleChangeRotationStart}
        />
      )}

      {activeView === 'calendar' && (
        <CalendarView
          profile={profile}
          tasks={tasks}
          mockTests={mockTests}
          onMoveTaskDate={handleMoveTaskDate}
          onToggleTask={handleToggleTask}
        />
      )}

      {activeView === 'tests' && (
        <MockTestsView
          mockTests={mockTests}
          targetScore={profile.targetScore}
          onAddMockTest={handleAddMockTest}
          onDeleteMockTest={handleDeleteMockTest}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsView
          chapters={chapters}
          tasks={tasks}
          mockTests={mockTests}
        />
      )}

      {activeView === 'profile' && (
        <ProfileView
          profile={profile}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MissionControlApp />
    </ErrorBoundary>
  );
}
