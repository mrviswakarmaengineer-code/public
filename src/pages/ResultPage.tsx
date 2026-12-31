import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AlertCircle, CheckCircle2, Clock, Lock, MinusCircle, XCircle } from 'lucide-react';
import { AdminAttemptMonitoringCard } from '../components/AdminAttemptMonitoringCard';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { CATEGORY_LABELS, formatDuration, type ExamCategory } from '../types';

interface ResultPayload {
  released: boolean;
  solutionsAllowed: boolean;
  exam: {
    id: number;
    title: string;
    grade: number;
    category: ExamCategory;
    durationMinutes?: number;
  };
  attempt: {
    id: string;
    mode?: string;
    status: string;
    submittedAt?: string;
  };
  result?: {
    totalMarks: number;
    marksObtained: number;
    correctCount: number;
    incorrectCount: number;
    unattemptedCount: number;
    accuracyPercent: number;
    totalTimeSeconds: number;
    subjectBreakdown: Array<{
      subjectId: number;
      subjectName: string;
      totalQuestions: number;
      correct: number;
      incorrect: number;
      unattempted: number;
      marksObtained: number;
      totalMarks: number;
      accuracy: number;
    }>;
    topicBreakdown: Array<{
      topic: string;
      subjectName: string;
      total: number;
      correct: number;
      incorrect: number;
      accuracy: number;
    }>;
  };
  questions?: Array<{
    order: number;
    questionId: number;
    subjectName: string;
    topic: string | null;
    questionType: string;
    difficulty: string;
    prompt: string;
    imageUrl?: string | null;
    options: Array<{ optionKey: string; optionText: string; imageUrl?: string | null }>;
    studentSelectedOptionKeys: string[];
    studentNumericalAnswer: string | null;
    timeSpentSeconds: number;
    outcome: 'correct' | 'incorrect' | 'unattempted' | null;
    marksAwarded: number | null;
    correctMarks: number;
    incorrectMarks: number;
    correctOptionKeys?: string[];
    correctNumericalAnswer?: number | null;
    explanation?: string;
  }>;
}

