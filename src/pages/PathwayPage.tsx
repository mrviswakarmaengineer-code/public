import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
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
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Atom,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  PlayCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { getPathwayByKey, type PathwayDefinition } from '../lib/pathways';

type ModeKey = 'learn' | 'shortcuts' | 'exams';

interface PathwayStats {
  lessonsCount: number;
  completedLessonsCount: number;
  shortcutsCount: number;
  masteredShortcutsCount: number;
  examsCount: number;
  verifiedQuestionsCount: number;
  publishedTopicsCount: number;
  attemptsCount: number;
  avgAccuracy: number;
}

interface PathwayOverview {
  pathway: PathwayDefinition;
  stats: PathwayStats;
  subjectBreakdown: Array<{ subject: string; lessonsCount: number; shortcutsCount: number }>;
  exams: Array<{
    id: number;
    title: string;
    description: string | null;
    grade: number;
    category: string;
    examType: string;
    durationMinutes: number;
    totalMarks: number;
    totalQuestions: number;
    isDailyChallenge: boolean;
  }>;
  recentResults: Array<{
    attemptId: string;
    examId: number;
    examTitle: string;
    examType: string;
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
  }>;
  weakTopics: Array<{
    topic: string;
    subject: string;
    correct: number;
    incorrect: number;
    accuracy: number;
  }>;
}

