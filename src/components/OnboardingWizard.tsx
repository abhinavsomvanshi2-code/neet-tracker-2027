import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { PrepLevel, SubjectStatus, UserProfile, Weekday } from '../types/neet';

interface OnboardingWizardProps {
  userId: string;
  initialName: string;
  initialEmail?: string;
  onComplete: (profile: UserProfile) => Promise<void>;
  saving: boolean;
}

const PREP_LEVELS: { value: PrepLevel; title: string; desc: string }[] = [
  { value: 'beginner', title: 'Beginner', desc: 'Starting fresh with most chapters ahead' },
  { value: 'intermediate', title: 'Intermediate', desc: 'Core concepts covered for part of the syllabus' },
  { value: 'advanced', title: 'Advanced', desc: 'Most chapters studied, sharpening practice' },
  { value: 'revision', title: 'Revision stage', desc: 'Focusing on active recall and full mock tests' },
];

const SUBJECT_STATUS_OPTIONS: { value: SubjectStatus; label: string }[] = [
  { value: 'not_started', label: 'Not started' },
  { value: 'early', label: 'Early (< 30%)' },
  { value: 'halfway', label: 'Halfway (30–60%)' },
  { value: 'mostly_done', label: 'Mostly done (60–85%)' },
  { value: 'revision', label: 'In revision' },
];

const WEEKDAYS: { value: Weekday; label: string }[] = [
  { value: 'sunday', label: 'Sunday' },
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  userId,
  initialName,
  initialEmail,
  onComplete,
  saving,
}) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initialName || '');
  const [examYear, setExamYear] = useState(2027);
  const [examDate, setExamDate] = useState('2027-05-02');
  const [dailyStudyHours, setDailyStudyHours] = useState(8);
  const [dailyStudyTime, setDailyStudyTime] = useState('06:00 AM – 09:30 PM');
  const [prepLevel, setPrepLevel] = useState<PrepLevel>('intermediate');
  const [physicsStatus, setPhysicsStatus] = useState<SubjectStatus>('early');
  const [chemistryStatus, setChemistryStatus] = useState<SubjectStatus>('early');
  const [biologyStatus, setBiologyStatus] = useState<SubjectStatus>('halfway');
  const [targetScore, setTargetScore] = useState(650);
  const [weeklyTestDay, setWeeklyTestDay] = useState<Weekday>('sunday');
  const [formError, setFormError] = useState<string | null>(null);

  const handleNext = () => {
    setFormError(null);
    if (step === 1) {
      if (!name.trim()) {
        setFormError('Please enter your name to continue.');
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
        setFormError('Please select a valid exam date.');
        return;
      }
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Please enter your name.');
      return;
    }

    const profile: UserProfile = {
      userId,
      name: name.trim(),
      email: initialEmail,
      examYear,
      examDate,
      dailyStudyHours,
      dailyStudyTime: dailyStudyTime.trim() || '06:00 AM – 09:30 PM',
      prepLevel,
      physicsStatus,
      chemistryStatus,
      biologyStatus,
      targetScore,
      weeklyTestDay,
      revisionIntervals: [0, 1, 7, 14, 30],
      phaseShares: [45, 25, 20, 10],
      onboardingCompleted: true,
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      remindersEnabled: false,
      reminderTime: '07:00',
    };

    try {
      await onComplete(profile);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save your profile. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {/* Progress bar */}
        <div className="h-1 bg-slate-100 dark:bg-slate-800 w-full">
          <div
            className="h-full bg-teal-700 dark:bg-teal-500 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-7">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              Setup · Step {step} of 3
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
              {step === 1 && 'Personalize your NEET plan'}
              {step === 2 && 'Where are you right now?'}
              {step === 3 && 'Daily schedule & test goals'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {step === 1 && 'Your countdown, daily time budget, and four preparation phases adapt automatically to these details.'}
              {step === 2 && 'Honest starting levels help the AI planner balance lectures, practice, and revision realistically.'}
              {step === 3 && 'You can change your exam date, daily hours, and revision intervals anytime from Profile.'}
            </p>
          </div>

          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div className="space-y-1.5">
                <label htmlFor="onb-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Student Name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="onb-year" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    NEET Exam Year
                  </label>
                  <select
                    id="onb-year"
                    value={examYear}
                    onChange={(e) => setExamYear(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                  >
                    <option value={2027}>NEET 2027</option>
                    <option value={2028}>NEET 2028</option>
                    <option value={2029}>NEET 2029</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="onb-date" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Target Exam Date
                  </label>
                  <input
                    id="onb-date"
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="onb-hours" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Daily Available Study Hours
                  </label>
                  <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {dailyStudyHours} hrs / day
                  </span>
                </div>
                <input
                  id="onb-hours"
                  type="range"
                  min={2}
                  max={14}
                  step={0.5}
                  value={dailyStudyHours}
                  onChange={(e) => setDailyStudyHours(Number(e.target.value))}
                  className="w-full accent-teal-700 cursor-pointer"
                />
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>2 hrs</span>
                  <span>8 hrs</span>
                  <span>14 hrs</span>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Current Preparation Level
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PREP_LEVELS.map((lvl) => {
                    const active = prepLevel === lvl.value;
                    return (
                      <button
                        key={lvl.value}
                        type="button"
                        onClick={() => setPrepLevel(lvl.value)}
                        className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 dark:border-teal-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {lvl.title}
                          </span>
                          {active && <Check className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{lvl.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1.5">
                  <label htmlFor="onb-phy" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Physics Status
                  </label>
                  <select
                    id="onb-phy"
                    value={physicsStatus}
                    onChange={(e) => setPhysicsStatus(e.target.value as SubjectStatus)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                  >
                    {SUBJECT_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="onb-chem" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Chemistry Status
                  </label>
                  <select
                    id="onb-chem"
                    value={chemistryStatus}
                    onChange={(e) => setChemistryStatus(e.target.value as SubjectStatus)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                  >
                    {SUBJECT_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="onb-bio" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Biology Status
                  </label>
                  <select
                    id="onb-bio"
                    value={biologyStatus}
                    onChange={(e) => setBiologyStatus(e.target.value as SubjectStatus)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                  >
                    {SUBJECT_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 animate-fade-in">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="onb-score" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Target NEET Score
                  </label>
                  <span className="font-mono text-base font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {targetScore} / 720
                  </span>
                </div>
                <input
                  id="onb-score"
                  type="range"
                  min={400}
                  max={720}
                  step={5}
                  value={targetScore}
                  onChange={(e) => setTargetScore(Number(e.target.value))}
                  className="w-full accent-teal-700 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="onb-window" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Preferred Daily Study Window
                  </label>
                  <input
                    id="onb-window"
                    type="text"
                    value={dailyStudyTime}
                    onChange={(e) => setDailyStudyTime(e.target.value)}
                    placeholder="e.g., 06:00 AM – 09:30 PM"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="onb-testday" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Weekly Mock Test Day
                  </label>
                  <select
                    id="onb-testday"
                    value={weeklyTestDay}
                    onChange={(e) => setWeeklyTestDay(e.target.value as Weekday)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Default spaced revision schedule: same-day, next-day, 7-day, 14-day, and 30-day review after chapter completion. You can customize these intervals anytime inside Profile.
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[44px] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors min-h-[44px] cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Creating workspace...' : 'Launch Dashboard'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
