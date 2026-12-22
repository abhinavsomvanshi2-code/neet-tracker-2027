import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  RefreshCw,
  Sparkles,
  BookOpen,
  FlaskConical,
  Leaf,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppView, Chapter, DailyTask, MockTest, Subject, UserProfile } from '../types/neet';
import {
  addDaysISO,
  calculateOverallProgress,
  calculatePreparationPhases,
  calculateSubjectProgress,
  daysBetween,
  formatDayMonth,
  formatDuration,
  formatShortDate,
  getTodayISO,
} from '../utils/neetCalculations';
import { ProgressRing } from './ProgressRing';

interface DashboardViewProps {
  profile: UserProfile;
  chapters: Chapter[];
  tasks: DailyTask[];
  mockTests: MockTest[];
  onNavigate: (view: AppView, subject?: Subject) => void;
  onGeneratePlan: (mode: 'generate' | 'reschedule') => Promise<void>;
  onRefreshBrief: () => Promise<void>;
  aiBusy: boolean;
  briefBusy: boolean;
}

const SUBJECT_VISUALS: Record<
  Subject,
  {
    title: string;
    subtitle: string;
    image: string;
    colorBar: string;
    fallbackBg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  physics: {
    title: 'Physics',
    subtitle: 'Mechanics · Optics · Modern Physics',
    image: '/src/assets/images/subject_physics_card_1797934778944.jpg',
    colorBar: 'bg-blue-600 dark:bg-blue-500',
    fallbackBg: 'from-slate-200 to-blue-100 dark:from-slate-800 dark:to-blue-950/60',
    Icon: BookOpen,
  },
  chemistry: {
    title: 'Chemistry',
    subtitle: 'Physical · Organic · Inorganic',
    image: '/src/assets/images/subject_chemistry_card_1797934780252.jpg',
    colorBar: 'bg-amber-600 dark:bg-amber-500',
    fallbackBg: 'from-slate-200 to-amber-100 dark:from-slate-800 dark:to-amber-950/60',
    Icon: FlaskConical,
  },
  biology: {
    title: 'Biology',
    subtitle: 'Botany · Zoology',
    image: '/src/assets/images/subject_biology_card_1797934779591.jpg',
    colorBar: 'bg-emerald-600 dark:bg-emerald-500',
    fallbackBg: 'from-slate-200 to-emerald-100 dark:from-slate-800 dark:to-emerald-950/60',
    Icon: Leaf,
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  chapters,
  tasks,
  mockTests,
  onNavigate,
  onGeneratePlan,
  onRefreshBrief,
  aiBusy,
  briefBusy,
}) => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const today = getTodayISO();
  const daysLeft = Math.max(0, daysBetween(today, profile.examDate));

  const overallPct = useMemo(() => calculateOverallProgress(chapters), [chapters]);
  const physicsPct = useMemo(() => calculateSubjectProgress(chapters, 'physics'), [chapters]);
  const chemPct = useMemo(() => calculateSubjectProgress(chapters, 'chemistry'), [chapters]);
  const bioPct = useMemo(() => calculateSubjectProgress(chapters, 'biology'), [chapters]);

  const subjectPctMap: Record<Subject, number> = {
    physics: physicsPct,
    chemistry: chemPct,
    biology: bioPct,
  };

  const todayTasks = useMemo(() => tasks.filter((t) => t.date === today), [tasks, today]);
  const todayDone = todayTasks.filter((t) => t.status === 'completed').length;
  const todayPending = todayTasks.filter((t) => t.status === 'pending').length;
  const todayPct = todayTasks.length > 0 ? Math.round((todayDone / todayTasks.length) * 100) : 0;
  const todayMinutes = todayTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);

  const backlogCount = useMemo(
    () => tasks.filter((t) => t.status === 'backlog' || (t.status === 'pending' && t.date < today)).length,
    [tasks, today]
  );

  const revisionsDue = useMemo(
    () =>
      tasks.filter(
        (t) => t.taskType === 'revision' && t.status !== 'completed' && t.date <= addDaysISO(today, 2)
      ),
    [tasks, today]
  );

  const weeklyChartData = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysISO(today, -i);
      const dayTasks = tasks.filter((t) => t.date === d);
      const done = dayTasks.filter((t) => t.status === 'completed').length;
      const pending = dayTasks.filter((t) => t.status !== 'completed').length;
      arr.push({
        day: formatDayMonth(d),
        completed: done,
        pending,
      });
    }
    return arr;
  }, [tasks, today]);

  const phases = useMemo(
    () => calculatePreparationPhases(profile, overallPct),
    [profile, overallPct]
  );

  const latestTest = useMemo(() => {
    if (mockTests.length === 0) return null;
    return [...mockTests].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [mockTests]);

  const firstName = profile.name.split(' ')[0] || profile.name;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Hero Greeting & Exam Countdown */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatShortDate(today)} · Exam {formatShortDate(profile.examDate)} · Target {profile.targetScore}/720
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
              Welcome back, {firstName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {profile.lastMotivation
                ? profile.lastMotivation
                : 'Your syllabus, daily targets, and spaced revision schedule stay synchronized here.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onGeneratePlan(backlogCount > 0 ? 'reschedule' : 'generate')}
                disabled={aiBusy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors min-h-[42px] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${aiBusy ? 'animate-spin' : ''}`} />
                {aiBusy
                  ? 'Building schedule...'
                  : backlogCount > 0
                    ? 'RESCHEDULE MY PLAN'
                    : 'Generate Daily Plan'}
              </button>
              <button
                type="button"
                onClick={onRefreshBrief}
                disabled={briefBusy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors min-h-[42px] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {briefBusy ? 'Updating...' : 'Daily note'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-8">
            <div className="space-y-0.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Countdown</div>
              <div className="font-mono text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {daysLeft}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">days left</div>
            </div>
            <ProgressRing value={overallPct} size={92} strokeWidth={8} label="Syllabus" />
          </div>
        </div>
      </section>

      {/* Compact Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Today's tasks</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {todayDone}/{todayTasks.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {todayPending} pending · {formatDuration(todayMinutes)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-amber-500/60 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Backlog queue</div>
          <div
            className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
              backlogCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {backlogCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {backlogCount > 0 ? 'Needs reschedule' : 'All caught up'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Revision due</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {revisionsDue.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Next 48 hours</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tests')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Latest mock test</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {latestTest ? `${latestTest.totalMarks}` : '—'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
            {latestTest ? `${latestTest.accuracy}% acc · ${formatDayMonth(latestTest.date)}` : 'Record first test'}
          </div>
        </button>
      </section>

      {/* Three Subject Progress Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
            Syllabus Progress
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('syllabus')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Open syllabus & PDFs
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['physics', 'chemistry', 'biology'] as Subject[]).map((subject) => {
            const meta = SUBJECT_VISUALS[subject];
            const pct = subjectPctMap[subject];
            const subjectChapters = chapters.filter((c) => c.subject === subject);
            const completedChapters = subjectChapters.filter((c) => c.isComplete).length;
            const FallbackIcon = meta.Icon;

            return (
              <button
                key={subject}
                type="button"
                onClick={() => onNavigate('syllabus', subject)}
                className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                  {!imgErrors[subject] ? (
                    <img
                      src={meta.image}
                      alt={`${meta.title} preparation study visual`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, [subject]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${meta.fallbackBg} flex items-center justify-center`}>
                      <FallbackIcon className="w-10 h-10 text-slate-600 dark:text-slate-300" />
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4 w-full">
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {meta.title}
                      </h3>
                      <span className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {meta.subtitle}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${meta.colorBar} rounded-full transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {subjectChapters.length > 0
                        ? `${completedChapters} of ${subjectChapters.length} chapters verified complete`
                        : 'Upload study plan PDF to begin tracking'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Ring + 7-Day Task Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Daily Focus Ring
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Target budget: {profile.dailyStudyHours}h / day · Scheduled: {formatDuration(todayMinutes)}
            </p>
          </div>

          <div className="flex items-center gap-6 py-2">
            <ProgressRing value={todayPct} size={112} strokeWidth={10} label="Today" />
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {todayDone}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">completed</span>
              </div>
              <div>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {todayPending}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">pending</span>
              </div>
              <div>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {revisionsDue.length}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">revisions due</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Open Today's Checklist
          </button>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                7-Day Task Execution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed vs. pending tasks across the past week
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Weekly test: <span className="capitalize font-medium text-slate-700 dark:text-slate-300">{profile.weeklyTestDay}</span>
            </span>
          </div>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="completed" name="Completed" fill="#0f766e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Four-Stage Preparation Plan */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Four-Stage Preparation Roadmap
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {daysLeft} total days
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {phases.map((phase) => (
            <div
              key={phase.index}
              className={`p-4 rounded-xl border ${
                phase.isCurrent
                  ? 'border-teal-600/60 bg-teal-50/40 dark:bg-teal-950/30 dark:border-teal-500/50'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>{phase.isCurrent ? 'Active stage' : 'Upcoming'}</span>
                <span className="font-mono tabular-nums">{phase.days}d</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {phase.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {phase.subtitle}
              </p>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
                {formatDayMonth(phase.startDate)} – {formatDayMonth(phase.endDate)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
