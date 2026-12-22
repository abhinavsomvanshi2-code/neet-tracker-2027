import React, { useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, FileUp, Target } from 'lucide-react';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({
  onSignIn,
  loading,
  error,
  darkMode,
  onToggleTheme,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-slate-900 dark:text-slate-50">
            NEET 2027 Mission Control
          </span>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px] px-2 cursor-pointer"
            >
              {darkMode ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 flex items-center">
        <div className="max-w-7xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left column */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium tracking-wide text-teal-700 dark:text-teal-400">
                Physics · Chemistry · Biology
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-slate-50">
                Your syllabus. Your daily targets. Your NEET success.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Upload your actual Physics, Chemistry, and Biology study-plan PDFs. Build an honest daily checklist grounded in your exam countdown, protect spaced revision, and reschedule missed work automatically.
              </p>

              {error && (
                <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors disabled:opacity-60 min-h-[48px] whitespace-nowrap cursor-pointer"
                >
                  {loading ? 'Connecting account...' : 'Continue with Google'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Private cloud sync across phone, tablet, and desktop
                </span>
              </div>
            </div>

            {/* Right column visual */}
            <div className="lg:col-span-6 flex">
              <div className="w-full min-h-[280px] sm:min-h-[360px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 relative">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/hero_onboarding_desk_1797934778255.jpg"
                    alt="Focused medical student study desk at dawn with science textbooks and notebook"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-200 to-teal-100 dark:from-slate-900 dark:to-teal-950 p-8 text-center">
                    <div className="space-y-2">
                      <BookOpen className="w-10 h-10 mx-auto text-teal-700 dark:text-teal-400" />
                      <p className="font-display text-lg font-semibold text-slate-800 dark:text-slate-200">
                        NEET 2027 Mission Control
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-column feature strip below split hero */}
          <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-2">
              <FileUp className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Real PDF Extraction
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Parses your exact chapter names, lecture counts, DPPs, and dates without inventing missing details.
              </p>
            </div>
            <div className="space-y-2">
              <BookOpen className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Subject-Specific Trackers
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Separates Physical, Organic, Inorganic Chemistry plus Botany and Zoology with real completion gates.
              </p>
            </div>
            <div className="space-y-2">
              <CalendarDays className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Backlog & Spaced Revision
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Missed tasks move safely to backlog while same-day, 1, 7, and 14-day revisions stay protected.
              </p>
            </div>
            <div className="space-y-2">
              <Target className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                +4 / -1 Mock Analytics
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Automatic NEET scoring, accuracy trends, weak-chapter detection, and four-phase exam countdown.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
