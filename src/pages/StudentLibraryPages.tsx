import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Search,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import {
  CATEGORY_LABELS,
  QUESTION_TYPE_LABELS,
  formatDuration,
  type ExamCategory,
  type QuestionType,
  type SubjectItem,
} from '../types';

export const HistoryPage: React.FC = () => {
  const [rows, setRows] = useState<
    Array<{
      attemptId: string;
      examTitle: string;
      grade: number;
      category: ExamCategory;
      marksObtained: number;
      totalMarks: number;
      correctCount: number;
      incorrectCount: number;
      unattemptedCount: number;
      accuracyPercent: number;
      totalTimeSeconds: number;
      gradedAt: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/history')
      .then((r) => r.json())
      .then((d) => setRows(d.history || []))
      .finally(() => setLoading(false));
  }, []);

  const chartData = [...rows]
    .reverse()
    .map((r, i) => ({
      name: `#${i + 1}`,
      accuracy: r.accuracyPercent,
      scorePct: r.totalMarks > 0 ? Number(((r.marksObtained / r.totalMarks) * 100).toFixed(1)) : 0,
    }));

  return (
    <AppShell
      mode="student"
      title="Results"
      subtitle="Your completed examinations, scores, and progress"
    >
      {loading ? (
        <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-[#102A43]">No attempts recorded yet</h2>
          <p className="text-sm text-slate-600">
            Completed mock tests and performance trends will appear here permanently.
          </p>
          <Link
            to="/exams"
            className="inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
          >
            Browse Mock Tests
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-[#102A43] mb-4">
              Progress Over Time
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#16A34A" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="scorePct" name="Score %" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs text-slate-500">
                    <th className="py-3 px-4 font-medium">Examination</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium text-right">Score</th>
                    <th className="py-3 px-3 font-medium text-right">C / I / U</th>
                    <th className="py-3 px-3 font-medium text-right">Accuracy</th>
                    <th className="py-3 px-3 font-medium text-right">Time</th>
                    <th className="py-3 px-4 font-medium text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.attemptId} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#102A43]">{r.examTitle}</p>
                        <p className="text-xs text-slate-500">
                          Grade {r.grade} · {CATEGORY_LABELS[r.category]}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {new Date(r.gradedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {r.marksObtained} / {r.totalMarks}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                        <span className="text-[#16A34A]">{r.correctCount}</span> /{' '}
                        <span className="text-[#DC2626]">{r.incorrectCount}</span> /{' '}
                        <span className="text-slate-500">{r.unattemptedCount}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                        {r.accuracyPercent}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600">
                        {formatDuration(r.totalTimeSeconds)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          to={`/results/${r.attemptId}`}
                          className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                        >
                          View Result
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export const PracticeBankPage: React.FC = () => {
  const { profile } = useAuth();
  const [grade, setGrade] = useState(profile?.grade ? String(profile.grade) : '');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [search, setSearch] = useState('');
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [questions, setQuestions] = useState<
    Array<{
      id: number;
      grade: number;
      category: ExamCategory;
      subjectName: string;
      topic: string | null;
      questionType: QuestionType;
      difficulty: string;
      prompt: string;
      options: Array<{ optionKey: string; optionText: string }>;
    }>
  >([]);
  const [answers, setAnswers] = useState<Record<number, { opts: string[]; num: string }>>({});
  const [checked, setChecked] = useState<
    Record<number, { isCorrect: boolean; explanation: string; correctOptionKeys?: string[]; correctNumericalAnswer?: number | null }>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/curriculum')
      .then((r) => r.json())
      .then((d) => setSubjects(d.subjects || []));
  }, []);

  useEffect(() => {
    const q = new URLSearchParams();
    if (grade) q.set('grade', grade);
    if (category) q.set('category', category);
    if (subjectId) q.set('subjectId', subjectId);
    if (difficulty) q.set('difficulty', difficulty);
    if (search.trim()) q.set('search', search.trim());
    setLoading(true);
    authFetch(`/api/practice/questions?${q.toString()}`)
      .then((r) => r.json())
      .then((d) => setQuestions(d.questions || []))
      .finally(() => setLoading(false));
  }, [grade, category, subjectId, difficulty, search]);

  const checkAnswer = async (id: number, type: QuestionType) => {
    const ans = answers[id] || { opts: [], num: '' };
    const res = await authFetch(`/api/daily-question/${id}/check`, {
      method: 'POST',
      body: JSON.stringify({
        selectedOptionKeys: ans.opts,
        numericalAnswer: type === 'numerical' ? ans.num : null,
      }),
    });
    const d = await res.json();
    if (res.ok) setChecked((prev) => ({ ...prev, [id]: d }));
  };

  const addBookmark = async (questionId: number) => {
    await authFetch('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    });
  };

  return (
    <AppShell
      mode="student"
      title="Practice"
      subtitle="Practise questions by grade, subject, and difficulty without a timer"
    >
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic or text..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
          </div>
          <select value={grade} onChange={(e) => setGrade(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="">All Grades</option>
            <option value="6">Grade 6</option>
            <option value="9">Grade 9</option>
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="">All Categories</option>
            <option value="jee_main">JEE Main-Style</option>
            <option value="jee_advanced">JEE Advanced-Style</option>
            <option value="olympiad">Olympiad</option>
          </select>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                G{s.grade} {s.name} ({CATEGORY_LABELS[s.category]})
              </option>
            ))}
          </select>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="">All Difficulty</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-44 bg-white rounded-xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No questions match your current filters.
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q) => {
              const ans = answers[q.id] || { opts: [], num: '' };
              const res = checked[q.id];
              return (
                <article key={q.id} className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Grade {q.grade} · {CATEGORY_LABELS[q.category]} · {q.subjectName}
                      {q.topic ? ` · ${q.topic}` : ''} · {QUESTION_TYPE_LABELS[q.questionType]} ·{' '}
                      <span className="capitalize">{q.difficulty}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => addBookmark(q.id)}
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Bookmark
                    </button>
                  </div>

                  <div className="text-sm sm:text-[15px] text-[#172B4D] leading-relaxed">
                    <MathText text={q.prompt} />
                  </div>

                  {q.questionType === 'numerical' ? (
                    <input
                      type="number"
                      step="any"
                      disabled={Boolean(res)}
                      value={ans.num}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: { ...ans, num: e.target.value },
                        }))
                      }
                      placeholder="Enter numerical answer"
                      className="w-full max-w-xs px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((o) => {
                        const selected = ans.opts.includes(o.optionKey);
                        return (
                          <button
                            key={o.optionKey}
                            type="button"
                            disabled={Boolean(res)}
                            onClick={() => {
                              const nextOpts =
                                q.questionType === 'multiple_choice'
                                  ? selected
                                    ? ans.opts.filter((k) => k !== o.optionKey)
                                    : [...ans.opts, o.optionKey]
                                  : [o.optionKey];
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...ans, opts: nextOpts },
                              }));
                            }}
                            className={`text-left p-3 rounded-lg border text-sm flex items-start gap-2 ${
                              selected
                                ? 'border-[#2563EB] bg-blue-50 text-[#102A43]'
                                : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <span className="font-mono font-bold text-xs mt-0.5">{o.optionKey}.</span>
                            <MathText text={o.optionText} />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {res ? (
                    <div
                      className={`p-4 rounded-lg border text-sm space-y-1.5 ${
                        res.isCorrect
                          ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                          : 'bg-red-50 border-red-200 text-[#DC2626]'
                      }`}
                    >
                      <p className="font-semibold flex items-center gap-1.5">
                        {res.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            Correct!
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            Incorrect. Answer:{' '}
                            {q.questionType === 'numerical'
                              ? res.correctNumericalAnswer
                              : res.correctOptionKeys?.join(', ')}
                          </>
                        )}
                      </p>
                      {res.explanation && (
                        <p className="text-[#172B4D] leading-relaxed">
                          <MathText text={res.explanation} />
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => checkAnswer(q.id, q.questionType)}
                      disabled={q.questionType === 'numerical' ? ans.num.trim() === '' : ans.opts.length === 0}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-40"
                    >
                      Verify Answer
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const BookmarksPage: React.FC = () => {
  const [items, setItems] = useState<
    Array<{
      id: number;
      questionId: number;
      grade: number;
      category: ExamCategory;
      subjectName: string;
      topic: string | null;
      difficulty: string;
      prompt: string;
      options: Array<{ optionKey: string; optionText: string }>;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    authFetch('/api/bookmarks')
      .then((r) => r.json())
      .then((d) => setItems(d.bookmarks || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (questionId: number) => {
    await authFetch(`/api/bookmarks/${questionId}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((i) => i.questionId !== questionId));
  };

  return (
    <AppShell
      mode="student"
      title="Bookmarked Questions"
      subtitle="Review saved questions before your next mock test"
    >
      {loading ? (
        <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <Bookmark className="w-7 h-7 text-slate-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#102A43]">No bookmarks yet</h2>
          <p className="text-sm text-slate-600">
            Bookmark tricky questions during an exam or inside the Practice Bank to revisit them here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Grade {item.grade} · {CATEGORY_LABELS[item.category]} · {item.subjectName}
                  {item.topic ? ` · ${item.topic}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => remove(item.questionId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
              <div className="text-sm sm:text-[15px] text-[#172B4D] leading-relaxed">
                <MathText text={item.prompt} />
              </div>
              {item.options.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  {item.options.map((o) => (
                    <li key={o.optionKey} className="p-2.5 bg-[#F4F7FB] rounded-lg">
                      <span className="font-mono font-bold mr-1.5">{o.optionKey}.</span>
                      <MathText text={o.optionText} />
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
};

export const ProfilePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [grade, setGrade] = useState<string>(profile?.grade ? String(profile.grade) : '');
  const [school, setSchool] = useState(profile?.school || '');
  const [targetExam, setTargetExam] = useState(profile?.targetExam || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<{
    enabled: boolean;
    entries: Array<{
      userId: number;
      fullName: string;
      grade: number | null;
      attemptsCount: number;
      avgScore: number;
      avgAccuracy: number;
    }>;
  } | null>(null);

  useEffect(() => {
    authFetch('/api/leaderboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLeaderboard(d));
  }, []);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          grade: grade === '6' ? 6 : grade === '9' ? 9 : null,
          school: school.trim(),
          targetExam: targetExam.trim(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not update profile.');
      }
      await refreshProfile();
      setNotice('Profile saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell mode="student" title="Student Profile" subtitle="Manage your personal details and grade preference">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={onSave} className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#102A43]">Account Details</h2>
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A]">
              {notice}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B4D]">Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B4D]">Email</label>
              <input
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B4D]">Grade</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Not selected</option>
                <option value="6">Grade 6</option>
                <option value="9">Grade 9</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B4D]">Target Exam</label>
              <input
                type="text"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                placeholder="e.g. JEE Main Foundation / Math Olympiad"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#172B4D]">School (optional)</label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="School name"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#102A43] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#2563EB]" />
            <span>Practice Leaderboard</span>
          </h2>
          {!leaderboard || !leaderboard.enabled ? (
            <p className="text-sm text-slate-500">Leaderboard is currently disabled by administrator.</p>
          ) : leaderboard.entries.length === 0 ? (
            <p className="text-sm text-slate-500">
              Rankings appear automatically once students complete mock examinations.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {leaderboard.entries.map((e, idx) => (
                <li key={e.userId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-500 w-6 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-[#102A43] truncate">{e.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {e.grade ? `Grade ${e.grade} · ` : ''}
                        {e.attemptsCount} tests
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#16A34A] tabular-nums shrink-0">
                    {e.avgAccuracy}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
};
