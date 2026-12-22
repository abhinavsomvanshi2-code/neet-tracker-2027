import React, { useState } from 'react';
import { Bell, LogOut, Save } from 'lucide-react';
import { PrepLevel, UserProfile, Weekday } from '../types/neet';

interface ProfileViewProps {
  profile: UserProfile;
  darkMode: boolean;
  onToggleTheme: () => void;
  onSaveProfile: (updates: Partial<Omit<UserProfile, 'userId'>>) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  darkMode,
  onToggleTheme,
  onSaveProfile,
  onSignOut,
}) => {
  const [name, setName] = useState(profile.name);
  const [examDate, setExamDate] = useState(profile.examDate);
  const [dailyHours, setDailyHours] = useState(profile.dailyStudyHours);
  const [dailyWindow, setDailyWindow] = useState(profile.dailyStudyTime);
  const [prepLevel, setPrepLevel] = useState<PrepLevel>(profile.prepLevel);
  const [targetScore, setTargetScore] = useState(profile.targetScore);
  const [weeklyTestDay, setWeeklyTestDay] = useState<Weekday>(profile.weeklyTestDay);
  const [intervalsInput, setIntervalsInput] = useState(profile.revisionIntervals.join(', '));
  const [reminderTime, setReminderTime] = useState(profile.reminderTime || '07:00');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const parsedIntervals = intervalsInput
      .split(',')
      .map((s) => Math.max(0, Math.min(180, Math.round(Number(s.trim())))))
      .filter((n) => Number.isFinite(n));

    try {
      await onSaveProfile({
        name: name.trim() || profile.name,
        examDate,
        dailyStudyHours: Math.max(1, Math.min(18, dailyHours)),
        dailyStudyTime: dailyWindow.trim(),
        prepLevel,
        targetScore: Math.max(100, Math.min(720, targetScore)),
        weeklyTestDay,
        revisionIntervals: parsedIntervals.length > 0 ? parsedIntervals.slice(0, 8) : [0, 1, 7, 14, 30],
        reminderTime,
      });
      setSavedMsg('Profile settings saved to cloud.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotifStatus(permission);
    await onSaveProfile({ remindersEnabled: permission === 'granted', reminderTime });
    if (permission === 'granted') {
      new Notification('NEET 2027 Mission Control', {
        body: 'Browser study reminders are enabled while this app is open.',
      });
    }
  };

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          Profile & Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          {profile.email ? `Signed in as ${profile.email} · Synced with Firebase Firestore` : 'Synced with Firebase Firestore'}
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Student Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Exam Date</span>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Daily Study Hours</span>
            <input
              type="number"
              min={1}
              max={18}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Target Score (/720)</span>
            <input
              type="number"
              min={100}
              max={720}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Preparation Level</span>
            <select
              value={prepLevel}
              onChange={(e) => setPrepLevel(e.target.value as PrepLevel)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="revision">Revision stage</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Weekly Mock Test Day</span>
            <select
              value={weeklyTestDay}
              onChange={(e) => setWeeklyTestDay(e.target.value as Weekday)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="sunday">Sunday</option>
              <option value="monday">Monday</option>
              <option value="tuesday">Tuesday</option>
              <option value="wednesday">Wednesday</option>
              <option value="thursday">Thursday</option>
              <option value="friday">Friday</option>
              <option value="saturday">Saturday</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Daily Study Window</span>
            <input
              type="text"
              value={dailyWindow}
              onChange={(e) => setDailyWindow(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Spaced Revision Intervals (days)
            </span>
            <input
              type="text"
              value={intervalsInput}
              onChange={(e) => setIntervalsInput(e.target.value)}
              placeholder="0, 1, 7, 14, 30"
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
            />
          </label>
        </div>

        {savedMsg && (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">{savedMsg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
          >
            Switch to {darkMode ? 'Light' : 'Dark'} mode
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Honest Browser Notification Panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-base font-semibold">Study Reminders</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {notifStatus === 'granted'
              ? 'Active: Browser notifications are granted while this tab is open.'
              : notifStatus === 'denied'
                ? 'Blocked by browser settings. Re-enable notifications in your browser to receive reminders.'
                : notifStatus === 'unsupported'
                  ? 'Browser notifications are not supported in this environment.'
                  : 'Not active yet. Grant browser permission to receive task and revision reminders.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            className="h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
          />
          <button
            type="button"
            onClick={handleRequestNotifications}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {notifStatus === 'granted' ? 'Test alert' : 'Enable alerts'}
          </button>
        </div>
      </section>

      <section className="flex justify-end">
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </section>
    </div>
  );
};
