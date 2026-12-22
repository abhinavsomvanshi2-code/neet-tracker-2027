import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  DailyTask,
  Subject,
  TaskPriority,
  TaskType,
  UserProfile,
} from '../types/neet';
import {
  addDaysISO,
  formatDayMonth,
  formatDuration,
  getTodayISO,
} from '../utils/neetCalculations';

interface DailyTasksViewProps {
  profile: UserProfile;
  tasks: DailyTask[];
  onToggleTask: (task: DailyTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onAddTask: (task: Omit<DailyTask, 'id' | 'userId'>) => Promise<void>;
  onMoveTaskDate: (taskId: string, newDate: string) => Promise<void>;
  onGeneratePlan: (mode: 'generate' | 'reschedule', days?: number) => Promise<void>;
  aiBusy: boolean;
  strategyNote: string | null;
  rotationStart: 'chemistry' | 'physics';
  onChangeRotationStart: (subject: 'chemistry' | 'physics') => void;
}

const SUBJECT_TEXT_COLOR: Record<string, string> = {
  physics: 'text-blue-700 dark:text-blue-400',
  chemistry: 'text-amber-700 dark:text-amber-400',
  biology: 'text-emerald-700 dark:text-emerald-400',
  general: 'text-slate-600 dark:text-slate-400',
};

export const DailyTasksView: React.FC<DailyTasksViewProps> = ({
  profile,
  tasks,
  onToggleTask,
  onDeleteTask,
  onAddTask,
  onMoveTaskDate,
  onGeneratePlan,
  aiBusy,
  strategyNote,
  rotationStart,
  onChangeRotationStart,
}) => {
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [subjectFilter, setSubjectFilter] = useState<'all' | Subject | 'backlog'>('all');
  const [showAdd, setShowAdd] = useState(false);

  // Manual task form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject>('physics');
  const [chapterName, setChapterName] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('lecture');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [savingTask, setSavingTask] = useState(false);

  const dateStrip = useMemo(() => {
    const out = [];
    for (let i = -2; i <= 5; i++) {
      const iso = addDaysISO(today, i);
      const dt = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
      out.push({
        iso,
        dow: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
        day: dt.getDate(),
        isToday: iso === today,
      });
    }
    return out;
  }, [today]);

  const backlogTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'backlog' || (t.status === 'pending' && t.date < today))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [tasks, today]
  );

  const visibleTasks = useMemo(() => {
    if (subjectFilter === 'backlog') {
      return backlogTasks;
    }
    return tasks
      .filter((t) => t.date === selectedDate)
      .filter((t) => subjectFilter === 'all' || t.subject === subjectFilter)
      .sort((a, b) => {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (a.status !== 'completed' && b.status === 'completed') return -1;
        const pRank = { high: 0, medium: 1, low: 2 };
        return (pRank[a.priority] - pRank[b.priority]) || (a.order - b.order);
      });
  }, [tasks, backlogTasks, selectedDate, subjectFilter]);

  const selectedDayMinutes = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDate)
        .reduce((sum, t) => sum + t.estimatedMinutes, 0),
    [tasks, selectedDate]
  );

  const selectedDayDoneMin = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDate && t.status === 'completed')
        .reduce((sum, t) => sum + t.estimatedMinutes, 0),
    [tasks, selectedDate]
  );

  const budgetMin = Math.round(profile.dailyStudyHours * 60);
  const overloaded = selectedDayMinutes > budgetMin;

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingTask(true);
    try {
      await onAddTask({
        date: selectedDate,
        subject,
        subBranch: subject === 'physics' ? 'physics' : subject === 'chemistry' ? 'physical' : 'botany',
        chapterName: chapterName.trim() || 'General Focus',
        title: title.trim(),
        description: description.trim() || `${title.trim()}`,
        taskType,
        estimatedMinutes: Math.max(5, Math.min(600, estimatedMinutes)),
        priority,
        status: 'pending',
        order: visibleTasks.length,
      });
      setTitle('');
      setChapterName('');
      setDescription('');
      setShowAdd(false);
    } finally {
      setSavingTask(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & AI Controls */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            Daily To-Do List
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            Budget: {formatDuration(budgetMin)} · Scheduled: {formatDuration(selectedDayMinutes)} ({formatDuration(selectedDayDoneMin)} done)
            {overloaded && <span className="text-amber-700 dark:text-amber-400 font-medium"> · Over daily limit</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onGeneratePlan('generate', 4)}
            disabled={aiBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors min-h-[42px] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${aiBusy ? 'animate-spin' : ''}`} />
            {aiBusy ? 'Generating...' : 'AI Generate 4-Day Plan'}
          </button>

          <button
            type="button"
            onClick={() => onGeneratePlan('reschedule', 4)}
            disabled={aiBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 text-sm font-medium transition-colors min-h-[42px] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            RESCHEDULE MY PLAN
          </button>

          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[42px] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        </div>
      </section>

      {/* Alternating Daily Chapter Rotation Control */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Daily lectures: 1 Biology chapter every day + alternating {rotationStart === 'chemistry' ? 'Chemistry' : 'Physics'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Day 1: Biology + {rotationStart === 'chemistry' ? 'Chemistry' : 'Physics'} lectures · Day 2: Biology + {rotationStart === 'chemistry' ? 'Physics' : 'Chemistry'} lectures + timed test match · Repeats
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0 w-fit">
          <button
            type="button"
            onClick={() => onChangeRotationStart('chemistry')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[34px] ${
              rotationStart === 'chemistry'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Start with Chemistry
          </button>
          <button
            type="button"
            onClick={() => onChangeRotationStart('physics')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[34px] ${
              rotationStart === 'physics'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Start with Physics
          </button>
        </div>
      </section>

      {strategyNote && (
        <div className="p-4 rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/50 dark:bg-teal-950/30 text-sm text-teal-900 dark:text-teal-200">
          {strategyNote}
        </div>
      )}

      {/* Horizontal Touch Date Scroller */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {dateStrip.map((d) => {
          const active = subjectFilter !== 'backlog' && selectedDate === d.iso;
          const count = tasks.filter((t) => t.date === d.iso).length;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => {
                setSelectedDate(d.iso);
                if (subjectFilter === 'backlog') setSubjectFilter('all');
              }}
              className={`min-w-[68px] py-2.5 px-3 rounded-xl border text-center transition-colors shrink-0 cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              <div className="text-[11px] opacity-80">{d.isToday ? 'Today' : d.dow}</div>
              <div className="font-mono text-base font-semibold tabular-nums leading-tight mt-0.5">{d.day}</div>
              <div className="text-[10px] opacity-70 tabular-nums mt-0.5">{count} tasks</div>
            </button>
          );
        })}
      </div>

      {/* Filter Segmented Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'physics', 'chemistry', 'biology', 'backlog'] as const).map((tab) => {
          const active = subjectFilter === tab;
          const label =
            tab === 'all'
              ? 'All subjects'
              : tab === 'backlog'
                ? `Backlog (${backlogTasks.length})`
                : tab.charAt(0).toUpperCase() + tab.slice(1);
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setSubjectFilter(tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white dark:bg-teal-600'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Manual Task Creator */}
      {showAdd && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Add task for {formatDayMonth(selectedDate)}
            </h2>
            <button type="button" onClick={() => setShowAdd(false)} className="cursor-pointer">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title (e.g. Solve 25 Electrostatics PYQs)"
              className="sm:col-span-2 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              value={chapterName}
              onChange={(e) => setChapterName(e.target.value)}
              placeholder="Chapter name"
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value as Subject)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as TaskType)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="lecture">Lecture</option>
              <option value="theory">Theory / Notes</option>
              <option value="ncert">NCERT Reading</option>
              <option value="formula">Formula / Reactions</option>
              <option value="diagram">Diagrams / Tables</option>
              <option value="dpp">DPP Assignment</option>
              <option value="pyq">NEET PYQs</option>
              <option value="mcq">MCQ Practice</option>
              <option value="revision">Revision</option>
              <option value="test">Mock / Chapter Test</option>
            </select>
            <input
              type="number"
              min={5}
              max={600}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              placeholder="Minutes"
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <button
              type="submit"
              disabled={savingTask}
              className="h-10 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
            >
              {savingTask ? 'Adding...' : 'Save Task'}
            </button>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional instructions or notes"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </form>
      )}

      {/* Task Rows */}
      {visibleTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {subjectFilter === 'backlog'
              ? 'No overdue backlog tasks'
              : `No tasks scheduled for ${formatDayMonth(selectedDate)}`}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {subjectFilter === 'backlog'
              ? 'Unfinished past tasks automatically move here so nothing gets silently dropped.'
              : 'Use AI Generate 3-Day Plan to build a balanced Physics, Chemistry, and Biology schedule within your daily hours.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {visibleTasks.map((task) => {
            const done = task.status === 'completed';
            const isOverdue = task.status === 'backlog' || (task.status === 'pending' && task.date < today);

            return (
              <div
                key={task.id}
                className={`p-4 sm:p-5 flex items-start gap-3.5 transition-colors ${
                  done ? 'opacity-65' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task)}
                  aria-label={done ? 'Mark task incomplete' : 'Mark task complete'}
                  className="min-w-[44px] min-h-[44px] -m-2 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      done
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'border-slate-300 dark:border-slate-600 hover:border-teal-600'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className={`font-semibold capitalize ${SUBJECT_TEXT_COLOR[task.subject] || ''}`}>
                      {task.subject}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span className="text-slate-600 dark:text-slate-400 truncate max-w-[200px]">
                      {task.chapterName}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDuration(task.estimatedMinutes)}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span className="capitalize text-slate-500 dark:text-slate-400">{task.priority}</span>
                    {isOverdue && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Backlog from {formatDayMonth(task.originalDate || task.date)}
                        </span>
                      </>
                    )}
                  </div>

                  <p
                    className={`text-sm sm:text-base font-medium ${
                      done
                        ? 'line-through text-slate-500 dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && task.description !== task.title && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {task.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isOverdue && (
                    <button
                      type="button"
                      onClick={() => onMoveTaskDate(task.id, today)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 px-2.5 h-9 rounded-lg border border-teal-200 dark:border-teal-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 whitespace-nowrap cursor-pointer"
                    >
                      Move to today
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label="Delete task"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
