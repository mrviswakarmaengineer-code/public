import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MonitoringNotice } from '../components/MonitoringNotice';
import { PublicLayout } from '../components/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import {
  CATEGORY_LABELS,
  EXAM_TYPE_LABELS,
  type ExamCategory,
  type ExamSectionInfo,
  type ExamSummary,
  type ExamType,
  type MonitoringPolicy,
} from '../types';

export const SelectGradePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const chooseGrade = async (grade: 6 | 9) => {
    setBusy(true);
    try {
      await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ grade }),
      });
      await refreshProfile();
      navigate(`/exams/select-category?grade=${grade}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell mode="student" title="Select Your Grade" subtitle="Choose your academic track for tailored examinations">
      <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => chooseGrade(6)}
          className={`text-left bg-white rounded-xl border p-7 transition-colors space-y-3 hover:border-[#2563EB] ${
            profile?.grade === 6 ? 'border-[#2563EB] ring-1 ring-[#2563EB]' : 'border-slate-200'
          }`}
        >
          <p className="text-xs font-medium text-[#2563EB]">Foundation Track</p>
          <h2 className="font-display text-2xl font-bold text-[#102A43]">Grade 6</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Age-appropriate JEE Main-style Foundation, JEE Advanced-style Foundation, Mathematics, Science, and Logical Reasoning Olympiads.
          </p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] pt-2">
            <span>Continue as Grade 6</span>
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => chooseGrade(9)}
          className={`text-left bg-white rounded-xl border p-7 transition-colors space-y-3 hover:border-[#2563EB] ${
            profile?.grade === 9 ? 'border-[#2563EB] ring-1 ring-[#2563EB]' : 'border-slate-200'
          }`}
        >
          <p className="text-xs font-medium text-[#2563EB]">Senior Foundation Track</p>
          <h2 className="font-display text-2xl font-bold text-[#102A43]">Grade 9</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Analytical JEE Main-style, JEE Advanced-style, Mathematics, Science, and Logical Reasoning Olympiad mock tests with realistic marking schemes.
          </p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] pt-2">
            <span>Continue as Grade 9</span>
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      </div>
    </AppShell>
  );
};

export const SelectCategoryPage: React.FC = () => {
  const [params] = useSearchParams();
  const { profile } = useAuth();
  const grade = Number(params.get('grade')) === 6 ? 6 : Number(params.get('grade')) === 9 ? 9 : profile?.grade || 9;

  const cards: Array<{ key: ExamCategory; title: string; subjects: string; description: string }> = [
    {
      key: 'jee_main',
      title: 'JEE Main-Style Foundation',
      subjects: 'Physics · Chemistry · Mathematics',
      description: 'Single-correct MCQs and numerical-answer questions following timed section patterns.',
    },
    {
      key: 'jee_advanced',
      title: 'JEE Advanced-Style Foundation',
      subjects: 'Physics · Chemistry · Mathematics',
      description: 'Multiple-correct MCQs and rigorous multi-concept problems with negative marking.',
    },
    {
      key: 'olympiad',
      title: 'Olympiad Practice',
      subjects: 'Mathematics · Science · Logical Reasoning',
      description: 'Creative non-routine puzzles, conceptual science, and deductive reasoning challenges.',
    },
  ];

  const inner = (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-slate-600">
          Showing examination categories for <strong className="text-[#102A43]">Grade {grade}</strong>.
        </p>
        <Link to="/exams/select-grade" className="text-sm font-semibold text-[#2563EB] hover:underline">
          Change Grade
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((c) => (
          <div
            key={c.key}
            className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-2.5">
              <p className="text-xs text-slate-500">{c.subjects}</p>
              <h2 className="font-display text-xl font-bold text-[#102A43]">{c.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{c.description}</p>
            </div>
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <Link
                to={`/exams?grade=${grade}&category=${c.key}&examType=full_mock`}
                className="block w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
              >
                Full Mock Tests
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={`/exams?grade=${grade}&category=${c.key}&examType=chapter_wise`}
                  className="text-center py-2 px-2 text-xs font-medium text-[#172B4D] bg-[#F4F7FB] hover:bg-slate-200/70 rounded-lg"
                >
                  Chapter-wise
                </Link>
                <Link
                  to={`/exams?grade=${grade}&category=${c.key}&examType=topic_wise`}
                  className="text-center py-2 px-2 text-xs font-medium text-[#172B4D] bg-[#F4F7FB] hover:bg-slate-200/70 rounded-lg"
                >
                  Topic-wise
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (profile) {
    return (
      <AppShell mode="student" title={`Grade ${grade} Categories`} subtitle="Choose an examination style and practice format">
        {inner}
      </AppShell>
    );
  }
  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="font-display text-3xl font-bold text-[#102A43] mb-6">
          Grade {grade} Examination Categories
        </h1>
        {inner}
      </div>
    </PublicLayout>
  );
};

export const ExamsCatalogPage: React.FC = () => {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const [grade, setGrade] = useState<string>(params.get('grade') || '');
  const [category, setCategory] = useState<string>(params.get('category') || '');
  const [examType, setExamType] = useState<string>(params.get('examType') || '');
  const [search, setSearch] = useState('');
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams();
    if (grade) q.set('grade', grade);
    if (category) q.set('category', category);
    if (examType) q.set('examType', examType);
    if (search.trim()) q.set('search', search.trim());
    setParams(q, { replace: true });

    let active = true;
    setLoading(true);
    fetch(`/api/exams?${q.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load examinations.');
        return res.json();
      })
      .then((d) => {
        if (active) {
          setExams(d.exams || []);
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
  }, [grade, category, examType, search, setParams]);

  const content = (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search examinations..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
          />
        </div>
        <select
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
          aria-label="Filter by grade"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
        >
          <option value="">All Grades</option>
          <option value="6">Grade 6</option>
          <option value="9">Grade 9</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
        >
          <option value="">All Categories</option>
          <option value="jee_main">JEE Main-Style</option>
          <option value="jee_advanced">JEE Advanced-Style</option>
          <option value="olympiad">Olympiad</option>
        </select>
        <select
          value={examType}
          onChange={(e) => setExamType(e.target.value)}
          aria-label="Filter by format"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
        >
          <option value="">All Formats</option>
          <option value="full_mock">Full Mock Test</option>
          <option value="chapter_wise">Chapter-wise Practice</option>
          <option value="topic_wise">Topic-wise Practice</option>
          <option value="previous_paper">Previous Question Paper</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-52 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#102A43]">No examinations match these filters</p>
          <p className="text-sm text-slate-500">Try clearing filters or selecting another grade track.</p>
          <button
            type="button"
            onClick={() => {
              setGrade('');
              setCategory('');
              setExamType('');
              setSearch('');
            }}
            className="mt-2 px-4 py-2 text-sm font-semibold text-[#2563EB] hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {exams.map((ex) => (
            <div
              key={ex.id}
              className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <p className="text-xs text-slate-500">
                  Grade {ex.grade} · {CATEGORY_LABELS[ex.category]} · {EXAM_TYPE_LABELS[ex.examType as ExamType]}
                </p>
                <h2 className="font-display text-lg font-bold text-[#102A43] leading-snug">
                  {ex.title}
                </h2>
                {ex.description && (
                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{ex.description}</p>
                )}
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums">
                      {ex.totalQuestions}
                    </p>
                    <p className="text-[11px] text-slate-500">Questions</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums">
                      {ex.durationMinutes}m
                    </p>
                    <p className="text-[11px] text-slate-500">Duration</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums">
                      {ex.totalMarks}
                    </p>
                    <p className="text-[11px] text-slate-500">Marks</p>
                  </div>
                </div>
                <Link
                  to={`/exams/instructions?examId=${ex.id}`}
                  className="block w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
                >
                  View Instructions &amp; Start
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (profile) {
    return (
      <AppShell
        mode="student"
        title="Available Examinations"
        subtitle="Browse full mocks, chapter drills, and previous paper practice"
        actions={
          <Link
            to="/exams/configure"
            className="inline-flex items-center px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
          >
            Create Custom Exam
          </Link>
        }
      >
        {content}
      </AppShell>
    );
  }
  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-[#102A43]">Examination Catalog</h1>
          <p className="mt-2 text-slate-600">Preview published mock tests and sign in to begin your timed CBT session.</p>
        </div>
        {content}
      </div>
    </PublicLayout>
  );
};

export const ExamInstructionsPage: React.FC = () => {
  const [params] = useSearchParams();
  const examId = Number(params.get('examId'));
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();

  const [exam, setExam] = useState<ExamSummary | null>(null);
  const [sections, setSections] = useState<ExamSectionInfo[]>([]);
  const [monitoringPolicy, setMonitoringPolicy] = useState<MonitoringPolicy | null>(null);
  const [mode, setMode] = useState<'timed' | 'practice'>('timed');
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isInteger(examId) || examId <= 0) {
      setError('Invalid examination link.');
      setLoading(false);
      return;
    }
    let active = true;
    Promise.all([
      fetch(`/api/exams/${examId}`).then(async (res) => {
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Examination unavailable.');
        return d;
      }),
      fetch('/api/monitoring/policy').then((r) => (r.ok ? r.json() : { policy: null })),
    ])
      .then(([d, mp]) => {
        if (active) {
          setExam(d.exam);
          setSections(d.sections || []);
          setMonitoringPolicy(mp.policy ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load instructions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [examId]);

  const startExam = async () => {
    if (!firebaseUser) {
      navigate('/login', { state: { from: `/exams/instructions?examId=${examId}` } });
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const res = await authFetch('/api/attempts/start', {
        method: 'POST',
        body: JSON.stringify({ examId, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.autoSubmitted && data.attemptId) {
          navigate(`/results/${data.attemptId}`);
          return;
        }
        throw new Error(data.error || 'Could not start examination.');
      }
      navigate(`/exam/${data.attemptId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <AppShell
      mode="student"
      title={exam?.title || 'Examination Instructions'}
      subtitle="Read all rules carefully before starting your session"
    >
      {loading ? (
        <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : error && !exam ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-[#DC2626]">
          {error}
        </div>
      ) : (
        exam && (
          <div className="max-w-4xl mx-auto space-y-6">
            {error && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Overview Grid */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-2 sm:grid-cols-4 gap-5">
              <div>
                <p className="text-xs text-slate-500">Total Questions</p>
                <p className="font-mono text-xl font-semibold text-[#102A43] tabular-nums mt-1">
                  {exam.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Marks</p>
                <p className="font-mono text-xl font-semibold text-[#102A43] tabular-nums mt-1">
                  {exam.totalMarks}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Duration</p>
                <p className="font-mono text-xl font-semibold text-[#102A43] tabular-nums mt-1">
                  {exam.durationMinutes} min
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Marking Pattern</p>
                <p className="font-mono text-xl font-semibold text-[#102A43] tabular-nums mt-1">
                  +{exam.defaultCorrectMarks} / {exam.defaultIncorrectMarks}
                </p>
              </div>
            </div>

            {/* Sections */}
            {sections.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <h2 className="font-display text-base font-bold text-[#102A43] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#2563EB]" />
                  <span>Section Details</span>
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-2 pr-4 font-medium">Section</th>
                        <th className="py-2 px-3 font-medium text-right">Questions</th>
                        <th className="py-2 pl-3 font-medium text-right">Section Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sections.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-4 font-medium text-[#102A43]">{s.name}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{s.questionCount}</td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums">{s.sectionMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Instructions & Palette Legend */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-[#102A43]">
                  General Instructions
                </h2>
                <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1.5 leading-relaxed">
                  {exam.instructions && <li>{exam.instructions}</li>}
                  <li>
                    Correct answers earn <strong>+{exam.defaultCorrectMarks}</strong> marks, incorrect answers carry{' '}
                    <strong>{exam.defaultIncorrectMarks}</strong> marks (unless a question specifies otherwise), and unattempted questions earn <strong>{exam.defaultUnattemptedMarks}</strong> marks.
                  </li>
                  <li>
                    In Timed Mock mode, the countdown timer is synchronized with the server. Refreshing the browser will not reset your remaining time.
                  </li>
                  <li>
                    The examination is submitted automatically when the timer reaches 00:00.
                  </li>
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-semibold text-[#102A43] mb-3">Question Palette Legend</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded bg-slate-200 text-slate-700 font-mono font-semibold inline-flex items-center justify-center shrink-0">1</span>
                    <span>Not visited</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded bg-[#DC2626] text-white font-mono font-semibold inline-flex items-center justify-center shrink-0">2</span>
                    <span>Not answered</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded bg-[#16A34A] text-white font-mono font-semibold inline-flex items-center justify-center shrink-0">3</span>
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded bg-[#9333EA] text-white font-mono font-semibold inline-flex items-center justify-center shrink-0">4</span>
                    <span>Marked for review</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="relative w-7 h-7 rounded bg-[#16A34A] text-white font-mono font-semibold inline-flex items-center justify-center shrink-0">
                      5
                      <span className="w-2.5 h-2.5 rounded-full bg-[#9333EA] border border-white absolute -top-0.5 -right-0.5" />
                    </span>
                    <span>Answered &amp; marked for review</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mode Selection & Declaration */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div className="space-y-2">
                <p className="text-sm font-semibold text-[#102A43]">Select Attempt Mode</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMode('timed')}
                    className={`p-4 rounded-lg border text-left transition-colors ${
                      mode === 'timed'
                        ? 'border-[#2563EB] bg-blue-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#102A43] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#2563EB]" />
                      Timed Mock Test
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Strict {exam.durationMinutes}-minute server countdown with auto-submit.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('practice')}
                    className={`p-4 rounded-lg border text-left transition-colors ${
                      mode === 'practice'
                        ? 'border-[#2563EB] bg-blue-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#102A43] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      Untimed Practice Mode
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Solve calmly without timer pressure and submit when finished.
                    </p>
                  </button>
                </div>
              </div>

              <MonitoringNotice policy={monitoringPolicy} />

              <label className="flex items-start gap-3 cursor-pointer text-sm text-[#172B4D]">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span>
                  I have read and understood the examination instructions, marking scheme, negative marking rules, and activity monitoring notice. I am ready to begin.
                </span>
              </label>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <Link to="/exams" className="text-sm font-medium text-slate-600 hover:text-[#102A43]">
                  Back to Examinations
                </Link>
                <button
                  type="button"
                  disabled={!confirmed || starting}
                  onClick={startExam}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-50"
                >
                  <span>{starting ? 'Starting session...' : 'Start Examination Now'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </AppShell>
  );
};
