import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { PathwayCards } from '../components/PathwayCards';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { CATEGORY_LABELS, type ExamCategory } from '../types';

interface DashboardData {
  stats: {
    totalTests: number;
    highestScore: number;
    avgScore: number;
    accuracy: number;
    bookmarksCount: number;
  };
  activeAttempts: Array<{
    id: string;
    examId: number;
    examTitle: string;
    mode: string;
    endsAt: string;
  }>;
  recentTests: Array<{
    attemptId: string;
    examId: number;
    examTitle: string;
    category: ExamCategory;
    grade: number;
    marksObtained: number;
    totalMarks: number;
    accuracyPercent: number;
    gradedAt: string;
  }>;
  subjectPerformance: Array<{
    subject: string;
    marksObtained: number;
    totalMarks: number;
    accuracy: number;
    percentage: number;
  }>;
  weakTopics: Array<{
    topic: string;
    subject: string;
    correct: number;
    incorrect: number;
    accuracy: number;
  }>;
  availableExams: Array<{
    id: number;
    title: string;
    grade: number;
    category: ExamCategory;
    examType: string;
    durationMinutes: number;
    totalMarks: number;
    totalQuestions: number;
    isDailyChallenge: boolean;
  }>;
  notifications: Array<{
    id: number;
    title: string;
    message: string;
    isRead: boolean;
    link: string | null;
    createdAt: string;
  }>;
  warnings?: string[];
}

interface DailyQuestion {
  id: number;
  grade: number;
  category: ExamCategory;
  subjectName: string;
  topic: string | null;
  questionType: string;
  difficulty: string;
  prompt: string;
  options: Array<{ optionKey: string; optionText: string }>;
}

