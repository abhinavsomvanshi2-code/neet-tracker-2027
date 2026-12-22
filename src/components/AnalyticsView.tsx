import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Chapter, DailyTask, MockTest } from '../types/neet';
import {
  calculateOverallProgress,
  calculateSubjectProgress,
  formatDuration,
  getStreakDays,
  getTodayISO,
} from '../utils/neetCalculations';

interface AnalyticsViewProps {
  chapters: Chapter[];
  tasks: DailyTask[];
  mockTests: MockTest[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  chapters,
  tasks,
  mockTests,
}) => {
  const today = getTodayISO();

  const totalCompletedMin = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'completed')
        .reduce((sum, t) => sum + t.estimatedMinutes, 0),
    [tasks]
  );

  const streak = useMemo(() => getStreakDays(tasks), [tasks]);
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completionRate = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const backlogCount = tasks.filter(
    (t) => t.status === 'backlog' || (t.status === 'pending' && t.date < today)
  ).length;

  const avgAccuracy = useMemo(() => {
    if (mockTests.length === 0) return null;
    const sum = mockTests.reduce((acc, t) => acc + t.accuracy, 0);
    return Math.round((sum / mockTests.length) * 10) / 10;
  }, [mockTests]);

  const totalMcqs = useMemo(
    () =>
      chapters.reduce((sum, ch) => sum + ch.pyqDone + ch.mcqDone, 0) +
      mockTests.reduce((sum, t) => sum + t.totalQuestions, 0),
    [chapters, mockTests]
  );

  const subjectChart = useMemo(
    () => [
      { subject: 'Physics', completion: calculateSubjectProgress(chapters, 'physics') },
      { subject: 'Chemistry', completion: calculateSubjectProgress(chapters, 'chemistry') },
      { subject: 'Biology', completion: calculateSubjectProgress(chapters, 'biology') },
    ],
    [chapters]
  );

  const overallPct = calculateOverallProgress(chapters);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          Study Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Real metrics computed strictly from your logged tasks, chapters, and tests.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Logged study time</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatDuration(totalCompletedMin)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Consistency streak</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {streak}d
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Task completion rate</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {completionRate}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">MCQs & PYQs logged</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {totalMcqs}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Subject-Wise Syllabus Completion
          </h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="completion" name="Completion %" fill="#0f766e" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Preparation Summary
          </h2>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Overall syllabus</dt>
              <dd className="font-mono font-semibold tabular-nums">{overallPct}%</dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Verified chapters</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {chapters.filter((c) => c.isComplete).length} / {chapters.length}
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Average mock accuracy</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {avgAccuracy !== null ? `${avgAccuracy}%` : '—'}
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Active backlog</dt>
              <dd className="font-mono font-semibold tabular-nums">{backlogCount}</dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Mock tests logged</dt>
              <dd className="font-mono font-semibold tabular-nums">{mockTests.length}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
};
