import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Globe,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { MathText } from '../../components/MathText';
import { authFetch } from '../../lib/firebase';
import {
  CATEGORY_LABELS,
  QUESTION_TYPE_LABELS,
  type Difficulty,
  type ExamCategory,
  type GradeValue,
  type QuestionType,
  type SubjectItem,
} from '../../types';

interface AdminQuestionRow {
  id: number;
  grade: GradeValue;
  category: ExamCategory;
  subjectId: number;
  subjectName: string;
  chapterId: number | null;
  chapterName: string | null;
  topicId: number | null;
  topic: string | null;
  questionType: QuestionType;
  difficulty: Difficulty;
  prompt: string;
  imageUrl: string | null;
  diagramCaption: string | null;
  defaultCorrectMarks: number;
  defaultIncorrectMarks: number;
  defaultUnattemptedMarks: number;
  sourceName: string | null;
  sourceYear: number | null;
  sourceEdition: string | null;
  sourcePage: string | null;
  verificationStatus: 'verified' | 'pending_review' | 'draft';
  options: Array<{ optionKey: 'A' | 'B' | 'C' | 'D'; optionText: string }>;
  answerKey: {
    correctOptionKeys: string[];
    correctNumericalAnswer: number | null;
    explanation: string | null;
  } | null;
}

interface AdminSyllabusSummary {
  id: number;
  grade: GradeValue;
  category: ExamCategory;
  title: string;
  isPublished: boolean;
}

interface SyllabusTopicOption {
  id: number;
  subjectId: number;
  name: string;
  isActive: boolean;
  isPublished: boolean;
}

const QUESTION_TYPE_KEYS = Object.keys(QUESTION_TYPE_LABELS) as QuestionType[];