interface LessonItem {
  id: number;
  pathwayKey: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  title: string;
  difficulty: string;
  summary: string;
  conceptExplanation: string;
  definitionsAndFormulas: Array<{ term: string; detail: string }>;
  solvedExamples: Array<{ problem: string; steps: string; answer: string }>;
  diagramUrl: string;
  diagramCaption: string;
  conceptualQuestions: Array<{
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
  revisionNotes: string;
  isCompleted: boolean;
}

interface ShortcutPracticeQuestion {
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

interface ShortcutItem {
  id: number;
  pathwayKey: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  category: string;
  difficulty: string;
  title: string;
  applicableConcept: string;
  conventionalMethod: string;
  shortcutTechnique: string;
  formulaOrPrinciple: string;
  stepByStepExplanation: string;
  solvedExample: string;
  practiceQuestions: ShortcutPracticeQuestion[];
  commonMistakes: string;
  whenApplicable: string;
  whenNotApplicable: string;
  isMastered: boolean;
  practiceScore: number;
  practiceTotal: number;
}

const ICON_MAP = {
  award: Award,
  trophy: Trophy,
  atom: Atom,
  zap: Zap,
};

const EXAM_TYPE_LABELS: Record<string, string> = {
  full_mock: 'Full Mock',
  subject_wise: 'Subject-wise',
  chapter_wise: 'Chapter-wise',
  topic_wise: 'Topic-wise',
  previous_paper: 'Previous Paper',
};

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  hard: 'bg-red-50 text-[#DC2626] border-red-200',
};

export const PathwayPage: React.FC = () => {
  const { pathwayKey } = useParams<{ pathwayKey: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();

  const pathway = getPathwayByKey(pathwayKey);

  const activeMode: ModeKey = useMemo(() => {
    if (location.pathname.endsWith('/shortcuts')) return 'shortcuts';
    if (location.pathname.endsWith('/exams')) return 'exams';
    return 'learn';
  }, [location.pathname]);

  const [overview, setOverview] = useState<PathwayOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Learning Mode state
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [lessonSubjects, setLessonSubjects] = useState<string[]>([]);
  const [lessonSummary, setLessonSummary] = useState({ totalLessons: 0, completedLessons: 0 });
  const [lessonSubjectFilter, setLessonSubjectFilter] = useState('All');
  const [lessonDifficultyFilter, setLessonDifficultyFilter] = useState('all');
  const [lessonSearch, setLessonSearch] = useState('');
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [savingLessonId, setSavingLessonId] = useState<number | null>(null);
  const [lessonAnswers, setLessonAnswers] = useState<Record<string, string>>({});

  // Shortcuts Mode state
  const [shortcutItems, setShortcutItems] = useState<ShortcutItem[]>([]);
  const [shortcutSubjects, setShortcutSubjects] = useState<string[]>([]);
  const [shortcutCategories, setShortcutCategories] = useState<string[]>([]);
  const [shortcutSummary, setShortcutSummary] = useState({ totalShortcuts: 0, masteredShortcuts: 0 });
  const [shortcutSubjectFilter, setShortcutSubjectFilter] = useState('All');
  const [shortcutCategoryFilter, setShortcutCategoryFilter] = useState('All');
  const [shortcutDifficultyFilter, setShortcutDifficultyFilter] = useState('all');
  const [shortcutSearch, setShortcutSearch] = useState('');
  const [shortcutsLoading, setShortcutsLoading] = useState(false);
  const [shortcutsError, setShortcutsError] = useState<string | null>(null);
  const [selectedShortcutId, setSelectedShortcutId] = useState<number | null>(null);
  const [savingShortcutId, setSavingShortcutId] = useState<number | null>(null);
  const [shortcutAnswers, setShortcutAnswers] = useState<Record<string, string>>({});

  // Exam Mode filter
  const [examTypeFilter, setExamTypeFilter] = useState('all');
  const [actionMessage, setActionMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const authRequest = (url: string, init?: RequestInit) =>
    firebaseUser ? authFetch(url, init) : fetch(url, init);

  const loadOverview = async (key: string) => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await authRequest(`/api/pathways/${key}/overview`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || `Unable to load pathway (HTTP ${res.status}).`);
      setOverview(json as PathwayOverview);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Unable to load pathway overview.');
    } finally {
      setOverviewLoading(false);
    }
  };

  useEffect(() => {
    if (!pathway) return;
    setLessonSubjectFilter('All');
    setLessonDifficultyFilter('all');
    setLessonSearch('');
    setShortcutSubjectFilter('All');
    setShortcutCategoryFilter('All');
    setShortcutDifficultyFilter('all');
    setShortcutSearch('');
    setExamTypeFilter('all');
    setSelectedLessonId(null);
    setSelectedShortcutId(null);
    setLessonAnswers({});
    setShortcutAnswers({});
    setActionMessage(null);
    loadOverview(pathway.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathway?.key, firebaseUser?.uid]);

  useEffect(() => {
    if (!pathway || activeMode !== 'learn') return;
    let active = true;
    setLessonsLoading(true);
    setLessonsError(null);

    const params = new URLSearchParams();
    if (lessonSubjectFilter !== 'All') params.set('subject', lessonSubjectFilter);
    if (lessonDifficultyFilter !== 'all') params.set('difficulty', lessonDifficultyFilter);
    if (lessonSearch.trim()) params.set('search', lessonSearch.trim());

    authRequest(`/api/pathways/${pathway.key}/lessons?${params.toString()}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || 'Unable to load lessons.');
        return json;
      })
      .then((json) => {
        if (!active) return;
        const list = (json?.lessons ?? []) as LessonItem[];
        setLessons(list);
        setLessonSubjects(json?.subjects ?? pathway.subjects);
        setLessonSummary(json?.summary ?? { totalLessons: list.length, completedLessons: 0 });
        setSelectedLessonId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : list[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) setLessonsError(err instanceof Error ? err.message : 'Unable to load lessons.');
      })
      .finally(() => {
        if (active) setLessonsLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathway?.key, activeMode, lessonSubjectFilter, lessonDifficultyFilter, lessonSearch, firebaseUser?.uid]);

  useEffect(() => {
    if (!pathway || activeMode !== 'shortcuts') return;
    let active = true;
    setShortcutsLoading(true);
    setShortcutsError(null);

    const params = new URLSearchParams();
    if (shortcutSubjectFilter !== 'All') params.set('subject', shortcutSubjectFilter);
    if (shortcutCategoryFilter !== 'All') params.set('category', shortcutCategoryFilter);
    if (shortcutDifficultyFilter !== 'all') params.set('difficulty', shortcutDifficultyFilter);
    if (shortcutSearch.trim()) params.set('search', shortcutSearch.trim());

    authRequest(`/api/pathways/${pathway.key}/shortcuts?${params.toString()}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || 'Unable to load shortcuts.');
        return json;
      })
      .then((json) => {
        if (!active) return;
        const list = (json?.shortcuts ?? []) as ShortcutItem[];
        setShortcutItems(list);
        setShortcutSubjects(json?.subjects ?? pathway.subjects);
        setShortcutCategories(json?.categories ?? []);
        setShortcutSummary(json?.summary ?? { totalShortcuts: list.length, masteredShortcuts: 0 });
        setSelectedShortcutId((prev) =>
          prev && list.some((s) => s.id === prev) ? prev : list[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) setShortcutsError(err instanceof Error ? err.message : 'Unable to load shortcuts.');
      })
      .finally(() => {
        if (active) setShortcutsLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pathway?.key,
    activeMode,
    shortcutSubjectFilter,
    shortcutCategoryFilter,
    shortcutDifficultyFilter,
    shortcutSearch,
    firebaseUser?.uid,
  ]);

  if (!pathway) {
    return (
      <AppShell mode="student" title="Pathway Not Found">
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#102A43]">
            Examination pathway not found
          </h2>
          <p className="text-sm text-slate-600">
            Please return to the dashboard and choose one of the four available examination pathways.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </AppShell>
    );
  }

  const PathwayIcon = ICON_MAP[pathway.iconKey] ?? Award;
  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) ?? null;
  const selectedShortcut = shortcutItems.find((s) => s.id === selectedShortcutId) ?? null;

  const filteredExams = (overview?.exams ?? []).filter((ex) =>
    examTypeFilter === 'all' ? true : ex.examType === examTypeFilter
  );

  const toggleLessonComplete = async (lesson: LessonItem) => {
    if (!firebaseUser) {
      setActionMessage({ type: 'error', text: 'Please sign in to save lesson progress.' });
      return;
    }
    setSavingLessonId(lesson.id);
    setActionMessage(null);
    const nextState = !lesson.isCompleted;
    try {
      const res = await authFetch(`/api/pathways/${pathway.key}/lessons/${lesson.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ isCompleted: nextState }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to update lesson status.');
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, isCompleted: nextState } : l))
      );
      setLessonSummary((prev) => ({
        ...prev,
        completedLessons: Math.max(0, prev.completedLessons + (nextState ? 1 : -1)),
      }));
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                completedLessonsCount: Math.max(
                  0,
                  prev.stats.completedLessonsCount + (nextState ? 1 : -1)
                ),
              },
            }
          : prev
      );
      setActionMessage({
        type: 'success',
        text: nextState ? 'Lesson marked as completed.' : 'Lesson marked as incomplete.',
      });
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save progress.',
      });
    } finally {
      setSavingLessonId(null);
    }
  };

  const saveShortcutProgress = async (
    shortcut: ShortcutItem,
    payload: { isMastered?: boolean; practiceScore?: number; practiceTotal?: number }
  ) => {
    if (!firebaseUser) return;
    setSavingShortcutId(shortcut.id);
    try {
      const res = await authFetch(
        `/api/pathways/${pathway.key}/shortcuts/${shortcut.id}/progress`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to save shortcut progress.');

      const wasMastered = shortcut.isMastered;
      const nowMastered = Boolean(json.isMastered);
      setShortcutItems((prev) =>
        prev.map((s) =>
          s.id === shortcut.id
            ? {
                ...s,
                isMastered: nowMastered,
                practiceScore: json.practiceScore ?? s.practiceScore,
                practiceTotal: json.practiceTotal ?? s.practiceTotal,
              }
            : s
        )
      );
      if (wasMastered !== nowMastered) {
        const delta = nowMastered ? 1 : -1;
        setShortcutSummary((prev) => ({
          ...prev,
          masteredShortcuts: Math.max(0, prev.masteredShortcuts + delta),
        }));
        setOverview((prev) =>
          prev
            ? {
                ...prev,
                stats: {
                  ...prev.stats,
                  masteredShortcutsCount: Math.max(0, prev.stats.masteredShortcutsCount + delta),
                },
              }
            : prev
        );
      }
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save shortcut progress.',
      });
    } finally {
      setSavingShortcutId(null);
    }
  };

  const handleShortcutPracticePick = (
    shortcut: ShortcutItem,
    qIdx: number,
    option: string
  ) => {
    const key = `${shortcut.id}-${qIdx}`;
    if (shortcutAnswers[key]) return;
    const nextAnswers = { ...shortcutAnswers, [key]: option };
    setShortcutAnswers(nextAnswers);

    const total = shortcut.practiceQuestions.length;
    let answeredCount = 0;
    let score = 0;
    shortcut.practiceQuestions.forEach((pq, idx) => {
      const picked = nextAnswers[`${shortcut.id}-${idx}`];
      if (picked) {
        answeredCount += 1;
        if (picked === pq.correctAnswer) score += 1;
      }
    });

    if (firebaseUser && answeredCount > 0) {
      saveShortcutProgress(shortcut, {
        practiceScore: score,
        practiceTotal: total,
        isMastered: answeredCount === total && score === total ? true : shortcut.isMastered,
      });
    }
  };

  const switchMode = (mode: ModeKey) => {
    setActionMessage(null);
    navigate(`/pathways/${pathway.key}/${mode}`);
  };

  const lessonPct =
    lessonSummary.totalLessons > 0
      ? Math.round((lessonSummary.completedLessons / lessonSummary.totalLessons) * 100)
      : 0;
  const shortcutPct =
    shortcutSummary.totalShortcuts > 0
      ? Math.round((shortcutSummary.masteredShortcuts / shortcutSummary.totalShortcuts) * 100)
      : 0;

  return (
    <AppShell
      mode="student"
      title={pathway.name}
      subtitle={`${pathway.targetLearners} · Strictly isolated examination pathway`}
      actions={
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">All Pathways</span>
          <span className="sm:hidden">Back</span>
        </Link>
      }
    >
      {/* Pathway Identity Header */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-6">
        <div className="h-2 w-full" style={{ backgroundColor: pathway.accentColor }} />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${pathway.softBg}`}
              >
                <PathwayIcon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">{pathway.targetLearners}</p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                  {pathway.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                  {pathway.syllabusNote}
                </p>
              </div>
            </div>

            {overview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                  <p className="font-mono text-lg font-semibold text-[#102A43] tabular-nums">
                    {overview.stats.completedLessonsCount}/{overview.stats.lessonsCount}
                  </p>
                  <p className="text-[10px] text-slate-500">Lessons Done</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                  <p className="font-mono text-lg font-semibold text-[#102A43] tabular-nums">
                    {overview.stats.masteredShortcutsCount}/{overview.stats.shortcutsCount}
                  </p>
                  <p className="text-[10px] text-slate-500">Mastered</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                  <p className="font-mono text-lg font-semibold text-[#102A43] tabular-nums">
                    {overview.stats.examsCount}
                  </p>
                  <p className="text-[10px] text-slate-500">Mock Tests</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                  <p className="font-mono text-lg font-semibold text-[#16A34A] tabular-nums">
                    {overview.stats.avgAccuracy}%
                  </p>
                  <p className="text-[10px] text-slate-500">Avg Accuracy</p>
                </div>
              </div>
            )}
          </div>

          {/* 3 Primary Learning Sections */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                key: 'learn' as ModeKey,
                step: 'Section A',
                title: 'Learning Mode',
                desc: 'Concept lessons, formulas, examples & revision notes',
                icon: BookOpen,
              },
              {
                key: 'shortcuts' as ModeKey,
                step: 'Section B',
                title: 'Shortcuts & Tricks',
                desc: 'Fast solving techniques with 3 practice questions each',
                icon: Sparkles,
              },
              {
                key: 'exams' as ModeKey,
                step: 'Section C',
                title: 'Exam Mode',
                desc: 'Timed mocks, custom tests & isolated analytics',
                icon: ClipboardList,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => switchMode(tab.key)}
                  className={`text-left p-4 rounded-xl border transition-all flex items-start gap-3 ${
                    isActive
                      ? 'bg-[#102A43] text-white border-[#102A43] shadow-sm'
                      : 'bg-slate-50 text-[#172B4D] border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-white/15 text-white' : 'bg-white text-[#2563EB] border border-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[10px] font-semibold uppercase tracking-wider ${
                        isActive ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      {tab.step}
                    </p>
                    <p className="font-display text-sm font-bold truncate">{tab.title}</p>
                    <p className={`text-xs mt-0.5 ${isActive ? 'text-slate-200' : 'text-slate-500'}`}>
                      {tab.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {overviewError && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{overviewError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadOverview(pathway.key)}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-red-200 rounded-lg hover:bg-red-100"
          >
            Try Again
          </button>
        </div>
      )}

      {actionMessage && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
              : 'bg-red-50 border-red-200 text-[#DC2626]'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* ── SECTION A: LEARNING MODE ───────────────────────────────────── */}
      {activeMode === 'learn' && (
        <div className="space-y-5">
          {/* Progress + Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#102A43]">
                  Conceptual Learning Progress
                </h3>
                <p className="text-xs text-slate-500">
                  {lessonSummary.completedLessons} of {lessonSummary.totalLessons} published lessons completed
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-[#2563EB] tabular-nums">
                {lessonPct}%
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] rounded-full transition-all"
                style={{ width: `${lessonPct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <select
                value={lessonSubjectFilter}
                onChange={(e) => setLessonSubjectFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                <option value="All">All Subjects</option>
                {(lessonSubjects.length ? lessonSubjects : pathway.subjects).map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
              <select
                value={lessonDifficultyFilter}
                onChange={(e) => setLessonDifficultyFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lessonSearch}
                  onChange={(e) => setLessonSearch(e.target.value)}
                  placeholder="Search lessons or topics..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                />
              </div>
            </div>
          </div>

          {lessonsError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626]">
              {lessonsError}
            </div>
          )}

          {lessonsLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="lg:col-span-8 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : lessons.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 text-center space-y-3">
              <BookOpen className="w-9 h-9 text-slate-300 mx-auto" />
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                No published lessons yet for {pathway.shortName}
              </h3>
              <p className="text-sm text-slate-600 max-w-xl mx-auto">
                {pathway.category === 'dav_olympiad'
                  ? 'To preserve strict syllabus accuracy, DAV Olympiad lessons are only published once the administrator uploads and approves the official Jan 2027 syllabus topics.'
                  : 'Try adjusting your filters or check back once the administrator publishes additional lessons for this pathway.'}
              </p>
              <button
                type="button"
                onClick={() => switchMode('shortcuts')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
              >
                <Sparkles className="w-4 h-4" />
                <span>Explore Shortcuts &amp; Tricks</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Lesson List */}
              <div className="lg:col-span-4 space-y-2.5">
                {lessons.map((lesson) => {
                  const active = selectedLesson?.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setSelectedLessonId(lesson.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        active
                          ? 'bg-blue-50 border-[#2563EB] shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#2563EB]">
                          {lesson.subjectName}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border capitalize ${
                            DIFFICULTY_STYLES[lesson.difficulty] || DIFFICULTY_STYLES.medium
                          }`}
                        >
                          {lesson.difficulty}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-[#102A43] mt-1.5">
                        {lesson.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {lesson.chapterName} · {lesson.topicName}
                      </p>
                      {lesson.isCompleted && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] mt-2">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Lesson Reader */}
              {selectedLesson && (
                <article className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#2563EB]">
                        {selectedLesson.subjectName} · {selectedLesson.chapterName} ·{' '}
                        {selectedLesson.topicName}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#102A43] mt-1">
                        {selectedLesson.title}
                      </h3>
                      {selectedLesson.summary && (
                        <p className="text-sm text-slate-600 mt-1.5">
                          <MathText text={selectedLesson.summary} />
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={savingLessonId === selectedLesson.id}
                      onClick={() => toggleLessonComplete(selectedLesson)}
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        selectedLesson.isCompleted
                          ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-[#102A43] text-white hover:bg-[#163A5C]'
                      } disabled:opacity-50`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {savingLessonId === selectedLesson.id
                          ? 'Saving...'
                          : selectedLesson.isCompleted
                            ? 'Completed'
                            : 'Mark Completed'}
                      </span>
                    </button>
                  </div>

                  {/* Concept Explanation */}
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#102A43] uppercase tracking-wide">
                      Concept Explanation
                    </h4>
                    <div className="text-sm text-[#172B4D] leading-relaxed">
                      <MathText text={selectedLesson.conceptExplanation} />
                    </div>
                  </div>

                  {/* Optional Diagram */}
                  {selectedLesson.diagramUrl && (
                    <figure className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                      <img
                        src={selectedLesson.diagramUrl}
                        alt={selectedLesson.diagramCaption || selectedLesson.title}
                        className="max-h-72 mx-auto object-contain rounded-lg"
                      />
                      {selectedLesson.diagramCaption && (
                        <figcaption className="text-xs text-slate-500 text-center">
                          {selectedLesson.diagramCaption}
                        </figcaption>
                      )}
                    </figure>
                  )}

                  {/* Definitions & Formulas */}
                  {selectedLesson.definitionsAndFormulas.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="font-display text-sm font-bold text-[#102A43] uppercase tracking-wide">
                        Important Definitions &amp; Formulas
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedLesson.definitionsAndFormulas.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
                          >
                            <p className="text-xs font-bold text-[#102A43]">
                              <MathText text={item.term} />
                            </p>
                            <p className="text-sm text-[#172B4D] mt-1">
                              <MathText text={item.detail} />
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step-by-Step Solved Examples */}
                  {selectedLesson.solvedExamples.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#102A43] uppercase tracking-wide">
                        Step-by-Step Solved Examples
                      </h4>
                      {selectedLesson.solvedExamples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2 text-sm"
                        >
                          <p className="font-semibold text-[#102A43]">
                            Example {idx + 1}: <MathText text={ex.problem} />
                          </p>
                          <p className="text-[#172B4D] leading-relaxed">
                            <span className="font-semibold">Steps: </span>
                            <MathText text={ex.steps} />
                          </p>
                          <p className="text-[#16A34A] font-semibold">
                            Answer: <MathText text={ex.answer} />
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Conceptual Questions */}
                  {selectedLesson.conceptualQuestions.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#102A43] uppercase tracking-wide">
                        Conceptual Check
                      </h4>
                      {selectedLesson.conceptualQuestions.map((cq, qIdx) => {
                        const ansKey = `${selectedLesson.id}-${qIdx}`;
                        const picked = lessonAnswers[ansKey];
                        const isRight = picked === cq.correctAnswer;
                        return (
                          <div
                            key={qIdx}
                            className="p-4 rounded-xl border border-slate-200 space-y-3"
                          >
                            <p className="text-sm font-semibold text-[#102A43]">
                              Q{qIdx + 1}. <MathText text={cq.question} />
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {cq.options.map((opt) => {
                                const selected = picked === opt;
                                const showCorrect = picked && opt === cq.correctAnswer;
                                const showWrong = selected && opt !== cq.correctAnswer;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={Boolean(picked)}
                                    onClick={() =>
                                      setLessonAnswers((prev) => ({ ...prev, [ansKey]: opt }))
                                    }
                                    className={`text-left px-3 py-2 rounded-lg border text-xs sm:text-sm transition-colors ${
                                      showCorrect
                                        ? 'border-[#16A34A] bg-emerald-50 text-[#16A34A]'
                                        : showWrong
                                          ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                                          : 'border-slate-200 hover:bg-slate-50 text-[#172B4D]'
                                    }`}
                                  >
                                    <MathText text={opt} />
                                  </button>
                                );
                              })}
                            </div>
                            {picked && (
                              <div
                                className={`text-xs p-3 rounded-lg border flex items-start gap-2 ${
                                  isRight
                                    ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                                    : 'bg-red-50 border-red-200 text-[#DC2626]'
                                }`}
                              >
                                {isRight ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                )}
                                <div className="text-[#172B4D]">
                                  <span className="font-semibold">
                                    {isRight ? 'Correct! ' : `Correct answer: ${cq.correctAnswer}. `}
                                  </span>
                                  <MathText text={cq.explanation} />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Revision Notes */}
                  {selectedLesson.revisionNotes && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                      <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4" />
                        Revision Note
                      </p>
                      <p className="text-sm text-amber-950">
                        <MathText text={selectedLesson.revisionNotes} />
                      </p>
                    </div>
                  )}
                </article>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── SECTION B: SHORTCUTS & TRICKS ──────────────────────────────── */}
      {activeMode === 'shortcuts' && (
        <div className="space-y-5">
          {/* Mastery + Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#102A43]">
                  Shortcut Library Mastery
                </h3>
                <p className="text-xs text-slate-500">
                  {shortcutSummary.masteredShortcuts} of {shortcutSummary.totalShortcuts} shortcuts mastered
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-[#16A34A] tabular-nums">
                {shortcutPct}%
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#16A34A] rounded-full transition-all"
                style={{ width: `${shortcutPct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <select
                value={shortcutSubjectFilter}
                onChange={(e) => setShortcutSubjectFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                <option value="All">All Subjects</option>
                {(shortcutSubjects.length ? shortcutSubjects : pathway.subjects).map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
              <select
                value={shortcutCategoryFilter}
                onChange={(e) => setShortcutCategoryFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                <option value="All">All Categories</option>
                {shortcutCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={shortcutDifficultyFilter}
                onChange={(e) => setShortcutDifficultyFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={shortcutSearch}
                  onChange={(e) => setShortcutSearch(e.target.value)}
                  placeholder="Search shortcuts..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                />
              </div>
            </div>
          </div>

          {shortcutsError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626]">
              {shortcutsError}
            </div>
          )}

          {shortcutsLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="lg:col-span-8 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : shortcutItems.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#102A43]">
                No shortcuts match your current filter
              </h3>
              <p className="text-sm text-slate-500">
                Try clearing filters to view all published shortcuts for {pathway.shortName}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Shortcut List */}
              <div className="lg:col-span-4 space-y-2.5">
                {shortcutItems.map((sc) => {
                  const active = selectedShortcut?.id === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSelectedShortcutId(sc.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        active
                          ? 'bg-blue-50 border-[#2563EB] shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#2563EB]">
                          {sc.subjectName} · {sc.category}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border capitalize shrink-0 ${
                            DIFFICULTY_STYLES[sc.difficulty] || DIFFICULTY_STYLES.medium
                          }`}
                        >
                          {sc.difficulty}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-[#102A43] mt-1.5">
                        <MathText text={sc.title} />
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sc.chapterName} · {sc.topicName}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        {sc.isMastered ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mastered
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {sc.practiceQuestions.length} practice Qs
                          </span>
                        )}
                        {sc.practiceTotal > 0 && (
                          <span className="font-mono font-semibold text-[#102A43] tabular-nums">
                            Best: {sc.practiceScore}/{sc.practiceTotal}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Shortcut Reader — All 10 Required Fields */}
              {selectedShortcut && (
                <article className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-6">
                  {/* 1. Title & Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#2563EB]">
                        {selectedShortcut.subjectName} · {selectedShortcut.chapterName} ·{' '}
                        {selectedShortcut.topicName} · {selectedShortcut.category}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#102A43] mt-1">
                        <MathText text={selectedShortcut.title} />
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={savingShortcutId === selectedShortcut.id || !firebaseUser}
                      onClick={() =>
                        saveShortcutProgress(selectedShortcut, {
                          isMastered: !selectedShortcut.isMastered,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        selectedShortcut.isMastered
                          ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-[#102A43] text-white hover:bg-[#163A5C]'
                      } disabled:opacity-50`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {selectedShortcut.isMastered ? 'Mastered' : 'Mark Mastered'}
                      </span>
                    </button>
                  </div>

                  {/* 2. Applicable Concept */}
                  <div className="space-y-1">
                    <h4 className="font-display text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Applicable Concept
                    </h4>
                    <p className="text-sm text-[#172B4D]">
                      <MathText text={selectedShortcut.applicableConcept} />
                    </p>
                  </div>

                  {/* 3 & 4. Conventional Method vs Shortcut Technique */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Conventional Solving Method
                      </h4>
                      <p className="text-sm text-[#172B4D] leading-relaxed">
                        <MathText text={selectedShortcut.conventionalMethod} />
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-1.5">
                      <h4 className="text-xs font-bold text-[#2563EB] uppercase tracking-wide flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Shortcut Technique
                      </h4>
                      <p className="text-sm text-[#102A43] font-medium leading-relaxed">
                        <MathText text={selectedShortcut.shortcutTechnique} />
                      </p>
                    </div>
                  </div>

                  {/* 5. Formula / Principle */}
                  <div className="p-4 rounded-xl bg-[#102A43] text-white space-y-1">
                    <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wider">
                      Formula / Core Principle
                    </p>
                    <div className="text-sm sm:text-base font-medium">
                      <MathText text={selectedShortcut.formulaOrPrinciple} />
                    </div>
                  </div>

                  {/* 6. Step-by-Step Explanation */}
                  <div className="space-y-1.5">
                    <h4 className="font-display text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Step-by-Step Explanation
                    </h4>
                    <p className="text-sm text-[#172B4D] leading-relaxed">
                      <MathText text={selectedShortcut.stepByStepExplanation} />
                    </p>
                  </div>

                  {/* 7. Solved Example */}
                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                    <h4 className="text-xs font-bold text-[#16A34A] uppercase tracking-wide">
                      Solved Example
                    </h4>
                    <p className="text-sm text-[#172B4D] leading-relaxed">
                      <MathText text={selectedShortcut.solvedExample} />
                    </p>
                  </div>

                  {/* 8. Three Practice Questions */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-[#102A43] uppercase tracking-wide">
                        Practice Questions ({selectedShortcut.practiceQuestions.length})
                      </h4>
                      {selectedShortcut.practiceTotal > 0 && (
                        <span className="font-mono text-xs font-semibold text-[#16A34A] tabular-nums">
                          Saved Score: {selectedShortcut.practiceScore}/
                          {selectedShortcut.practiceTotal}
                        </span>
                      )}
                    </div>

                    {selectedShortcut.practiceQuestions.map((pq, qIdx) => {
                      const key = `${selectedShortcut.id}-${qIdx}`;
                      const picked = shortcutAnswers[key];
                      const isRight = picked === pq.correctAnswer;
                      return (
                        <div
                          key={qIdx}
                          className="p-4 rounded-xl border border-slate-200 space-y-3"
                        >
                          <p className="text-sm font-semibold text-[#102A43]">
                            Practice {qIdx + 1}: <MathText text={pq.prompt} />
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {pq.options.map((opt) => {
                              const showCorrect = picked && opt === pq.correctAnswer;
                              const showWrong = picked === opt && opt !== pq.correctAnswer;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={Boolean(picked)}
                                  onClick={() =>
                                    handleShortcutPracticePick(selectedShortcut, qIdx, opt)
                                  }
                                  className={`text-left px-3 py-2 rounded-lg border text-xs sm:text-sm transition-colors ${
                                    showCorrect
                                      ? 'border-[#16A34A] bg-emerald-50 text-[#16A34A]'
                                      : showWrong
                                        ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                                        : 'border-slate-200 hover:bg-slate-50 text-[#172B4D]'
                                  }`}
                                >
                                  <MathText text={opt} />
                                </button>
                              );
                            })}
                          </div>
                          {picked && (
                            <div
                              className={`text-xs p-3 rounded-lg border flex items-start gap-2 ${
                                isRight
                                  ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                                  : 'bg-red-50 border-red-200 text-[#DC2626]'
                              }`}
                            >
                              {isRight ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                              )}
                              <div className="text-[#172B4D]">
                                <span className="font-semibold">
                                  {isRight ? 'Correct! ' : `Correct: ${pq.correctAnswer}. `}
                                </span>
                                <MathText text={pq.explanation} />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 9. Common Mistakes */}
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                    <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Common Mistakes to Avoid
                    </h4>
                    <p className="text-sm text-amber-950">
                      <MathText text={selectedShortcut.commonMistakes} />
                    </p>
                  </div>

                  {/* 10. When Applicable vs When Not Applicable */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-1">
                      <h4 className="text-xs font-bold text-[#16A34A] uppercase tracking-wide">
                        When Applicable
                      </h4>
                      <p className="text-sm text-[#172B4D]">
                        <MathText text={selectedShortcut.whenApplicable} />
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-red-50/50 border border-red-200 space-y-1">
                      <h4 className="text-xs font-bold text-[#DC2626] uppercase tracking-wide">
                        When Not Applicable
                      </h4>
                      <p className="text-sm text-[#172B4D]">
                        <MathText text={selectedShortcut.whenNotApplicable} />
                      </p>
                    </div>
                  </div>
                </article>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── SECTION C: EXAM MODE ───────────────────────────────────────── */}
      {activeMode === 'exams' && (
        <div className="space-y-6">
          {/* Strict Exam Integrity Banner */}
          <div className="bg-[#102A43] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Strict Examination Simulation Mode
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  During active examinations, zero hints, shortcuts, or explanations are displayed. Complete your submission to unlock detailed pathway-isolated analytics.
                </p>
              </div>
            </div>
            <Link
              to={`/exams/configure?level=${pathway.academicLevel}&grade=${pathway.grades[0]}&category=${pathway.category}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[#102A43] bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Create Custom Test</span>
            </Link>
          </div>

          {/* Pathway Mock Tests */}
          <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#102A43]">
                  Published {pathway.shortName} Mock Tests
                </h3>
                <p className="text-xs text-slate-500">
                  Strictly scoped to {pathway.targetLearners}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'full_mock', label: 'Full Mock' },
                  { key: 'subject_wise', label: 'Subject-wise' },
                  { key: 'chapter_wise', label: 'Chapter-wise' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setExamTypeFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      examTypeFilter === f.key
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {overviewLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredExams.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-[#102A43]">
                  No mock tests published yet for {pathway.shortName}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {overview?.stats.verifiedQuestionsCount
                    ? `There are ${overview.stats.verifiedQuestionsCount} verified questions ready — launch a randomized custom test above.`
                    : 'Verified questions and official mock papers will appear here once uploaded and published by the administrator.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-[#102A43]">{ex.title}</h4>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {EXAM_TYPE_LABELS[ex.examType] || ex.examType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Grade {ex.grade} ·{' '}
                        <span className="tabular-nums">{ex.totalQuestions} Qs</span> ·{' '}
                        <span className="tabular-nums">{ex.durationMinutes} min</span> ·{' '}
                        <span className="tabular-nums">{ex.totalMarks} marks</span>
                      </p>
                    </div>
                    <Link
                      to={`/exams/instructions?examId=${ex.id}`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <span>Start Examination</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pathway-Isolated Performance Analytics */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <section className="xl:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <h3 className="font-display text-base font-bold text-[#102A43]">
                {pathway.shortName} Subject Performance
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Calculated strictly from your attempts in this pathway
              </p>

              {(overview?.subjectPerformance ?? []).length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  Complete a {pathway.shortName} examination to unlock pathway-specific analytics.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overview?.subjectPerformance}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} unit="%" />
                      <Tooltip
                        formatter={(val: unknown) => [`${val}%`, 'Accuracy']}
                        contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                      />
                      <Bar
                        dataKey="accuracy"
                        fill={pathway.accentColor}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={48}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#102A43]">
                  Pathway Weak Topics &amp; Stats
                </h3>
                <p className="text-xs text-slate-500">
                  Isolated performance breakdown
                </p>
              </div>

              {overview && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500">Published Topics</p>
                    <p className="font-mono text-lg font-semibold text-[#102A43] tabular-nums">
                      {overview.stats.publishedTopicsCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500">Verified Questions</p>
                    <p className="font-mono text-lg font-semibold text-[#102A43] tabular-nums">
                      {overview.stats.verifiedQuestionsCount}
                    </p>
                  </div>
                </div>
              )}

              {(overview?.weakTopics ?? []).length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No weak topics identified yet for {pathway.shortName}.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {overview?.weakTopics.map((wt) => (
                    <li
                      key={`${wt.subject}-${wt.topic}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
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
          </div>

          {/* Recent Pathway Results */}
          {(overview?.recentResults ?? []).length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <h3 className="font-display text-base font-bold text-[#102A43] mb-4">
                Recent {pathway.shortName} Attempts
              </h3>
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
                    {overview?.recentResults.map((r) => (
                      <tr key={r.attemptId} className="hover:bg-slate-50">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#102A43]">{r.examTitle}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(r.gradedAt).toLocaleDateString()} · Grade {r.grade}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#102A43]">
                          {r.marksObtained} / {r.totalMarks}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                          {r.accuracyPercent}%
                        </td>
                        <td className="py-3 pl-3 text-right">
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
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
};
