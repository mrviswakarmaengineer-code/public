import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText } from 'lucide-react';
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

const LEVEL_STORAGE_KEY = 'exam_arena_selected_level';
const GRADE_STORAGE_KEY = 'exam_arena_selected_grade';

type SelectedLevel = 'school' | 'intermediate';
type SelectedGrade = 6 | 9 | 11 | 12;

function parseValidGrade(raw: string | null): SelectedGrade | null {
  const num = Number(raw);
  if (num === 6 || num === 9 || num === 11 || num === 12) return num;
  return null;
}

function levelForGrade(grade: SelectedGrade): SelectedLevel {
  return grade === 11 || grade === 12 ? 'intermediate' : 'school';
}

function gradeLabel(grade: SelectedGrade): string {
  return grade === 11 || grade === 12 ? `Class ${grade}` : `Grade ${grade}`;
}

export const SelectGradePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const paramLevel = params.get('level');
  const storedLevel = typeof window !== 'undefined' ? sessionStorage.getItem(LEVEL_STORAGE_KEY) : null;
  const level: SelectedLevel =
    paramLevel === 'intermediate'
      ? 'intermediate'
      : paramLevel === 'school'
        ? 'school'
        : storedLevel === 'intermediate'
          ? 'intermediate'
          : 'school';

  useEffect(() => {
    try {
      sessionStorage.setItem(LEVEL_STORAGE_KEY, level);
    } catch {
      // ignore storage errors
    }
  }, [level]);

  const chooseGrade = async (grade: SelectedGrade) => {
    setBusy(true);
    try {
      try {
        sessionStorage.setItem(LEVEL_STORAGE_KEY, levelForGrade(grade));
        sessionStorage.setItem(GRADE_STORAGE_KEY, String(grade));
      } catch {
        // ignore storage errors
      }
      if (profile && (grade === 6 || grade === 9)) {
        try {
          await authFetch('/api/me', {
            method: 'PATCH',
            body: JSON.stringify({ grade }),
          });
          await refreshProfile();
        } catch {
          // keep navigation working even if profile sync fails
        }
      }
      navigate(`/exams?level=${levelForGrade(grade)}&grade=${grade}`);
    } finally {
      setBusy(false);
    }
  };

  const options: Array<{ grade: SelectedGrade; heading: string; track: string; description: string }> =
    level === 'intermediate'
      ? [
          {
            grade: 11,
            heading: 'Class 11',
            track: 'JEE Main & JEE Advanced',
            description: 'Published JEE Main and JEE Advanced examinations for Class 11.',
          },
          {
            grade: 12,
            heading: 'Class 12',
            track: 'JEE Main & JEE Advanced',
            description: 'Published JEE Main and JEE Advanced examinations for Class 12.',
          },
        ]
      : [
          {
            grade: 6,
            heading: 'Grade 6',
            track: 'Olympiad',
            description: 'Published DAV Olympiad and other Olympiad examinations for Grade 6.',
          },
          {
            grade: 9,
            heading: 'Grade 9',
            track: 'Olympiad',
            description: 'Published DAV Olympiad and other Olympiad examinations for Grade 9.',
          },
        ];

  const isSchool = level === 'school';
  const otherLevel: SelectedLevel = isSchool ? 'intermediate' : 'school';

  const inner = (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#2563EB] uppercase">
            {isSchool ? 'School Students' : 'Intermediate Students'}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            {isSchool
              ? 'Select Grade 6 or Grade 9 to view matching Olympiad examinations.'
              : 'Select Class 11 or Class 12 to view matching JEE examinations.'}
          </p>
        </div>
        <Link
          to={`/exams/select-grade?level=${otherLevel}`}
          className="text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
        >
          Switch to {isSchool ? 'Intermediate' : 'School'}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {options.map((opt) => {
          const isCurrent = profile?.grade === opt.grade;
          return (
            <button
              key={opt.grade}
              type="button"
              disabled={busy}
              onClick={() => chooseGrade(opt.grade)}
              className={`text-left bg-white rounded-lg border p-7 transition-colors space-y-3 hover:border-[#2563EB] disabled:opacity-60 ${
                isCurrent ? 'border-[#2563EB] ring-1 ring-[#2563EB]' : 'border-slate-200'
              }`}
            >
              <p className="text-xs font-medium text-[#2563EB]">{opt.track}</p>
              <h2 className="font-display text-2xl font-bold text-[#102A43]">{opt.heading}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{opt.description}</p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] pt-2">
                <span>View {opt.heading} Examinations</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (profile) {
    return (
      <AppShell
        mode="student"
        title={isSchool ? 'Select Your Grade' : 'Select Your Class'}
        subtitle={
          isSchool
            ? 'School Students — Olympiad Examinations'
            : 'Intermediate Students — JEE Main & JEE Advanced'
        }
      >
        {inner}
      </AppShell>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] mb-2">
          {isSchool ? 'Select Your Grade' : 'Select Your Class'}
        </h1>
        {inner}
      </div>
    </PublicLayout>
  );
};

export const SelectCategoryPage: React.FC = () => {
  const [params] = useSearchParams();
  const { profile } = useAuth();
  const paramGrade = Number(params.get('grade'));
  const grade =
    paramGrade === 6 || paramGrade === 9 || paramGrade === 11 || paramGrade === 12
      ? paramGrade
      : profile?.grade || 9;
  const isIntermediate = grade === 11 || grade === 12;

  const cards: Array<{ key: ExamCategory; title: string; subjects: string; description: string }> = isIntermediate
    ? [
        {
          key: 'jee_main',
          title: 'JEE Main',
          subjects: 'Physics · Chemistry · Mathematics',
          description: 'Single-correct MCQs and numerical-answer questions following timed JEE Main patterns.',
        },
        {
          key: 'jee_advanced',
          title: 'JEE Advanced',
          subjects: 'Physics · Chemistry · Mathematics',
          description: 'Multiple-correct MCQs and rigorous multi-concept problems with negative marking.',
        },
      ]
    : [
        {
          key: 'dav_olympiad',
          title: 'DAV Olympiad',
          subjects: 'Mathematics · Science · Logical Reasoning',
          description: 'Structured mock tests aligned with the published DAV Olympiad syllabus.',
        },
        {
          key: 'olympiad',
          title: 'Other Olympiads',
          subjects: 'Mathematics · Science · Logical Reasoning',
          description: 'Non-routine puzzles, conceptual science, and deductive reasoning challenges.',
        },
      ];

  const inner = (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-slate-600">
          Showing {isIntermediate ? 'JEE' : 'Olympiad'} categories for{' '}
          <strong className="text-[#102A43]">
            {isIntermediate ? `Class ${grade}` : `Grade ${grade}`}
          </strong>
          .
        </p>
        <Link
          to={`/exams/select-grade?level=${isIntermediate ? 'intermediate' : 'school'}`}
          className="text-sm font-semibold text-[#2563EB] hover:underline"
        >
          Change Grade
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                to={`/exams?level=${isIntermediate ? 'intermediate' : 'school'}&grade=${grade}&category=${c.key}&examType=full_mock`}
                className="block w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
              >
                Full Mock Tests
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={`/exams?level=${isIntermediate ? 'intermediate' : 'school'}&grade=${grade}&category=${c.key}&examType=chapter_wise`}
                  className="text-center py-2 px-2 text-xs font-medium text-[#172B4D] bg-[#F4F7FB] hover:bg-slate-200/70 rounded-lg"
                >
                  Chapter-wise
                </Link>
                <Link
                  to={`/exams?level=${isIntermediate ? 'intermediate' : 'school'}&grade=${grade}&category=${c.key}&examType=topic_wise`}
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
  const [params] = useSearchParams();

  const urlGrade = parseValidGrade(params.get('grade'));
  const urlLevel = params.get('level');
  const rawCategory = params.get('category') || '';
  const rawExamType = params.get('examType') || '';

  const fallbackLevel: SelectedLevel =
    urlLevel === 'intermediate' ? 'intermediate' : 'school';

  // If no valid grade is present in the URL, route straight to grade selection
  // so multiple grades are never mixed together in the catalog.
  const selectedGrade = urlGrade;
  const selectedLevel: SelectedLevel = selectedGrade ? levelForGrade(selectedGrade) : fallbackLevel;
  const allowedCategories: ExamCategory[] =
    selectedLevel === 'intermediate'
      ? ['jee_main', 'jee_advanced']
      : ['dav_olympiad', 'olympiad'];
  const selectedCategory = allowedCategories.includes(rawCategory as ExamCategory)
    ? (rawCategory as ExamCategory)
    : '';
  const selectedExamType = ['full_mock', 'chapter_wise', 'topic_wise', 'previous_paper'].includes(rawExamType)
    ? rawExamType
    : '';

  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedGrade) return;

    try {
      sessionStorage.setItem(LEVEL_STORAGE_KEY, selectedLevel);
      sessionStorage.setItem(GRADE_STORAGE_KEY, String(selectedGrade));
    } catch {
      // ignore storage errors
    }

    const q = new URLSearchParams();
    q.set('grade', String(selectedGrade));
    if (selectedCategory) q.set('category', selectedCategory);
    if (selectedExamType) q.set('examType', selectedExamType);

    let active = true;
    setLoading(true);
    fetch(`/api/exams?${q.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load examinations.');
        return res.json();
      })
      .then((d) => {
        if (!active) return;
        const rows = ((d.exams || []) as ExamSummary[]).filter(
          (ex) =>
            ex.grade === selectedGrade &&
            allowedCategories.includes(ex.category)
        );
        setExams(rows);
        setError(null);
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
  }, [selectedGrade, selectedLevel, selectedCategory, selectedExamType]);

  if (!selectedGrade) {
    return <Navigate to={`/exams/select-grade?level=${fallbackLevel}`} replace />;
  }

  const label = gradeLabel(selectedGrade);
  const trackHeading = selectedCategory
    ? `${CATEGORY_LABELS[selectedCategory].toUpperCase()} – ${label.toUpperCase()}`
    : selectedLevel === 'intermediate'
      ? `JEE – ${label.toUpperCase()}`
      : `OLYMPIAD – ${label.toUpperCase()}`;

  const changeGradeLink = (
    <Link
      to={`/exams/select-grade?level=${selectedLevel}`}
      className="text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
    >
      Change Grade
    </Link>
  );

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#2563EB] uppercase">
            {trackHeading}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Available examinations
          </p>
        </div>
        {changeGradeLink}
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((k) => (
            <div key={k} className="h-44 bg-white rounded-lg border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 sm:p-10 text-center space-y-2">
          <p className="text-sm sm:text-base text-[#102A43]">
            No examinations are currently available for this grade. Please check again later.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {exams.map((ex) => (
            <div
              key={ex.id}
              className="bg-white rounded-lg border border-slate-200 p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">
                  {gradeLabel(selectedGrade)} · {CATEGORY_LABELS[ex.category]}
                </p>
                <h2 className="font-display text-lg font-bold text-[#102A43] leading-snug">
                  {ex.title}
                </h2>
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
                      {ex.durationMinutes} min
                    </p>
                    <p className="text-[11px] text-slate-500">Duration</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums">
                      {ex.totalMarks}
                    </p>
                    <p className="text-[11px] text-slate-500">Total Marks</p>
                  </div>
                </div>
                <Link
                  to={`/exams/instructions?examId=${ex.id}`}
                  className="block w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
                >
                  Start Examination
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
        title={`${label} Examinations`}
        subtitle={
          selectedLevel === 'intermediate'
            ? 'JEE Main & JEE Advanced'
            : 'Olympiad Examinations'
        }
        actions={
          <Link
            to={`/exams/configure?level=${selectedLevel}`}
            className="inline-flex items-center px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] mb-6">
          {label} Examinations
        </h1>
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