export const DashboardPage: React.FC = () => {
  const { firebaseUser, profile, error: authError, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [daily, setDaily] = useState<DailyQuestion | null>(null);
  const [dailyPick, setDailyPick] = useState<string[]>([]);
  const [dailyNum, setDailyNum] = useState('');
  const [dailyResult, setDailyResult] = useState<{
    isCorrect: boolean;
    explanation: string;
    correctOptionKeys?: string[];
    correctNumericalAnswer?: number | null;
  } | null>(null);
  const [checkingDaily, setCheckingDaily] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const loadDashboard = authFetch('/api/dashboard').then(async (r) => {
      const payload = await r.json().catch(() => null);
      if (!r.ok) {
        const serverMsg =
          payload && typeof payload.error === 'string' && payload.error.trim().length > 0
            ? payload.error
            : null;
        if (r.status === 401) {
          throw new Error(serverMsg || 'Your session expired. Please sign in again.');
        }
        if (r.status >= 502 && r.status <= 504) {
          throw new Error('The server is temporarily unavailable. Please try again shortly.');
        }
        throw new Error(serverMsg || `Unable to load dashboard (HTTP ${r.status}).`);
      }
      if (!payload) {
        throw new Error('Received an unexpected empty response from the server.');
      }
      return payload as DashboardData;
    });

    // Optional daily question request must never cause the dashboard to fail
    const loadDaily = fetch(
      `/api/daily-question${profile?.grade ? `?grade=${profile.grade}` : ''}`
    )
      .then((r) => (r.ok ? r.json() : { question: null }))
      .catch(() => ({ question: null }));

    Promise.all([loadDashboard, loadDaily])
      .then(([dash, qod]) => {
        if (active) {
          setData(dash);
          setDaily(qod?.question ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to connect to the server. Please check your connection and try again.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, profile?.grade, reloadKey]);

  const handleRetry = async () => {
    if (!profile && firebaseUser) {
      await refreshProfile();
    }
    setReloadKey((k) => k + 1);
  };

  const checkDaily = async () => {
    if (!daily) return;
    setCheckingDaily(true);
    try {
      const res = await authFetch(`/api/daily-question/${daily.id}/check`, {
        method: 'POST',
        body: JSON.stringify({
          selectedOptionKeys: dailyPick,
          numericalAnswer: daily.questionType === 'numerical' ? dailyNum : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Check failed.');
      setDailyResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify answer.');
    } finally {
      setCheckingDaily(false);
    }
  };

  const toggleDailyOption = (key: string) => {
    if (!daily || dailyResult) return;
    if (daily.questionType === 'multiple_choice') {
      setDailyPick((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else {
      setDailyPick([key]);
    }
  };

  return (
    <AppShell
      mode="student"
      title={`Hello, ${profile?.fullName?.split(' ')[0] || firebaseUser?.displayName?.split(' ')[0] || 'Student'}`}
      subtitle={
        profile?.grade
          ? `Selected Grade: ${Number(profile.grade) === 11 || Number(profile.grade) === 12 ? `Class ${profile.grade}` : `Grade ${profile.grade}`}`
          : 'No grade selected yet'
      }
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/exams/configure"
            className="hidden sm:inline-flex items-center px-3 py-2 text-xs font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Create Custom Exam
          </Link>
          <Link
            to={
              profile?.grade
                ? `/exams?level=${Number(profile.grade) === 11 || Number(profile.grade) === 12 ? 'intermediate' : 'school'}&grade=${profile.grade}`
                : '/exams/select-grade?level=school'
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
          >
            <PlayCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Start Examination</span>
            <span className="sm:hidden">Start Exam</span>
          </Link>
        </div>
      }
    >
      {(error || (!profile && authError)) && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error || authError}</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center justify-center px-3.5 py-1.5 text-xs font-semibold text-[#DC2626] bg-white border border-red-200 hover:bg-red-100 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Try Again
          </button>
        </div>
      )}

      {data?.warnings && data.warnings.length > 0 && (
        <div className="mb-6 flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{data.warnings.join(' ')}</span>
        </div>
      )}

      {!profile?.grade && !error && (profile || !authError) && (
        <div className="mb-6 bg-[#102A43] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Choose your grade track
            </h2>
            <p className="text-sm text-slate-300 mt-0.5">
              Select Grade 6 or Grade 9 so we show age-appropriate mocks and daily questions.
            </p>
          </div>
          <Link
            to="/exams/select-grade"
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#102A43] bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
          >
            Select Grade
          </Link>
        </div>
      )}

      <PathwayCards />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        data && (
          <div className="space-y-6">
            {/* Active In-Progress Attempts Banner */}
            {data.activeAttempts.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#102A43]">
                      Examination in progress: {data.activeAttempts[0].examTitle}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Your responses are autosaved and the server timer is active.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/exam/${data.activeAttempts[0].id}`)}
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0"
                >
                  Resume Exam
                </button>
              </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Tests Attempted</p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">
                  {data.stats.totalTests}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Highest Score</p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">
                  {data.stats.highestScore}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Average Score</p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">
                  {data.stats.avgScore}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Overall Accuracy</p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#16A34A] tabular-nums">
                  {data.stats.accuracy}%
                </p>
              </div>
            </div>

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left 8 cols */}
              <div className="xl:col-span-8 space-y-6">
                {/* Available Examinations */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h2 className="font-display text-lg font-bold text-[#102A43]">
                      Available Mock Tests
                    </h2>
                    <Link
                      to="/exams"
                      className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      View all
                    </Link>
                  </div>

                  {data.availableExams.length === 0 ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      No examinations published for this grade yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data.availableExams.map((ex) => (
                        <div
                          key={ex.id}
                          className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#102A43] truncate">
                              {ex.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Grade {ex.grade} · {CATEGORY_LABELS[ex.category]} ·{' '}
                              <span className="tabular-nums">{ex.totalQuestions} Qs</span> ·{' '}
                              <span className="tabular-nums">{ex.durationMinutes} min</span> ·{' '}
                              <span className="tabular-nums">{ex.totalMarks} marks</span>
                            </p>
                          </div>
                          <Link
                            to={`/exams/instructions?examId=${ex.id}`}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                          >
                            <span>Start</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Subject Performance Chart */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
                  <div className="mb-4">
                    <h2 className="font-display text-lg font-bold text-[#102A43]">
                      Subject-wise Performance
                    </h2>
                    <p className="text-xs text-slate-500">
                      Calculated from your submitted examinations
                    </p>
                  </div>

                  {data.subjectPerformance.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-sm text-slate-600">
                        Complete your first examination to unlock subject-wise analytics.
                      </p>
                      <Link
                        to="/exams"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
                      >
                        <span>Browse available tests</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.subjectPerformance} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} unit="%" />
                          <Tooltip
                            formatter={(val: unknown) => [`${val}%`, 'Accuracy']}
                            contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                          />
                          <Bar dataKey="accuracy" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={48} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                {/* Recent Tests */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h2 className="font-display text-lg font-bold text-[#102A43]">
                      Recent Examinations
                    </h2>
                    <Link to="/history" className="text-xs font-semibold text-[#2563EB] hover:underline">
                      Full history
                    </Link>
                  </div>
                  {data.recentTests.length === 0 ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      No completed examinations yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                            <th className="py-2 pr-4 font-medium">Examination</th>
                            <th className="py-2 px-3 font-medium text-right">Score</th>
                            <th className="py-2 px-3 font-medium text-right">Accuracy</th>
                            <th className="py-2 pl-3 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentTests.map((t) => (
                            <tr key={t.attemptId} className="hover:bg-slate-50">
                              <td className="py-3 pr-4">
                                <p className="font-medium text-[#102A43]">{t.examTitle}</p>
                                <p className="text-xs text-slate-500">
                                  {new Date(t.gradedAt).toLocaleDateString()} · {CATEGORY_LABELS[t.category]}
                                </p>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#102A43]">
                                {t.marksObtained} / {t.totalMarks}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                                {t.accuracyPercent}%
                              </td>
                              <td className="py-3 pl-3 text-right">
                                <Link
                                  to={`/results/${t.attemptId}`}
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
                  )}
                </section>
              </div>

              {/* Right 4 cols */}
              <div className="xl:col-span-4 space-y-6">
                {/* Question of the Day */}
                {daily && (
                  <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-[#2563EB]">
                        Question of the Day · Grade {daily.grade}
                      </p>
                      <h2 className="font-display text-base font-bold text-[#102A43] mt-0.5">
                        {daily.subjectName}
                        {daily.topic ? ` · ${daily.topic}` : ''}
                      </h2>
                    </div>

                    <div className="text-sm text-[#172B4D] leading-relaxed">
                      <MathText text={daily.prompt} />
                    </div>

                    {daily.questionType === 'numerical' ? (
                      <input
                        type="number"
                        step="any"
                        value={dailyNum}
                        disabled={Boolean(dailyResult)}
                        onChange={(e) => setDailyNum(e.target.value)}
                        placeholder="Enter numerical answer"
                        className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                      />
                    ) : (
                      <div className="space-y-2">
                        {daily.options.map((o) => {
                          const selected = dailyPick.includes(o.optionKey);
                          return (
                            <button
                              key={o.optionKey}
                              type="button"
                              onClick={() => toggleDailyOption(o.optionKey)}
                              disabled={Boolean(dailyResult)}
                              className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors flex items-start gap-2.5 ${
                                selected
                                  ? 'border-[#2563EB] bg-blue-50 text-[#102A43]'
                                  : 'border-slate-200 hover:bg-slate-50 text-[#172B4D]'
                              }`}
                            >
                              <span className="font-mono font-semibold text-xs mt-0.5 shrink-0">
                                {o.optionKey}.
                              </span>
                              <MathText text={o.optionText} />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {dailyResult ? (
                      <div
                        className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                          dailyResult.isCorrect
                            ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                            : 'bg-red-50 border-red-200 text-[#DC2626]'
                        }`}
                      >
                        <p className="font-semibold flex items-center gap-1.5">
                          {dailyResult.isCorrect ? (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              Correct answer!
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4" />
                              Not quite. Correct:{' '}
                              {daily.questionType === 'numerical'
                                ? dailyResult.correctNumericalAnswer
                                : dailyResult.correctOptionKeys?.join(', ')}
                            </>
                          )}
                        </p>
                        {dailyResult.explanation && (
                          <p className="text-[#172B4D] leading-relaxed">
                            <MathText text={dailyResult.explanation} />
                          </p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={checkDaily}
                        disabled={
                          checkingDaily ||
                          (daily.questionType === 'numerical'
                            ? dailyNum.trim() === ''
                            : dailyPick.length === 0)
                        }
                        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors disabled:opacity-50"
                      >
                        {checkingDaily ? 'Checking...' : 'Check Answer'}
                      </button>
                    )}
                  </section>
                )}

                {/* Weak Topics */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-3">
                  <h2 className="font-display text-base font-bold text-[#102A43]">
                    Recommended Revision Topics
                  </h2>
                  {data.weakTopics.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Weak topics appear here automatically after you submit examinations.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {data.weakTopics.map((wt) => (
                        <li key={`${wt.subject}-${wt.topic}`} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#102A43] truncate">{wt.topic}</p>
                            <p className="text-xs text-slate-500">{wt.subject}</p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#DC2626] tabular-nums shrink-0">
                            {wt.accuracy}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Notifications */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-3">
                  <h2 className="font-display text-base font-bold text-[#102A43] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#2563EB]" />
                    <span>Notifications</span>
                  </h2>
                  {data.notifications.length === 0 ? (
                    <p className="text-xs text-slate-500">No announcements at this time.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {data.notifications.map((n) => (
                        <li key={n.id} className="py-2.5">
                          <p className="text-sm font-medium text-[#102A43]">{n.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </div>
        )
      )}
    </AppShell>
  );
};