export const ResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { profile } = useAuth();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unattempted'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    setLoading(true);
    authFetch(`/api/results/${attemptId}`)
      .then(async (res) => {
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Unable to load results.');
        return d as ResultPayload;
      })
      .then((d) => {
        if (active) {
          setData(d);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Load failed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  const filteredQuestions = (data?.questions ?? []).filter((q) => {
    if (filter === 'all') return true;
    return q.outcome === filter;
  });

  return (
    <AppShell
      mode="student"
      title={data?.exam.title || 'Examination Result'}
      subtitle={
        data
          ? `Grade ${data.exam.grade} · ${CATEGORY_LABELS[data.exam.category]} · ${
              data.attempt.status === 'auto_submitted' ? 'Auto-submitted on timer expiry' : 'Submitted'
            }`
          : 'Performance breakdown and answer review'
      }
      actions={
        <Link
          to="/dashboard"
          className="px-4 py-2 text-sm font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
        >
          Dashboard
        </Link>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-32 bg-white rounded-xl border border-slate-200 animate-pulse" />
          <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-[#DC2626] space-y-2">
          <AlertCircle className="w-7 h-7 mx-auto" />
          <p className="font-medium">{error}</p>
        </div>
      ) : data && !data.released ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3 max-w-xl mx-auto">
          <Lock className="w-8 h-8 text-[#2563EB] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#102A43]">Results pending release</h2>
          <p className="text-sm text-slate-600">
            Your responses have been safely recorded. The administrator has not released scores and answer keys for this examination yet.
          </p>
        </div>
      ) : (
        data?.result && (
          <div className="space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="col-span-2 lg:col-span-2 bg-[#102A43] text-white rounded-xl p-5">
                <p className="text-xs text-slate-300">Marks Obtained</p>
                <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums">
                  {data.result.marksObtained}{' '}
                  <span className="text-base font-normal text-slate-300">
                    / {data.result.totalMarks}
                  </span>
                </p>
                <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Time spent: {formatDuration(data.result.totalTimeSeconds)}</span>
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Correct</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
                  {data.result.correctCount}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Incorrect</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#DC2626] tabular-nums">
                  {data.result.incorrectCount}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Unattempted</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-slate-600 tabular-nums">
                  {data.result.unattemptedCount}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">Accuracy</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                  {data.result.accuracyPercent}%
                </p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
                <h2 className="font-display text-base font-bold text-[#102A43] mb-4">
                  Subject-wise Marks
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.result.subjectBreakdown} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="subjectName" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                      <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                      <Bar dataKey="marksObtained" name="Marks Obtained" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={42} />
                      <Bar dataKey="totalMarks" name="Max Marks" fill="#CBD5E1" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
                <h2 className="font-display text-base font-bold text-[#102A43] mb-4">
                  Response Breakdown
                </h2>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Correct', value: data.result.correctCount },
                          { name: 'Incorrect', value: data.result.incorrectCount },
                          { name: 'Unattempted', value: data.result.unattemptedCount },
                        ]}
                        dataKey="value"
                        innerRadius={50}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        <Cell fill="#16A34A" />
                        <Cell fill="#DC2626" />
                        <Cell fill="#94A3B8" />
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-4 text-xs text-slate-600 mt-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" />
                    Correct
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" />
                    Incorrect
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#94A3B8]" />
                    Skipped
                  </span>
                </div>
              </div>
            </div>

            {/* Subject Breakdown Table */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-[#102A43] mb-4">
                Subject-wise Summary
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Subject</th>
                      <th className="py-2 px-3 font-medium text-right">Questions</th>
                      <th className="py-2 px-3 font-medium text-right">Correct</th>
                      <th className="py-2 px-3 font-medium text-right">Incorrect</th>
                      <th className="py-2 px-3 font-medium text-right">Marks</th>
                      <th className="py-2 pl-3 font-medium text-right">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.result.subjectBreakdown.map((s) => (
                      <tr key={s.subjectId}>
                        <td className="py-3 pr-4 font-medium text-[#102A43]">{s.subjectName}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">{s.totalQuestions}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">{s.correct}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#DC2626]">{s.incorrect}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {s.marksObtained} / {s.totalMarks}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums">{s.accuracy}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Admin-Only Activity Monitoring Report */}
            {profile?.role === 'admin' && attemptId && (
              <AdminAttemptMonitoringCard attemptId={attemptId} />
            )}

            {/* Answer Review Section */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#102A43]">
                  Question-wise Answer Review
                </h2>
                {data.solutionsAllowed && (
                  <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg self-start">
                    {(['all', 'correct', 'incorrect', 'unattempted'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setFilter(tab)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap ${
                          filter === tab
                            ? 'bg-[#102A43] text-white'
                            : 'text-slate-600 hover:text-[#102A43]'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!data.solutionsAllowed ? (
                <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600 flex items-center gap-3">
                  <Lock className="w-5 h-5 text-slate-400 shrink-0" />
                  <span>
                    Detailed solutions and answer keys are currently hidden by the examination administrator.
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredQuestions.map((q) => (
                    <article
                      key={q.questionId}
                      className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                          <span className="font-mono font-bold text-sm text-[#102A43]">Q{q.order}.</span>
                          <span>{q.subjectName}</span>
                          {q.topic && (
                            <>
                              <span>·</span>
                              <span>{q.topic}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="tabular-nums">Time: {formatDuration(q.timeSpentSeconds)}</span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                          {q.outcome === 'correct' && (
                            <span className="text-[#16A34A] inline-flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              Correct (+{q.marksAwarded})
                            </span>
                          )}
                          {q.outcome === 'incorrect' && (
                            <span className="text-[#DC2626] inline-flex items-center gap-1">
                              <XCircle className="w-4 h-4" />
                              Incorrect ({q.marksAwarded})
                            </span>
                          )}
                          {q.outcome === 'unattempted' && (
                            <span className="text-slate-500 inline-flex items-center gap-1">
                              <MinusCircle className="w-4 h-4" />
                              Unattempted (0)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-sm sm:text-[15px] text-[#172B4D] leading-relaxed">
                        <MathText text={q.prompt} />
                      </div>

                      {q.imageUrl && (
                        <figure className="rounded-lg border border-slate-200 bg-slate-50 p-3 inline-block max-w-full">
                          <img
                            src={q.imageUrl}
                            alt={`Diagram for question ${q.order}`}
                            className="max-h-64 max-w-full object-contain rounded"
                          />
                        </figure>
                      )}

                      {q.questionType === 'numerical' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                          <div className="p-3 rounded-lg bg-[#F4F7FB] border border-slate-200">
                            <p className="text-xs text-slate-500">Your Answer</p>
                            <p className="font-mono font-semibold text-[#102A43] mt-0.5">
                              {q.studentNumericalAnswer || '—'}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                            <p className="text-xs text-[#16A34A]">Correct Answer</p>
                            <p className="font-mono font-semibold text-[#16A34A] mt-0.5">
                              {q.correctNumericalAnswer ?? '—'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {q.options.map((opt) => {
                            const isStudentPick = q.studentSelectedOptionKeys.includes(opt.optionKey);
                            const isRight = (q.correctOptionKeys ?? []).includes(opt.optionKey);
                            let cls = 'border-slate-200 bg-white';
                            if (isRight) cls = 'border-[#16A34A] bg-emerald-50';
                            else if (isStudentPick && !isRight) cls = 'border-[#DC2626] bg-red-50';
                            return (
                              <div
                                key={opt.optionKey}
                                className={`p-3 rounded-lg border text-sm flex items-start justify-between gap-3 ${cls}`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <span className="font-mono font-bold text-xs mt-0.5">{opt.optionKey}.</span>
                                  <div className="space-y-1.5">
                                    <MathText text={opt.optionText} />
                                    {opt.imageUrl && (
                                      <img
                                        src={opt.imageUrl}
                                        alt={`Option ${opt.optionKey}`}
                                        className="max-h-24 object-contain rounded border border-slate-200 bg-white p-1"
                                      />
                                    )}
                                  </div>
                                </div>
                                <span className="text-[11px] font-medium shrink-0">
                                  {isRight && isStudentPick
                                    ? 'Your Answer · Correct'
                                    : isRight
                                      ? 'Correct Answer'
                                      : isStudentPick
                                        ? 'Your Answer'
                                        : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.explanation && (
                        <div className="p-4 rounded-lg bg-[#F4F7FB] border border-slate-200 text-sm text-[#172B4D] leading-relaxed">
                          <p className="text-xs font-semibold text-[#102A43] mb-1">Explanation</p>
                          <MathText text={q.explanation} />
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )
      )}
    </AppShell>
  );
};
