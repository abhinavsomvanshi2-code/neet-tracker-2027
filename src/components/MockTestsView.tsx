import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MockTest, MockTestType } from '../types/neet';
import {
  buildWeakChaptersFromTests,
  calculateMockTestStats,
  formatShortDate,
  getTodayISO,
} from '../utils/neetCalculations';

interface MockTestsViewProps {
  mockTests: MockTest[];
  targetScore: number;
  onAddMockTest: (test: Omit<MockTest, 'id' | 'userId'>) => Promise<void>;
  onDeleteMockTest: (testId: string) => Promise<void>;
}

export const MockTestsView: React.FC<MockTestsViewProps> = ({
  mockTests,
  targetScore,
  onAddMockTest,
  onDeleteMockTest,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [testType, setTestType] = useState<MockTestType>('full');

  const [phyC, setPhyC] = useState(0);
  const [phyI, setPhyI] = useState(0);
  const [phyU, setPhyU] = useState(0);
  const [chemC, setChemC] = useState(0);
  const [chemI, setChemI] = useState(0);
  const [chemU, setChemU] = useState(0);
  const [bioC, setBioC] = useState(0);
  const [bioI, setBioI] = useState(0);
  const [bioU, setBioU] = useState(0);
  const [weakInput, setWeakInput] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const livePreview = useMemo(
    () =>
      calculateMockTestStats({
        physicsCorrect: phyC,
        physicsIncorrect: phyI,
        physicsUnattempted: phyU,
        chemistryCorrect: chemC,
        chemistryIncorrect: chemI,
        chemistryUnattempted: chemU,
        biologyCorrect: bioC,
        biologyIncorrect: bioI,
        biologyUnattempted: bioU,
      }),
    [phyC, phyI, phyU, chemC, chemI, chemU, bioC, bioI, bioU]
  );

  const sortedTests = useMemo(
    () => [...mockTests].sort((a, b) => a.date.localeCompare(b.date)),
    [mockTests]
  );

  const weakChapters = useMemo(() => buildWeakChaptersFromTests(mockTests), [mockTests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onAddMockTest({
        name: name.trim(),
        date,
        testType,
        physicsCorrect: phyC,
        physicsIncorrect: phyI,
        physicsUnattempted: phyU,
        chemistryCorrect: chemC,
        chemistryIncorrect: chemI,
        chemistryUnattempted: chemU,
        biologyCorrect: bioC,
        biologyIncorrect: bioI,
        biologyUnattempted: bioU,
        ...livePreview,
        weakChapters: weakInput
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean)
          .slice(0, 20),
        notes: notes.trim(),
      });
      setName('');
      setPhyC(0);
      setPhyI(0);
      setPhyU(0);
      setChemC(0);
      setChemI(0);
      setChemU(0);
      setBioC(0);
      setBioI(0);
      setBioU(0);
      setWeakInput('');
      setNotes('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            Mock Tests & Performance
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Automatic NEET marking scheme (+4 correct, -1 incorrect, 0 unattempted). Target: {targetScore}/720.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium min-h-[42px] whitespace-nowrap cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          Record Test
        </button>
      </section>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Enter mock test results
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Test name (e.g. Major Test 01)"
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
            />
            <select
              value={testType}
              onChange={(e) => setTestType(e.target.value as MockTestType)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="full">Full Syllabus</option>
              <option value="part">Part Syllabus</option>
              <option value="chapter">Chapter Test</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Physics', c: phyC, setC: setPhyC, i: phyI, setI: setPhyI, u: phyU, setU: setPhyU, marks: livePreview.physicsMarks },
              { label: 'Chemistry', c: chemC, setC: setChemC, i: chemI, setI: setChemI, u: chemU, setU: setChemU, marks: livePreview.chemistryMarks },
              { label: 'Biology', c: bioC, setC: setBioC, i: bioI, setI: setBioI, u: bioU, setU: setBioU, marks: livePreview.biologyMarks },
            ].map((s) => (
              <div key={s.label} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{s.label}</span>
                  <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {s.marks} marks
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Correct</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={s.c}
                      onChange={(e) => s.setC(Math.max(0, Number(e.target.value)))}
                      className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Wrong</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={s.i}
                      onChange={(e) => s.setI(Math.max(0, Number(e.target.value)))}
                      className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Skipped</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={s.u}
                      onChange={(e) => s.setU(Math.max(0, Number(e.target.value)))}
                      className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={weakInput}
              onChange={(e) => setWeakInput(e.target.value)}
              placeholder="Weak chapters (comma-separated)"
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Analysis notes (optional)"
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-sm tabular-nums">
              Calculated Total:{' '}
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {livePreview.totalMarks}
              </span>{' '}
              · Accuracy:{' '}
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                {livePreview.accuracy}%
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Test'}
              </button>
            </div>
          </div>
        </form>
      )}

      {sortedTests.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No mock tests recorded yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add your real mock test scores above to unlock score trend graphs, subject comparisons, and weak-chapter revision alerts.
          </p>
        </div>
      ) : (
        <>
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Score Progression
            </h2>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sortedTests}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="totalMarks" name="Total" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="physicsMarks" name="Physics" stroke="#2563eb" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="chemistryMarks" name="Chemistry" stroke="#d97706" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="biologyMarks" name="Biology" stroke="#059669" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {weakChapters.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Suggested Revision Chapters
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {weakChapters.join(' · ')}
              </p>
            </section>
          )}

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Test</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Phy</th>
                  <th className="py-3 px-4 font-medium text-right">Chem</th>
                  <th className="py-3 px-4 font-medium text-right">Bio</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-4 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...sortedTests].reverse().map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {t.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(t.date)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{t.physicsMarks}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{t.chemistryMarks}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{t.biologyMarks}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{t.totalMarks}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{t.accuracy}%</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteMockTest(t.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete test"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
};