export const AdminQuestionBankPage: React.FC = () => {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [syllabiList, setSyllabiList] = useState<AdminSyllabusSummary[]>([]);
  const [topicOptions, setTopicOptions] = useState<SyllabusTopicOption[]>([]);
  const [rows, setRows] = useState<AdminQuestionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterGrade, setFilterGrade] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [filterQuestionType, setFilterQuestionType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Form state
  const [grade, setGrade] = useState<GradeValue>(6);
  const [category, setCategory] = useState<ExamCategory>('dav_olympiad');
  const [subjectId, setSubjectId] = useState<number>(0);
  const [chapterId, setChapterId] = useState<string>('');
  const [topicId, setTopicId] = useState<string>('');
  const [topic, setTopic] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('single_choice');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [prompt, setPrompt] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [diagramCaption, setDiagramCaption] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOptionKeys, setCorrectOptionKeys] = useState<string[]>(['A']);
  const [correctNumericalAnswer, setCorrectNumericalAnswer] = useState('');
  const [explanation, setExplanation] = useState('');
  const [correctMarks, setCorrectMarks] = useState('4');
  const [incorrectMarks, setIncorrectMarks] = useState('-1');
  const [sourceName, setSourceName] = useState('EXAM ARENA Original Practice');
  const [sourceYear, setSourceYear] = useState('');
  const [sourceEdition, setSourceEdition] = useState('');
  const [sourcePage, setSourcePage] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<
    'verified' | 'pending_review' | 'draft'
  >('pending_review');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/curriculum')
      .then((r) => r.json())
      .then((d) => {
        const list = (d.subjects || []) as SubjectItem[];
        setSubjects(list);
        if (list.length > 0) setSubjectId(list[0].id);
      });

    authFetch('/api/admin/syllabus')
      .then((r) => (r.ok ? r.json() : { syllabi: [] }))
      .then((d) => setSyllabiList((d.syllabi || []) as AdminSyllabusSummary[]))
      .catch(() => setSyllabiList([]));
  }, []);

  // Load syllabus topics matching current form (grade, category) while modal is open
  useEffect(() => {
    if (!drawerOpen) return;
    const match = syllabiList.find((s) => s.grade === grade && s.category === category);
    if (!match) {
      setTopicOptions([]);
      return;
    }
    let active = true;
    authFetch(`/api/admin/syllabus/${match.id}`)
      .then((r) => (r.ok ? r.json() : { topics: [] }))
      .then((d) => {
        if (!active) return;
        setTopicOptions((d.topics || []) as SyllabusTopicOption[]);
      })
      .catch(() => {
        if (active) setTopicOptions([]);
      });
    return () => {
      active = false;
    };
  }, [drawerOpen, grade, category, syllabiList]);

  const loadQuestions = () => {
    const q = new URLSearchParams();
    if (filterGrade) q.set('grade', filterGrade);
    if (filterCategory) q.set('category', filterCategory);
    if (filterSubjectId) q.set('subjectId', filterSubjectId);
    if (filterDifficulty) q.set('difficulty', filterDifficulty);
    if (filterQuestionType) q.set('questionType', filterQuestionType);
    if (filterStatus) q.set('status', filterStatus);
    if (search.trim()) q.set('search', search.trim());
    setLoading(true);
    authFetch(`/api/admin/questions?${q.toString()}`)
      .then((r) => r.json())
      .then((d) => setRows(d.questions || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQuestions();
  }, [
    filterGrade,
    filterCategory,
    filterSubjectId,
    filterDifficulty,
    filterQuestionType,
    filterStatus,
    search,
  ]);

  const filterSubjectOptions = useMemo(() => {
    return subjects.filter((s) => {
      if (filterGrade && s.grade !== Number(filterGrade)) return false;
      if (filterCategory && s.category !== filterCategory) return false;
      return true;
    });
  }, [subjects, filterGrade, filterCategory]);

  const matchingSubjects = subjects.filter((s) => s.grade === grade && s.category === category);
  const activeSubject = matchingSubjects.find((s) => s.id === subjectId) ?? matchingSubjects[0];
  const topicsForActiveSubject = topicOptions.filter(
    (t) => activeSubject && t.subjectId === activeSubject.id
  );

  const openCreate = () => {
    setEditingId(null);
    const defaultGrade: GradeValue = 6;
    const defaultCategory: ExamCategory = 'dav_olympiad';
    setGrade(defaultGrade);
    setCategory(defaultCategory);
    const first =
      subjects.find((s) => s.grade === defaultGrade && s.category === defaultCategory) ??
      subjects[0];
    setSubjectId(first?.id ?? 0);
    setChapterId('');
    setTopicId('');
    setTopic('');
    setQuestionType('single_choice');
    setDifficulty('medium');
    setPrompt('');
    setImageUrl('');
    setDiagramCaption('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setCorrectOptionKeys(['A']);
    setCorrectNumericalAnswer('');
    setExplanation('');
    setCorrectMarks('4');
    setIncorrectMarks('-1');
    setSourceName('EXAM ARENA Original Practice');
    setSourceYear('');
    setSourceEdition('');
    setSourcePage('');
    setVerificationStatus('pending_review');
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminQuestionRow) => {
    setEditingId(row.id);
    setGrade(row.grade);
    setCategory(row.category);
    setSubjectId(row.subjectId);
    setChapterId(row.chapterId ? String(row.chapterId) : '');
    setTopicId(row.topicId ? String(row.topicId) : '');
    setTopic(row.topic || '');
    setQuestionType(row.questionType);
    setDifficulty(row.difficulty);
    setPrompt(row.prompt);
    setImageUrl(row.imageUrl || '');
    setDiagramCaption(row.diagramCaption || '');
    const getOpt = (k: string) => row.options.find((o) => o.optionKey === k)?.optionText || '';
    setOptA(getOpt('A'));
    setOptB(getOpt('B'));
    setOptC(getOpt('C'));
    setOptD(getOpt('D'));
    setCorrectOptionKeys(row.answerKey?.correctOptionKeys || []);
    setCorrectNumericalAnswer(
      row.answerKey?.correctNumericalAnswer !== null &&
        row.answerKey?.correctNumericalAnswer !== undefined
        ? String(row.answerKey.correctNumericalAnswer)
        : ''
    );
    setExplanation(row.answerKey?.explanation || '');
    setCorrectMarks(String(row.defaultCorrectMarks));
    setIncorrectMarks(String(row.defaultIncorrectMarks));
    setSourceName(row.sourceName || '');
    setSourceYear(row.sourceYear ? String(row.sourceYear) : '');
    setSourceEdition(row.sourceEdition || '');
    setSourcePage(row.sourcePage || '');
    setVerificationStatus(row.verificationStatus);
    setError(null);
    setDrawerOpen(true);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    form.append('image', file);
    const res = await authFetch('/api/admin/upload-image', {
      method: 'POST',
      body: form,
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'Image upload failed.');
      return;
    }
    setImageUrl(d.dataUrl);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    const payload = {
      grade,
      category,
      subjectId: activeSubject?.id ?? subjectId,
      chapterId: chapterId ? Number(chapterId) : null,
      topicId: topicId ? Number(topicId) : null,
      topic: topic.trim(),
      questionType,
      difficulty,
      prompt: prompt.trim(),
      imageUrl: imageUrl.trim(),
      diagramCaption: diagramCaption.trim(),
      defaultCorrectMarks: Number(correctMarks) || 4,
      defaultIncorrectMarks: Number(incorrectMarks) || 0,
      defaultUnattemptedMarks: 0,
      numericalTolerance: 0.01,
      sourceName: sourceName.trim(),
      sourceYear: sourceYear ? Number(sourceYear) : null,
      sourceEdition: sourceEdition.trim(),
      sourcePage: sourcePage.trim(),
      verificationStatus,
      options:
        questionType === 'numerical'
          ? []
          : [
              { optionKey: 'A', optionText: optA.trim() },
              { optionKey: 'B', optionText: optB.trim() },
              { optionKey: 'C', optionText: optC.trim() },
              { optionKey: 'D', optionText: optD.trim() },
            ].filter((o) => o.optionText.length > 0),
      correctOptionKeys: questionType === 'numerical' ? [] : correctOptionKeys,
      correctNumericalAnswer:
        questionType === 'numerical' && correctNumericalAnswer !== ''
          ? Number(correctNumericalAnswer)
          : null,
      explanation: explanation.trim(),
    };

    try {
      const url = editingId ? `/api/admin/questions/${editingId}` : '/api/admin/questions';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed.');
      setDrawerOpen(false);
      setNotice(editingId ? 'Question updated.' : 'Question added to bank.');
      loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save question.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublishStatus = async (row: AdminQuestionRow) => {
    const nextStatus = row.verificationStatus === 'verified' ? 'draft' : 'verified';
    setTogglingId(row.id);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch(`/api/admin/questions/${row.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update status.');
      setNotice(
        nextStatus === 'verified'
          ? `Question #${row.id} published (Verified).`
          : `Question #${row.id} unpublished (moved to Draft).`
      );
      loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update publication status.');
    } finally {
      setTogglingId(null);
    }
  };

  const deleteQuestion = async (id: number) => {
    setError(null);
    const res = await authFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError('Unable to delete question.');
      return;
    }
    setPendingDeleteId(null);
    setNotice(`Question #${id} deleted.`);
    loadQuestions();
  };

  return (
    <AppShell
      mode="admin"
      title="Question Bank"
      subtitle="Create, assign to syllabus topics, verify, and publish questions across all 8 types"
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Question</span>
        </button>
      }
    >
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && !drawerOpen && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-6 bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search question text or topic..."
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg sm:col-span-2 lg:col-span-2"
        />
        <select
          value={filterGrade}
          onChange={(e) => {
            setFilterGrade(e.target.value);
            setFilterSubjectId('');
          }}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Grades</option>
          <option value="6">Grade 6 (School)</option>
          <option value="9">Grade 9 (School)</option>
          <option value="11">Class 11 (Intermediate)</option>
          <option value="12">Class 12 (Intermediate)</option>
        </select>
        <select
          value={filterCategory}
          onChange={(e) => {
            setFilterCategory(e.target.value);
            setFilterSubjectId('');
          }}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Categories</option>
          <option value="dav_olympiad">DAV Olympiad</option>
          <option value="olympiad">Olympiad</option>
          <option value="jee_main">JEE Main-Style</option>
          <option value="jee_advanced">JEE Advanced-Style</option>
        </select>
        <select
          value={filterSubjectId}
          onChange={(e) => setFilterSubjectId(e.target.value)}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Subjects</option>
          {filterSubjectOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} (G{s.grade} · {CATEGORY_LABELS[s.category]})
            </option>
          ))}
        </select>
        <select
          value={filterQuestionType}
          onChange={(e) => setFilterQuestionType(e.target.value)}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Question Types</option>
          {QUESTION_TYPE_KEYS.map((qt) => (
            <option key={qt} value={qt}>
              {QUESTION_TYPE_LABELS[qt]}
            </option>
          ))}
        </select>
        <select
          value={filterDifficulty}
          onChange={(e) => setFilterDifficulty(e.target.value)}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard / Advanced</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          <option value="verified">Verified (Published)</option>
          <option value="pending_review">Pending Review</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No questions match the current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const isVerified = r.verificationStatus === 'verified';
            return (
              <div
                key={r.id}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    #{r.id} · Grade {r.grade} · {CATEGORY_LABELS[r.category]} · {r.subjectName}
                    {r.topic ? ` · ${r.topic}` : ''} · {QUESTION_TYPE_LABELS[r.questionType]} ·{' '}
                    <span className="capitalize">{r.difficulty === 'hard' ? 'Hard' : r.difficulty}</span>{' '}
                    ·{' '}
                    <span
                      className={`capitalize font-semibold ${
                        isVerified
                          ? 'text-[#16A34A]'
                          : r.verificationStatus === 'pending_review'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {r.verificationStatus.replace('_', ' ')}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={togglingId === r.id}
                      onClick={() => togglePublishStatus(r)}
                      className={`inline-flex items-center gap-1 font-medium hover:underline disabled:opacity-50 ${
                        isVerified ? 'text-slate-600' : 'text-[#16A34A]'
                      }`}
                    >
                      {isVerified ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {pendingDeleteId === r.id ? (
                      <span className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => deleteQuestion(r.id)}
                          className="text-[#DC2626] font-semibold hover:underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="text-slate-500 hover:underline"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(r.id)}
                        className="inline-flex items-center gap-1 text-[#DC2626] hover:underline font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-sm text-[#172B4D] leading-relaxed">
                  <MathText text={r.prompt} />
                </div>
                <p className="text-xs text-slate-500">
                  Marks: +{r.defaultCorrectMarks} / {r.defaultIncorrectMarks} · Answer:{' '}
                  <span className="font-mono font-semibold text-[#16A34A]">
                    {r.questionType === 'numerical'
                      ? (r.answerKey?.correctNumericalAnswer ?? '—')
                      : r.answerKey?.correctOptionKeys?.join(', ') || '—'}
                  </span>
                  {r.sourceName ? ` · Source: ${r.sourceName}` : ''}
                  {r.sourceEdition ? ` · Edition: ${r.sourceEdition}` : ''}
                  {r.sourcePage ? ` (p. ${r.sourcePage})` : ''}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Form */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                {editingId ? `Edit Question #${editingId}` : 'Add Question to Bank'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Grade</label>
                  <select
                    value={grade}
                    onChange={(e) => {
                      const nextGrade = Number(e.target.value) as GradeValue;
                      setGrade(nextGrade);
                      setTopicId('');
                      setChapterId('');
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={6}>Grade 6</option>
                    <option value={9}>Grade 9</option>
                    <option value={11}>Class 11</option>
                    <option value={12}>Class 12</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as ExamCategory);
                      setTopicId('');
                      setChapterId('');
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="dav_olympiad">DAV Olympiad</option>
                    <option value="olympiad">Olympiad</option>
                    <option value="jee_main">JEE Main-Style</option>
                    <option value="jee_advanced">JEE Advanced-Style</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
                  <select
                    value={activeSubject?.id ?? subjectId}
                    onChange={(e) => {
                      setSubjectId(Number(e.target.value));
                      setChapterId('');
                      setTopicId('');
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(matchingSubjects.length > 0 ? matchingSubjects : subjects).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Syllabus Topic
                  </label>
                  <select
                    value={topicId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTopicId(val);
                      const picked = topicsForActiveSubject.find((t) => String(t.id) === val);
                      if (picked && !topic.trim()) setTopic(picked.name);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Unassigned</option>
                    {topicsForActiveSubject.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.isPublished && t.isActive ? '' : ' (Draft)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Question Type
                  </label>
                  <select
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {QUESTION_TYPE_KEYS.map((qt) => (
                      <option key={qt} value={qt}>
                        {QUESTION_TYPE_LABELS[qt]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard / Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Correct Marks
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={correctMarks}
                    onChange={(e) => setCorrectMarks(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Negative Marks
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={incorrectMarks}
                    onChange={(e) => setIncorrectMarks(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Question Prompt (supports LaTeX with $...$ or $$...$$)
                </label>
                <textarea
                  required
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Enter question text..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {prompt.trim() && (
                  <div className="mt-2 p-3 rounded-lg bg-[#F4F7FB] border border-slate-200 text-sm">
                    <span className="text-[11px] text-slate-500 block mb-1">
                      Live KaTeX Preview
                    </span>
                    <MathText text={prompt} />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#102A43] bg-[#F4F7FB] border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100">
                  <ImagePlus className="w-4 h-4" />
                  <span>Upload Diagram</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-xs text-[#DC2626] hover:underline"
                  >
                    Remove image
                  </button>
                )}
                <input
                  type="text"
                  value={diagramCaption}
                  onChange={(e) => setDiagramCaption(e.target.value)}
                  placeholder="Optional diagram caption"
                  className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              {questionType === 'numerical' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Correct Numerical Answer
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={correctNumericalAnswer}
                    onChange={(e) => setCorrectNumericalAnswer(e.target.value)}
                    className="w-full max-w-xs px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-slate-600">
                    Answer Options (select correct{' '}
                    {questionType === 'multiple_choice' ? 'options' : 'option'})
                  </p>
                  {([
                    ['A', optA, setOptA],
                    ['B', optB, setOptB],
                    ['C', optC, setOptC],
                    ['D', optD, setOptD],
                  ] as const).map(([key, val, setter]) => {
                    const checked = correctOptionKeys.includes(key);
                    return (
                      <div key={key} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (questionType === 'multiple_choice') {
                              setCorrectOptionKeys((prev) =>
                                prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
                              );
                            } else {
                              setCorrectOptionKeys([key]);
                            }
                          }}
                          className={`w-9 h-9 rounded-lg font-mono text-xs font-bold border shrink-0 ${
                            checked
                              ? 'bg-[#16A34A] border-[#16A34A] text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {key}
                        </button>
                        <input
                          type="text"
                          required={key === 'A' || key === 'B'}
                          value={val}
                          onChange={(e) => setter(e.target.value)}
                          placeholder={`Option ${key}`}
                          className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Detailed Explanation (supports LaTeX)
                </label>
                <textarea
                  rows={2}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Chapter (optional)
                  </label>
                  <select
                    value={chapterId}
                    onChange={(e) => setChapterId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">General</option>
                    {(activeSubject?.chapters ?? []).map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Topic Label
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Algebra"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Publication Status
                  </label>
                  <select
                    value={verificationStatus}
                    onChange={(e) =>
                      setVerificationStatus(
                        e.target.value as 'verified' | 'pending_review' | 'draft'
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="verified">Verified (Published)</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Source Attribution
                  </label>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    placeholder="EXAM ARENA Original Practice"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Source Edition (e.g. Prajya GK)
                  </label>
                  <input
                    type="text"
                    value={sourceEdition}
                    onChange={(e) => setSourceEdition(e.target.value)}
                    placeholder="Prajya Magazine — June 2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Page Reference
                  </label>
                  <input
                    type="text"
                    value={sourcePage}
                    onChange={(e) => setSourcePage(e.target.value)}
                    placeholder="e.g. 14"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
