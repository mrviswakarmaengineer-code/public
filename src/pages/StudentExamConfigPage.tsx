import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  PlayCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MonitoringNotice } from '../components/MonitoringNotice';
import { authFetch } from '../lib/firebase';
import {
  CATEGORY_LABELS,
  type AcademicLevel,
  type CustomExamSummary,
  type DifficultyFilter,
  type ExamCategory,
  type GradeValue,
  type PublishedPathway,
} from '../types';

export const StudentExamConfigPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialLevel: AcademicLevel =
    searchParams.get('level') === 'intermediate' ? 'intermediate' : 'school';

  const [pathways, setPathways] = useState<PublishedPathway[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 7-step configuration state (+ Summary at step 8)
  const [step, setStep] = useState<number>(1);
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(initialLevel);
  const [grade, setGrade] = useState<GradeValue | null>(null);
  const [category, setCategory] = useState<ExamCategory | null>(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<number[]>([]);
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyFilter>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(1);

  // Summary screen state
  const [summary, setSummary] = useState<CustomExamSummary | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/syllabus/published')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Unable to load published syllabus.');
        return d;
      })
      .then((d) => {
        if (!active) return;
        const list = (d.pathways || []) as PublishedPathway[];
        setPathways(list);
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
  }, []);

  const gradesForLevel = useMemo(() => {
    const set = new Set<GradeValue>();
    pathways.filter((p) => p.academicLevel === academicLevel).forEach((p) => set.add(p.grade));
    return Array.from(set).sort((a, b) => a - b);
  }, [pathways, academicLevel]);

  const categoriesForGrade = useMemo(() => {
    if (!grade) return [];
    return pathways.filter((p) => p.academicLevel === academicLevel && p.grade === grade);
  }, [pathways, academicLevel, grade]);

  const activePathway = useMemo(() => {
    if (!grade || !category) return null;
    return (
      pathways.find(
        (p) => p.academicLevel === academicLevel && p.grade === grade && p.category === category
      ) ?? null
    );
  }, [pathways, academicLevel, grade, category]);

  const selectedSubjects = useMemo(() => {
    if (!activePathway) return [];
    return activePathway.subjects.filter((s) => selectedSubjectIds.includes(s.id));
  }, [activePathway, selectedSubjectIds]);

  const availableTopics = useMemo(() => {
    return selectedSubjects.flatMap((s) =>
      s.topics.map((t) => ({
        ...t,
        subjectName: s.name,
      }))
    );
  }, [selectedSubjects]);

  const selectedTopicsPoolByDifficulty = useMemo(() => {
    const totals = { mixed: 0, easy: 0, medium: 0, hard: 0 };
    for (const t of availableTopics) {
      if (!selectedTopicIds.includes(t.id)) continue;
      totals.mixed += t.availableVerifiedQuestions;
      if (t.availableByDifficulty) {
        totals.easy += t.availableByDifficulty.easy;
        totals.medium += t.availableByDifficulty.medium;
        totals.hard += t.availableByDifficulty.hard;
      } else {
        totals.medium += t.availableVerifiedQuestions;
      }
    }
    return totals;
  }, [availableTopics, selectedTopicIds]);

  const availableQuestionPool = selectedTopicsPoolByDifficulty[selectedDifficulty];

  const minAllowed = activePathway?.config.minQuestionCount ?? 1;
  const maxConfigAllowed = activePathway?.config.maxQuestionCount ?? 50;
  const maxAllowed = Math.min(maxConfigAllowed, availableQuestionPool);

  const toggleSubject = (id: number) => {
    setError(null);
    setSummary(null);
    setSelectedSubjectIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      // Remove topics that belong to deselected subjects
      const validIds = new Set(
        (activePathway?.subjects ?? [])
          .filter((s) => next.includes(s.id))
          .flatMap((s) => s.topics.map((t) => t.id))
      );
      setSelectedTopicIds((old) => old.filter((tid) => validIds.has(tid)));
      return next;
    });
  };

  const toggleTopic = (id: number) => {
    setError(null);
    setSummary(null);
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllTopicsWithQuestions = () => {
    const ids = availableTopics
      .filter((t) => t.availableVerifiedQuestions > 0)
      .map((t) => t.id);
    setSelectedTopicIds(ids);
    setError(null);
  };

  const goToStep6 = () => {
    if (selectedTopicIds.length === 0) {
      setError('Select at least one published topic to continue.');
      return;
    }
    setError(null);
    // Reset to mixed if previously selected difficulty has 0 questions for the new topic set
    if (
      selectedDifficulty !== 'mixed' &&
      selectedTopicsPoolByDifficulty[selectedDifficulty] === 0
    ) {
      setSelectedDifficulty('mixed');
    }
    setStep(6);
  };

  const goToStep7 = () => {
    const pool = selectedTopicsPoolByDifficulty[selectedDifficulty];
    if (pool === 0) {
      setError(
        'No verified questions are available for the selected difficulty. Choose another difficulty or go back to select more topics.'
      );
      return;
    }
    setError(null);
    const desired = activePathway?.config.defaultQuestionCount ?? 5;
    setQuestionCount(Math.max(minAllowed, Math.min(desired, pool, maxConfigAllowed)));
    setStep(7);
  };

  const loadSummary = async () => {
    if (!activePathway) return;
    if (availableQuestionPool === 0) {
      setError('No verified questions are available for the selected topics and difficulty yet.');
      return;
    }
    if (questionCount > availableQuestionPool) {
      setError(
        `Only ${availableQuestionPool} verified question(s) are available. Please select ${availableQuestionPool} or fewer, or adjust your topics/difficulty.`
      );
      return;
    }
    if (questionCount < minAllowed) {
      setError(`Minimum allowed questions for this exam is ${minAllowed}.`);
      return;
    }

    setPreviewBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/syllabus/preview-exam', {
        method: 'POST',
        body: JSON.stringify({
          academicLevel,
          grade: activePathway.grade,
          category: activePathway.category,
          subjectIds: selectedSubjectIds,
          topicIds: selectedTopicIds,
          difficulty: selectedDifficulty,
          questionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not calculate examination summary.');
      setSummary(data.summary);
      setStep(8);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed.');
    } finally {
      setPreviewBusy(false);
    }
  };

  const startCustomExam = async () => {
    if (!summary || !activePathway) return;
    setStarting(true);
    setError(null);
    try {
      const res = await authFetch('/api/syllabus/generate-exam', {
        method: 'POST',
        body: JSON.stringify({
          academicLevel,
          grade: activePathway.grade,
          category: activePathway.category,
          subjectIds: selectedSubjectIds,
          topicIds: selectedTopicIds,
          difficulty: selectedDifficulty,
          questionCount: summary.totalQuestions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start examination.');
      navigate(`/exam/${data.attemptId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start examination.');
    } finally {
      setStarting(false);
    }
  };

  const DIFFICULTY_OPTIONS: Array<{
    key: DifficultyFilter;
    label: string;
    desc: string;
  }> = [
    {
      key: 'mixed',
      label: 'Mixed Difficulty',
      desc: 'Balanced mix across Easy, Medium, and Hard questions available for your topics.',
    },
    {
      key: 'easy',
      label: 'Easy',
      desc: 'Basic concepts and direct applications.',
    },
    {
      key: 'medium',
      label: 'Medium',
      desc: 'Conceptual understanding and application-based questions.',
    },
    {
      key: 'hard',
      label: 'Hard / Advanced',
      desc: 'Higher-order thinking, analytical reasoning, and multi-step problems.',
    },
  ];

  const DIFFICULTY_LABELS: Record<DifficultyFilter, string> = {
    mixed: 'Mixed',
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard / Advanced',
  };

  const STEP_LABELS = [
    'Level',
    'Grade',
    'Category',
    'Subjects',
    'Topics',
    'Difficulty',
    'Questions',
    'Summary',
  ];

  return (
    <AppShell
      mode="student"
      title="Create Custom Examination"
      subtitle="Build a practice test from published syllabus topics and verified questions"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Progress Stepper */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 overflow-x-auto">
          <div className="flex items-center justify-between gap-2 min-w-[580px]">
            {STEP_LABELS.map((label, idx) => {
              const sNum = idx + 1;
              const active = step === sNum;
              const done = step > sNum;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={sNum > step}
                  onClick={() => {
                    if (sNum <= step) {
                      setError(null);
                      setStep(sNum);
                    }
                  }}
                  className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'text-[#2563EB] font-semibold'
                      : done
                        ? 'text-[#16A34A]'
                        : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-mono font-semibold ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : done
                          ? 'bg-emerald-100 text-[#16A34A]'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {done ? '✓' : sNum}
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
            {/* Step 1: Academic Level */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 1: Select Academic Level
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Choose whether you are preparing at School or Intermediate level.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      {
                        key: 'school' as const,
                        title: 'School Level',
                        desc: 'Grade 6 and Grade 9 Olympiad pathways (DAV Olympiad and other Olympiads).',
                      },
                      {
                        key: 'intermediate' as const,
                        title: 'Intermediate Level',
                        desc: 'Class 11 and Class 12 JEE Main and JEE Advanced pathways.',
                      },
                    ]
                  ).map((item) => {
                    const count = pathways.filter((p) => p.academicLevel === item.key).length;
                    const selected = academicLevel === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setAcademicLevel(item.key);
                          setGrade(null);
                          setCategory(null);
                          setSelectedSubjectIds([]);
                          setSelectedTopicIds([]);
                          setSummary(null);
                          setError(null);
                        }}
                        className={`text-left p-5 rounded-xl border transition-colors space-y-2 ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-display text-lg font-bold text-[#102A43]">{item.title}</p>
                        <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                        <p className="text-xs text-slate-500 pt-1">
                          {count > 0
                            ? `${count} published pathway(s) available`
                            : 'No syllabus published yet'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (gradesForLevel.length === 0) {
                        setError(
                          `No ${academicLevel} syllabus is published yet. Ask your administrator to publish a syllabus for this level.`
                        );
                        return;
                      }
                      setError(null);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Grade / Class */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 2: Select {academicLevel === 'intermediate' ? 'Class' : 'Grade'}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Only grades with an administrator-published syllabus are available.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {gradesForLevel.map((g) => {
                    const count = pathways.filter(
                      (p) => p.academicLevel === academicLevel && p.grade === g
                    ).length;
                    const selected = grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setGrade(g);
                          setCategory(null);
                          setSelectedSubjectIds([]);
                          setSelectedTopicIds([]);
                          setError(null);
                        }}
                        className={`text-left p-5 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-display text-xl font-bold text-[#102A43]">
                          {academicLevel === 'intermediate' ? `Class ${g}` : `Grade ${g}`}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {count} published examination categor{count === 1 ? 'y' : 'ies'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!grade}
                    onClick={() => {
                      setError(null);
                      setStep(3);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Examination Category */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 3: Select Examination Category
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Choose a published examination pathway for{' '}
                    {academicLevel === 'intermediate' ? `Class ${grade}` : `Grade ${grade}`}.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categoriesForGrade.map((p) => {
                    const totalQ = p.subjects.reduce((acc, s) => acc + s.availableVerifiedQuestions, 0);
                    const selected = category === p.category;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setCategory(p.category);
                          setSelectedSubjectIds([]);
                          setSelectedTopicIds([]);
                          setError(null);
                        }}
                        className={`text-left p-5 rounded-xl border transition-colors space-y-2 ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-display text-base font-bold text-[#102A43]">
                          {CATEGORY_LABELS[p.category]}
                        </p>
                        <p className="text-xs text-slate-600">
                          {p.subjects.map((s) => s.name).join(' · ')}
                        </p>
                        <p className="text-xs font-medium text-[#16A34A] tabular-nums pt-1">
                          {totalQ} verified question{totalQ === 1 ? '' : 's'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!category}
                    onClick={() => {
                      setError(null);
                      setStep(4);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Subjects */}
            {step === 4 && activePathway && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 4: Select One or More Subjects
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {activePathway.title} — choose the subjects to include.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activePathway.subjects.map((sub) => {
                    const checked = selectedSubjectIds.includes(sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => toggleSubject(sub.id)}
                        className={`text-left p-5 rounded-xl border transition-colors space-y-1.5 ${
                          checked
                            ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[#102A43]">
                            {sub.name}
                          </span>
                          {checked && <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {sub.topics.length} published topic{sub.topics.length === 1 ? '' : 's'} ·{' '}
                          {sub.availableVerifiedQuestions} verified Qs
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedSubjectIds.length === 0}
                    onClick={() => {
                      setError(null);
                      setStep(5);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: Published Chapters / Topics */}
            {step === 5 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#102A43]">
                      Step 5: Select Chapters &amp; Topics
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Only published active topics are shown along with the exact number of verified questions available.
                    </p>
                  </div>
                  {availableTopics.some((t) => t.availableVerifiedQuestions > 0) && (
                    <button
                      type="button"
                      onClick={selectAllTopicsWithQuestions}
                      className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                    >
                      Select all with questions
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {selectedSubjects.map((sub) => (
                    <div key={sub.id} className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#102A43]">
                        {sub.name}
                      </div>
                      {sub.topics.length === 0 ? (
                        <p className="px-4 py-4 text-xs text-slate-500">
                          No published topics under {sub.name} yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {sub.topics.map((t) => {
                            const checked = selectedTopicIds.includes(t.id);
                            const empty = t.availableVerifiedQuestions === 0;
                            return (
                              <label
                                key={t.id}
                                className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer ${
                                  empty ? 'opacity-65 bg-slate-50/40' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleTopic(t.id)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                                  />
                                  <span className="text-sm font-medium text-[#102A43] truncate">
                                    {t.name}
                                  </span>
                                </div>
                                <div className="text-right shrink-0">
                                  <span
                                    className={`text-xs font-mono tabular-nums block ${
                                      empty ? 'text-slate-400' : 'text-[#16A34A] font-medium'
                                    }`}
                                  >
                                    {t.availableVerifiedQuestions} verified Qs
                                  </span>
                                  {!empty && t.availableByDifficulty && (
                                    <span className="text-[11px] font-mono tabular-nums text-slate-400 block">
                                      E:{t.availableByDifficulty.easy} · M:
                                      {t.availableByDifficulty.medium} · H:
                                      {t.availableByDifficulty.hard}
                                    </span>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-lg bg-[#F4F7FB] border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Selected topics:{' '}
                    <strong className="text-[#102A43]">{selectedTopicIds.length}</strong>
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    Available verified questions:{' '}
                    <strong
                      className={
                        selectedTopicsPoolByDifficulty.mixed > 0
                          ? 'text-[#16A34A]'
                          : 'text-[#DC2626]'
                      }
                    >
                      {selectedTopicsPoolByDifficulty.mixed}
                    </strong>
                  </span>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedTopicIds.length === 0}
                    onClick={goToStep6}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 6: Difficulty */}
            {step === 6 && activePathway && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 6: Select Difficulty Level
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Counts reflect only verified published questions available in your selected topics.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const count = selectedTopicsPoolByDifficulty[opt.key];
                    const disabled = count === 0;
                    const selected = selectedDifficulty === opt.key && !disabled;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedDifficulty(opt.key);
                          setSummary(null);
                          setError(null);
                        }}
                        className={`text-left p-5 rounded-xl border transition-colors space-y-1.5 ${
                          disabled
                            ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                            : selected
                              ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]'
                              : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[#102A43]">
                            {opt.label}
                          </span>
                          <span
                            className={`text-xs font-mono tabular-nums font-semibold ${
                              disabled ? 'text-slate-400' : 'text-[#16A34A]'
                            }`}
                          >
                            {count} Q{count === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedTopicsPoolByDifficulty[selectedDifficulty] === 0}
                    onClick={goToStep7}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 7: Question Count */}
            {step === 7 && activePathway && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#102A43]">
                    Step 7: Choose Number of Questions
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Difficulty: <strong className="text-[#102A43]">{DIFFICULTY_LABELS[selectedDifficulty]}</strong>. Duration and marks are calculated automatically using administrator rules.
                  </p>
                </div>

                {availableQuestionPool === 0 ? (
                  <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-2">
                    <p className="font-semibold">No verified questions available</p>
                    <p>
                      The topics and difficulty you selected currently have 0 verified questions in the Question Bank. Go back and select a different difficulty or additional topics.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-w-md">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Allowed range</span>
                      <span className="font-mono font-semibold text-[#102A43] tabular-nums">
                        {minAllowed} – {maxAllowed} questions
                      </span>
                    </div>

                    <input
                      type="number"
                      min={minAllowed}
                      max={Math.max(minAllowed, maxAllowed)}
                      value={questionCount}
                      onChange={(e) => {
                        setError(null);
                        setQuestionCount(Number(e.target.value));
                      }}
                      className="w-full px-4 py-3 text-lg font-mono font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                    />

                    {availableQuestionPool < maxConfigAllowed && (
                      <p className="text-xs text-slate-500">
                        Note: Only <strong>{availableQuestionPool}</strong> verified question(s) are currently available for your selected topics and difficulty (admin maximum is {maxConfigAllowed}).
                      </p>
                    )}

                    {questionCount > availableQuestionPool && (
                      <p className="text-xs font-medium text-[#DC2626]">
                        You requested {questionCount} questions, but only {availableQuestionPool} verified question(s) are available. Lower your count or go back to adjust topics/difficulty.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102A43]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      previewBusy ||
                      availableQuestionPool === 0 ||
                      questionCount < minAllowed ||
                      questionCount > maxAllowed
                    }
                    onClick={loadSummary}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <span>{previewBusy ? 'Calculating...' : 'Review Summary'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Summary Screen */}
            {step === 8 && summary && (
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#2563EB] uppercase tracking-wide">
                    Examination Summary
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#102A43] mt-1">
                    {summary.examName}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 capitalize">
                    {summary.academicLevel} Level ·{' '}
                    {summary.academicLevel === 'intermediate'
                      ? `Class ${summary.grade}`
                      : `Grade ${summary.grade}`}{' '}
                    · {CATEGORY_LABELS[summary.category]} · {DIFFICULTY_LABELS[selectedDifficulty]}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200">
                    <p className="text-xs text-slate-500">Total Questions</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] tabular-nums mt-1">
                      {summary.totalQuestions}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200">
                    <p className="text-xs text-slate-500">Total Marks</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] tabular-nums mt-1">
                      {summary.totalMarks}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200">
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Duration</span>
                    </p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] tabular-nums mt-1">
                      {summary.durationMinutes} min
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200">
                    <p className="text-xs text-slate-500">Marking Rules</p>
                    <p className="font-mono text-xl font-bold text-[#102A43] tabular-nums mt-1">
                      +{summary.correctMarks} / {summary.incorrectMarks}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-[#172B4D]">
                  <p>
                    <strong className="text-[#102A43]">Selected Subjects:</strong>{' '}
                    {summary.selectedSubjects.join(', ')}
                  </p>
                  <p>
                    <strong className="text-[#102A43]">Negative Marking:</strong> Correct answer awards{' '}
                    <strong>+{summary.correctMarks}</strong> mark(s), incorrect answer applies{' '}
                    <strong>{summary.incorrectMarks}</strong> mark(s), and unattempted questions earn{' '}
                    <strong>{summary.unattemptedMarks}</strong> mark(s).
                  </p>
                  <p>
                    <strong className="text-[#102A43]">Duration Calculation:</strong>{' '}
                    {summary.durationOverrideApplied
                      ? `Administrator duration override applied (${summary.durationMinutes} minutes). Auto-calculated time was ${summary.calculatedMinutes} minutes.`
                      : `Automatically calculated from question timings (${Math.floor(summary.calculatedSeconds / 60)}m ${summary.calculatedSeconds % 60}s, rounded to ${summary.durationMinutes} minutes).`}
                  </p>
                  <p className="text-xs text-slate-500">
                    Difficulty mix selected: {summary.difficultyBreakdown.easy} Easy ·{' '}
                    {summary.difficultyBreakdown.medium} Medium · {summary.difficultyBreakdown.hard} Hard
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#102A43]">
                    Selected Topics ({summary.selectedTopics.length})
                  </div>
                  <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {summary.selectedTopics.map((t) => (
                      <div key={t.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                        <span className="text-[#102A43] font-medium">
                          {t.name}{' '}
                          <span className="text-slate-500 font-normal">({t.subjectName})</span>
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {t.allocatedQuestions} Q{t.allocatedQuestions === 1 ? '' : 's'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <MonitoringNotice />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => setStep(5)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-[#102A43] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Edit Selection</span>
                  </button>
                  <button
                    type="button"
                    disabled={starting}
                    onClick={startCustomExam}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>{starting ? 'Starting Examination...' : 'Start Examination'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
