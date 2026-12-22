import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DailyTask, MockTest, UserProfile } from '../types/neet';
import {
  addDaysISO,
  formatDayMonth,
  formatDuration,
  getTodayISO,
} from '../utils/neetCalculations';

interface CalendarViewProps {
  profile: UserProfile;
  tasks: DailyTask[];
  mockTests: MockTest[];
  onMoveTaskDate: (taskId: string, newDate: string) => Promise<void>;
  onToggleTask: (task: DailyTask) => Promise<void>;
}

type CalMode = 'daily' | 'weekly' | 'monthly';

export const CalendarView: React.FC<CalendarViewProps> = ({
  profile,
  tasks,
  mockTests,
  onMoveTaskDate,
  onToggleTask,
}) => {
  const today = getTodayISO();
  const [mode, setMode] = useState<CalMode>('monthly');
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthCursor, setMonthCursor] = useState(() => {
    const dt = new Date();
    return { year: dt.getFullYear(), month: dt.getMonth() };
  });

  const testDatesSet = useMemo(() => new Set(mockTests.map((t) => t.date)), [mockTests]);

  const monthDays = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
    const cells: { iso: string | null; day: number | null }[] = [];

    for (let i = 0; i < startWeekday; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const m = String(monthCursor.month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      cells.push({ iso: `${monthCursor.year}-${m}-${dayStr}`, day: d });
    }
    return cells;
  }, [monthCursor]);

  const weekDates = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 7; i++) {
      arr.push(addDaysISO(selectedDate, i - 1));
    }
    return arr;
  }, [selectedDate]);

  const selectedDayTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate]
  );

  const monthTitle = new Date(monthCursor.year, monthCursor.month, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const weekdayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };
  const mockDayIndex = weekdayMap[profile.weeklyTestDay] ?? 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            Calendar & Study Planner
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track completed tasks, revisions, mock tests, and move tasks between dates.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
          {(['daily', 'weekly', 'monthly'] as CalMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer min-h-[36px] ${
                mode === m
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </section>

      {mode === 'monthly' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {monthTitle}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                  )
                }
                aria-label="Previous month"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                  )
                }
                aria-label="Next month"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-xs text-slate-500 dark:text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 font-medium">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {monthDays.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty-${idx}`} className="h-16 sm:h-20" />;
              }
              const dayTasks = tasks.filter((t) => t.date === cell.iso);
              const done = dayTasks.filter((t) => t.status === 'completed').length;
              const pending = dayTasks.filter((t) => t.status !== 'completed').length;
              const hasRevision = dayTasks.some((t) => t.taskType === 'revision');
              const isSelected = selectedDate === cell.iso;
              const isToday = cell.iso === today;
              const isExam = cell.iso === profile.examDate;
              const isWeeklyMock = new Date(monthCursor.year, monthCursor.month, cell.day).getDay() === mockDayIndex;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`h-16 sm:h-20 p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 dark:border-teal-500'
                      : isExam
                        ? 'border-red-400 dark:border-red-700'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'font-bold text-teal-700 dark:text-teal-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {isExam && <span className="text-[10px] font-semibold text-red-600">NEET</span>}
                  </div>
                  <div className="text-[10px] sm:text-[11px] leading-tight space-y-0.5 truncate w-full">
                    {done > 0 && (
                      <div className="text-emerald-700 dark:text-emerald-400 tabular-nums">{done} done</div>
                    )}
                    {pending > 0 && (
                      <div className="text-amber-700 dark:text-amber-400 tabular-nums">{pending} left</div>
                    )}
                    {hasRevision && (
                      <div className="text-blue-700 dark:text-blue-400 hidden sm:block">Rev</div>
                    )}
                    {(testDatesSet.has(cell.iso) || isWeeklyMock) && (
                      <div className="text-slate-500 dark:text-slate-400 hidden sm:block">Test</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {mode === 'weekly' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {weekDates.map((iso) => {
            const list = tasks.filter((t) => t.date === iso);
            return (
              <div
                key={iso}
                className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 space-y-3 ${
                  iso === selectedDate
                    ? 'border-teal-600 dark:border-teal-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    {iso === today ? 'Today · ' : ''}
                    {formatDayMonth(iso)}
                  </button>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{list.length}</span>
                </div>
                {list.length === 0 ? (
                  <p className="text-xs text-slate-400">No tasks scheduled</p>
                ) : (
                  <ul className="space-y-2">
                    {list.map((t) => (
                      <li key={t.id} className="text-xs space-y-0.5 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => onToggleTask(t)}
                          className={`text-left w-full font-medium cursor-pointer ${
                            t.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {t.title}
                        </button>
                        <div className="text-[11px] text-slate-500 capitalize">
                          {t.subject} · {formatDuration(t.estimatedMinutes)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Selected Day Detail & Manual Move Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Schedule for {formatDayMonth(selectedDate)}
          </h2>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
          />
        </div>

        {selectedDayTasks.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No tasks scheduled on this date.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {selectedDayTasks.map((t) => (
              <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleTask(t)}
                    className={`text-sm font-medium text-left cursor-pointer ${
                      t.status === 'completed'
                        ? 'line-through text-slate-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {t.title}
                  </button>
                  <div className="text-xs text-slate-500 dark:text-slate-400 capitalize tabular-nums">
                    {t.subject} · {t.chapterName} · {formatDuration(t.estimatedMinutes)} · {t.taskType}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                  <span>Move to</span>
                  <input
                    type="date"
                    value={t.date}
                    onChange={(e) => {
                      if (e.target.value) onMoveTaskDate(t.id, e.target.value);
                    }}
                    className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </label>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
