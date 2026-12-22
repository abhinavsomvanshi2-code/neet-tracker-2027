import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  User,
} from 'lucide-react';
import { AppView } from '../types/neet';

interface AppShellProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  studentName: string;
  daysRemaining: number;
  darkMode: boolean;
  onToggleTheme: () => void;
  backlogCount: number;
  children: React.ReactNode;
}

const DESKTOP_NAV: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'syllabus', label: 'My Syllabus', icon: BookOpen },
  { id: 'tasks', label: 'Daily Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'tests', label: 'Mock Tests', icon: ClipboardList },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

// Requested exact 5-item bottom navigation on mobile
const MOBILE_NAV: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'syllabus', label: 'My Syllabus', icon: BookOpen },
  { id: 'tasks', label: 'Daily Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'profile', label: 'Profile', icon: User },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  syllabus: 'My Syllabus',
  tasks: 'Daily Tasks',
  calendar: 'Calendar',
  tests: 'Mock Tests',
  analytics: 'Analytics',
  profile: 'Profile & Settings',
};

export const AppShell: React.FC<AppShellProps> = ({
  activeView,
  onSelectView,
  studentName,
  daysRemaining,
  darkMode,
  onToggleTheme,
  backlogCount,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          {!collapsed && (
            <button
              type="button"
              onClick={() => onSelectView('dashboard')}
              className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap truncate cursor-pointer"
            >
              NEET 2027
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
                {!collapsed && item.id === 'tasks' && backlogCount > 0 && (
                  <span className="font-mono text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                    {backlogCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {!collapsed && (
            <div className="px-2 py-1 text-xs text-slate-500 dark:text-slate-400">
              <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{studentName}</div>
              <div className="font-mono tabular-nums mt-0.5">{daysRemaining} days remaining</div>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            {!collapsed && <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact sticky top header (52px on mobile) */}
        <header className="sticky top-0 z-30 h-[52px] md:h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                {VIEW_TITLES[activeView]}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                {daysRemaining}d left
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectView('tests')}
                className={`md:hidden text-xs font-medium px-2.5 h-9 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'tests'
                    ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Tests
              </button>
              <button
                type="button"
                onClick={() => onSelectView('analytics')}
                className={`md:hidden text-xs font-medium px-2.5 h-9 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'analytics'
                    ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Stats
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle color theme"
                className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable view viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation (64px height -> combined with 52px header = 116px <= 15% of 812px phone) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] h-full gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none truncate max-w-[68px]">
                  {item.label === 'My Syllabus' ? 'Syllabus' : item.label === 'Daily Tasks' ? 'Tasks' : item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
