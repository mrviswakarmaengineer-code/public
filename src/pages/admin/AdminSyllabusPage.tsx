import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  Link2,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { authFetch } from '../../lib/firebase';
import {
  CATEGORY_LABELS,
  type AcademicLevel,
  type ExamCategory,
  type ExamConfigValues,
  type GradeValue,
} from '../../types';

interface SyllabusSummaryRow {
  id: number;
  academicLevel: AcademicLevel;
  grade: GradeValue;
  category: ExamCategory;
  title: string;
  version: string;
  description: string | null;
  sourceNote: string | null;
  isPublished: boolean;
  topicCount: number;
  activeTopicCount: number;
  publishedTopicCount: number;
  verifiedQuestions: number;
  totalLinkedQuestions: number;
}

interface SyllabusSubjectRow {
  id: number;
  name: string;
  code: string;
  chapters: Array<{ id: number; name: string }>;
}

interface SyllabusTopicRow {
  id: number;
  syllabusId: number;
  subjectId: number;
  chapterId: number | null;
  name: string;
  description: string | null;
  timePerQuestionSeconds: number | null;
  displayOrder: number;
  isActive: boolean;
  isPublished: boolean;
  verifiedQuestionCount: number;
  totalQuestionCount: number;
}

interface CandidateQuestion {
  id: number;
  subjectId: number;
  grade: number;
  category: string;
  topicId: number | null;
  topic: string | null;
  difficulty: string;
  questionType: string;
  verificationStatus: string;
  prompt: string;
}

const DEFAULT_CONFIG: ExamConfigValues = {
  scopeKey: 'default',
  defaultTimePerQuestionSeconds: 90,
  subjectTimeAllocations: {
    Physics: 120,
    Chemistry: 90,
    Mathematics: 150,
    Science: 90,
    'Logical Reasoning': 90,
  },
  questionTypeTimeAllocations: {
    single_choice: 90,
    multiple_choice: 150,
    numerical: 180,
  },
  defaultQuestionCount: 6,
  minQuestionCount: 1,
  maxQuestionCount: 50,
  defaultCorrectMarks: 4,
  defaultIncorrectMarks: -1,
  defaultUnattemptedMarks: 0,
  durationOverrideMinutes: null,
  difficultyDistribution: { easy: 30, medium: 50, hard: 20 },
};

export const AdminSyllabusPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const initialTab = params.get('tab') === 'settings' ? 'settings' : 'syllabus';
  const [tab, setTab] = useState<'syllabus' | 'settings'>(initialTab);

  // Syllabus list & detail
  const [syllabiList, setSyllabiList] = useState<SyllabusSummaryRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeSyllabus, setActiveSyllabus] = useState<SyllabusSummaryRow | null>(null);
  const [subjects, setSubjects] = useState<SyllabusSubjectRow[]>([]);
  const [topics, setTopics] = useState<SyllabusTopicRow[]>([]);
  const [candidateQuestions, setCandidateQuestions] = useState<CandidateQuestion[]>([]);

  // Feedback
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Topic modal
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SyllabusTopicRow | null>(null);
  const [tSubjectId, setTSubjectId] = useState<number>(0);
  const [tChapterId, setTChapterId] = useState<string>('');
  const [tName, setTName] = useState('');
  const [tDescription, setTDescription] = useState('');
  const [tTimeSec, setTTimeSec] = useState('');
  const [tIsActive, setTIsActive] = useState(true);
  const [tIsPublished, setTIsPublished] = useState(false);

  // Assign questions modal
  const [assignTopic, setAssignTopic] = useState<SyllabusTopicRow | null>(null);
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);

  // Bulk import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  // Exam Settings tab state
  const [configs, setConfigs] = useState<ExamConfigValues[]>([]);
  const [configScope, setConfigScope] = useState('default');
  const [cfgForm, setCfgForm] = useState<ExamConfigValues>(DEFAULT_CONFIG);
  const [newSubjectKey, setNewSubjectKey] = useState('');
  const [newSubjectSec, setNewSubjectSec] = useState('90');

  const switchTab = (next: 'syllabus' | 'settings') => {
    setTab(next);
    setParams(next === 'settings' ? { tab: 'settings' } : {}, { replace: true });
    setError(null);
    setNotice(null);
  };

  const loadSyllabiList = async (preserveId?: number | null) => {
    const res = await authFetch('/api/admin/syllabus');
    if (!res.ok) throw new Error('Unable to load syllabus list.');
    const data = await res.json();
    const list = (data.syllabi || []) as SyllabusSummaryRow[];
    setSyllabiList(list);
    const nextId = preserveId ?? selectedId ?? list[0]?.id ?? null;
    if (nextId && list.some((s) => s.id === nextId)) {
      setSelectedId(nextId);
    } else if (list.length > 0) {
      setSelectedId(list[0].id);
    }
  };

  const loadSyllabusDetail = async (id: number) => {
    setDetailLoading(true);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/syllabus/${id}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Unable to load syllabus details.');
      setActiveSyllabus(d.syllabus);
      setSubjects(d.subjects || []);
      setTopics(d.topics || []);
      setCandidateQuestions(d.candidateQuestions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed.');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadConfigs = async () => {
    const res = await authFetch('/api/admin/exam-config');
    if (!res.ok) return;
    const d = await res.json();
    const list = (d.configs || []) as ExamConfigValues[];
    setConfigs(list);
    const current = list.find((c) => c.scopeKey === configScope) ?? list.find((c) => c.scopeKey === 'default');
    if (current) {
      setCfgForm({ ...DEFAULT_CONFIG, ...current, scopeKey: configScope });
    }
  };

  useEffect(() => {
    loadSyllabiList().catch((e) => setError(e.message));
    loadConfigs();
  }, []);

  useEffect(() => {
    if (selectedId) loadSyllabusDetail(selectedId);
  }, [selectedId]);

  useEffect(() => {
    const existing = configs.find((c) => c.scopeKey === configScope);
    if (existing) {
      setCfgForm({ ...DEFAULT_CONFIG, ...existing });
    } else {
      const fallback = configs.find((c) => c.scopeKey === 'default') ?? DEFAULT_CONFIG;
      setCfgForm({
        ...DEFAULT_CONFIG,
        ...fallback,
        id: undefined,
        scopeKey: configScope,
      });
    }
  }, [configScope, configs]);

  const togglePublishSyllabus = async () => {
    if (!activeSyllabus) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch(`/api/admin/syllabus/${activeSyllabus.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !activeSyllabus.isPublished }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to update status.');
      setNotice(
        d.syllabus.isPublished
          ? 'Syllabus published. Published active topics are now visible to students.'
          : 'Syllabus unpublished and hidden from students.'
      );
      await loadSyllabiList(activeSyllabus.id);
      await loadSyllabusDetail(activeSyllabus.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const openAddTopic = (subjectId?: number) => {
    setEditingTopic(null);
    setTSubjectId(subjectId ?? subjects[0]?.id ?? 0);
    setTChapterId('');
    setTName('');
    setTDescription('');
    setTTimeSec('');
    setTIsActive(true);
    setTIsPublished(false);
    setError(null);
    setTopicModalOpen(true);
  };

  const openEditTopic = (t: SyllabusTopicRow) => {
    setEditingTopic(t);
    setTSubjectId(t.subjectId);
    setTChapterId(t.chapterId ? String(t.chapterId) : '');
    setTName(t.name);
    setTDescription(t.description || '');
    setTTimeSec(t.timePerQuestionSeconds ? String(t.timePerQuestionSeconds) : '');
    setTIsActive(t.isActive);
    setTIsPublished(t.isPublished);
    setError(null);
    setTopicModalOpen(true);
  };

  const saveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const payload = {
      subjectId: tSubjectId,
      chapterId: tChapterId ? Number(tChapterId) : null,
      name: tName.trim(),
      description: tDescription.trim(),
      timePerQuestionSeconds: tTimeSec.trim() ? Number(tTimeSec) : null,
      isActive: tIsActive,
      isPublished: tIsPublished,
    };
    try {
      const url = editingTopic
        ? `/api/admin/syllabus/topics/${editingTopic.id}`
        : `/api/admin/syllabus/${selectedId}/topics`;
      const method = editingTopic ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not save topic.');
      setTopicModalOpen(false);
      setNotice(editingTopic ? 'Topic updated.' : 'Topic added.');
      await loadSyllabusDetail(selectedId);
      await loadSyllabiList(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleTopicFlag = async (t: SyllabusTopicRow, field: 'isActive' | 'isPublished') => {
    if (!selectedId) return;
    setError(null);
    const res = await authFetch(`/api/admin/syllabus/topics/${t.id}`, {
      method: 'PUT',
      body: JSON.stringify({ [field]: !t[field] }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || 'Update failed.');
      return;
    }
    await loadSyllabusDetail(selectedId);
    await loadSyllabiList(selectedId);
  };

  const deleteTopic = async (t: SyllabusTopicRow) => {
    if (!selectedId) return;
    setError(null);
    setNotice(null);
    const res = await authFetch(`/api/admin/syllabus/topics/${t.id}`, { method: 'DELETE' });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error || 'Cannot delete topic.');
      return;
    }
    setNotice(`Removed topic "${t.name}".`);
    await loadSyllabusDetail(selectedId);
    await loadSyllabiList(selectedId);
  };

  const openAssignQuestions = (t: SyllabusTopicRow) => {
    setAssignTopic(t);
    setSelectedQIds(candidateQuestions.filter((q) => q.topicId === t.id).map((q) => q.id));
    setError(null);
  };

  const saveQuestionAssignments = async () => {
    if (!assignTopic || !selectedId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/syllabus/topics/${assignTopic.id}/assign-questions`, {
        method: 'POST',
        body: JSON.stringify({ questionIds: selectedQIds, unassignOthers: true }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Assignment failed.');
      setAssignTopic(null);
      setNotice(`Assigned ${d.assignedCount} question(s) to "${assignTopic.name}".`);
      await loadSyllabusDetail(selectedId);
      await loadSyllabiList(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign questions.');
    } finally {
      setBusy(false);
    }
  };

  const submitTopicImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile || !selectedId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append('file', importFile);
      const res = await authFetch(`/api/admin/syllabus/${selectedId}/topics/import`, {
        method: 'POST',
        body: form,
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Import failed.');
      setImportOpen(false);
      setImportFile(null);
      setNotice(d.message || 'Topics imported as Draft.');
      await loadSyllabusDetail(selectedId);
      await loadSyllabiList(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import file.');
    } finally {
      setBusy(false);
    }
  };

  const saveExamConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const linkedSyllabus =
        configScope === 'default'
          ? null
          : syllabiList.find((s) => `${s.academicLevel}:${s.grade}:${s.category}` === configScope)?.id ?? null;

      const res = await authFetch(`/api/admin/exam-config/${encodeURIComponent(configScope)}`, {
        method: 'PUT',
        body: JSON.stringify({
          syllabusId: linkedSyllabus,
          defaultTimePerQuestionSeconds: Number(cfgForm.defaultTimePerQuestionSeconds),
          subjectTimeAllocations: cfgForm.subjectTimeAllocations,
          questionTypeTimeAllocations: cfgForm.questionTypeTimeAllocations,
          defaultQuestionCount: Number(cfgForm.defaultQuestionCount),
          minQuestionCount: Number(cfgForm.minQuestionCount),
          maxQuestionCount: Number(cfgForm.maxQuestionCount),
          defaultCorrectMarks: Number(cfgForm.defaultCorrectMarks),
          defaultIncorrectMarks: Number(cfgForm.defaultIncorrectMarks),
          defaultUnattemptedMarks: Number(cfgForm.defaultUnattemptedMarks),
          durationOverrideMinutes: cfgForm.durationOverrideMinutes
            ? Number(cfgForm.durationOverrideMinutes)
            : null,
          difficultyDistribution: cfgForm.difficultyDistribution,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to save settings.');
      setNotice(`Saved examination rules for ${configScope === 'default' ? 'Global Default' : configScope}.`);
      await loadConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const addSubjectTime = () => {
    const key = newSubjectKey.trim();
    const sec = Number(newSubjectSec);
    if (!key || !Number.isFinite(sec) || sec < 10) return;
    setCfgForm((prev) => ({
      ...prev,
      subjectTimeAllocations: { ...prev.subjectTimeAllocations, [key]: Math.round(sec) },
    }));
    setNewSubjectKey('');
    setNewSubjectSec('90');
  };

  const diffSum =
    cfgForm.difficultyDistribution.easy +
    cfgForm.difficultyDistribution.medium +
    cfgForm.difficultyDistribution.hard;

  const schoolRows = syllabiList.filter((s) => s.academicLevel === 'school');
  const interRows = syllabiList.filter((s) => s.academicLevel === 'intermediate');

  return (
    <AppShell
      mode="admin"
      title="Syllabus & Exam Settings"
      subtitle="Control published pathways, syllabus topics, timing rules, and marking schemes"
      actions={
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => switchTab('syllabus')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'syllabus' ? 'bg-white text-[#102A43] shadow-sm' : 'text-slate-600 hover:text-[#102A43]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Syllabus</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'settings' ? 'bg-white text-[#102A43] shadow-sm' : 'text-slate-600 hover:text-[#102A43]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Exam Settings</span>
          </button>
        </div>
      }
    >
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'syllabus' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Pathway Selector */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  School Pathways
                </p>
                <div className="space-y-1.5">
                  {schoolRows.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                        selectedId === s.id
                          ? 'border-[#2563EB] bg-blue-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#102A43] truncate">
                          Grade {s.grade} · {CATEGORY_LABELS[s.category]}
                        </span>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            s.isPublished ? 'text-[#16A34A]' : 'text-slate-500'
                          }`}
                        >
                          {s.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {s.publishedTopicCount}/{s.topicCount} topics live · {s.verifiedQuestions} verified Qs
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Intermediate Pathways
                </p>
                <div className="space-y-1.5">
                  {interRows.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                        selectedId === s.id
                          ? 'border-[#2563EB] bg-blue-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#102A43] truncate">
                          Class {s.grade} · {CATEGORY_LABELS[s.category]}
                        </span>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            s.isPublished ? 'text-[#16A34A]' : 'text-slate-500'
                          }`}
                        >
                          {s.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {s.publishedTopicCount}/{s.topicCount} topics live · {s.verifiedQuestions} verified Qs
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Right Syllabus Detail */}
          <section className="lg:col-span-8 space-y-5">
            {detailLoading || !activeSyllabus ? (
              <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
            ) : (
              <>
                <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 capitalize">
                        {activeSyllabus.academicLevel} ·{' '}
                        {activeSyllabus.academicLevel === 'intermediate'
                          ? `Class ${activeSyllabus.grade}`
                          : `Grade ${activeSyllabus.grade}`}{' '}
                        · Version {activeSyllabus.version}
                      </p>
                      <h2 className="font-display text-xl font-bold text-[#102A43] mt-0.5">
                        {activeSyllabus.title}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1">
                        {activeSyllabus.isPublished
                          ? 'Published: students can select active published topics from this pathway.'
                          : 'Draft: hidden from students until you publish this syllabus.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={togglePublishSyllabus}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        activeSyllabus.isPublished
                          ? 'border border-slate-300 text-[#102A43] hover:bg-slate-50'
                          : 'bg-[#16A34A] text-white hover:bg-emerald-700'
                      }`}
                    >
                      {activeSyllabus.isPublished ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish Syllabus</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Publish Syllabus</span>
                        </>
                      )}
                    </button>
                  </div>

                  {activeSyllabus.sourceNote && (
                    <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      <strong>Source Note:</strong> {activeSyllabus.sourceNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openAddTopic()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Topic</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportFile(null);
                        setImportOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#102A43] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>Import Topics (CSV / Excel / JSON)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfigScope(
                          `${activeSyllabus.academicLevel}:${activeSyllabus.grade}:${activeSyllabus.category}`
                        );
                        switchTab('settings');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Configure Timing &amp; Marks</span>
                    </button>
                  </div>
                </div>

                {/* Subjects & Topics */}
                <div className="space-y-4">
                  {subjects.map((sub) => {
                    const subTopics = topics.filter((t) => t.subjectId === sub.id);
                    return (
                      <div key={sub.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3">
                          <div>
                            <h3 className="font-display text-sm font-bold text-[#102A43]">
                              {sub.name}
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              {subTopics.length} topic(s) ·{' '}
                              {subTopics.reduce((acc, t) => acc + t.verifiedQuestionCount, 0)} verified questions
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openAddTopic(sub.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Topic</span>
                          </button>
                        </div>

                        {subTopics.length === 0 ? (
                          <p className="px-5 py-6 text-xs text-slate-500 text-center">
                            No topics added under {sub.name} yet.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {subTopics.map((t) => (
                              <div
                                key={t.id}
                                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-sm font-medium text-[#102A43]">
                                    {t.name}
                                    {!t.isActive && (
                                      <span className="ml-2 text-[11px] font-normal text-slate-400">
                                        (Inactive)
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-xs text-slate-500 tabular-nums">
                                    {t.verifiedQuestionCount} verified / {t.totalQuestionCount} linked Qs ·{' '}
                                    {t.timePerQuestionSeconds
                                      ? `${t.timePerQuestionSeconds}s per Q`
                                      : 'Default timing'}{' '}
                                    ·{' '}
                                    <span
                                      className={
                                        t.isPublished ? 'text-[#16A34A] font-medium' : 'text-amber-700'
                                      }
                                    >
                                      {t.isPublished ? 'Published' : 'Draft'}
                                    </span>
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleTopicFlag(t, 'isPublished')}
                                    className="font-medium text-[#102A43] hover:underline"
                                  >
                                    {t.isPublished ? 'Unpublish' : 'Publish'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleTopicFlag(t, 'isActive')}
                                    className="font-medium text-slate-600 hover:underline"
                                  >
                                    {t.isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openAssignQuestions(t)}
                                    className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                    <span>Assign Qs</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditTopic(t)}
                                    className="inline-flex items-center gap-1 text-slate-600 hover:text-[#102A43]"
                                    aria-label={`Edit ${t.name}`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteTopic(t)}
                                    className="inline-flex items-center gap-1 text-[#DC2626] hover:opacity-80"
                                    aria-label={`Delete ${t.name}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        /* MODULE 2: EXAMINATION SETTINGS */
        <form onSubmit={saveExamConfig} className="max-w-4xl space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#102A43]">
                  Configuration Scope
                </h2>
                <p className="text-xs text-slate-500">
                  Apply global defaults or override timing, question counts, and marking for a specific pathway.
                </p>
              </div>
              <select
                value={configScope}
                onChange={(e) => setConfigScope(e.target.value)}
                className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="default">Global Default (All Pathways)</option>
                {syllabiList.map((s) => {
                  const key = `${s.academicLevel}:${s.grade}:${s.category}`;
                  return (
                    <option key={key} value={key}>
                      {s.title}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Timing Rules (seconds per question)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Default Time / Q (sec)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1200}
                  required
                  value={cfgForm.defaultTimePerQuestionSeconds}
                  onChange={(e) =>
                    setCfgForm((p) => ({
                      ...p,
                      defaultTimePerQuestionSeconds: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Single Choice MCQ (sec)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1200}
                  required
                  value={cfgForm.questionTypeTimeAllocations.single_choice}
                  onChange={(e) =>
                    setCfgForm((p) => ({
                      ...p,
                      questionTypeTimeAllocations: {
                        ...p.questionTypeTimeAllocations,
                        single_choice: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Multiple Choice MCQ (sec)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1200}
                  required
                  value={cfgForm.questionTypeTimeAllocations.multiple_choice}
                  onChange={(e) =>
                    setCfgForm((p) => ({
                      ...p,
                      questionTypeTimeAllocations: {
                        ...p.questionTypeTimeAllocations,
                        multiple_choice: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Numerical Answer (sec)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1200}
                  required
                  value={cfgForm.questionTypeTimeAllocations.numerical}
                  onChange={(e) =>
                    setCfgForm((p) => ({
                      ...p,
                      questionTypeTimeAllocations: {
                        ...p.questionTypeTimeAllocations,
                        numerical: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs font-medium text-slate-600">
                Subject-wise Time Allocation (overrides default &amp; question-type time)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(cfgForm.subjectTimeAllocations).map(([subName, secs]) => (
                  <div key={subName} className="flex items-center gap-2">
                    <span className="text-xs text-[#172B4D] flex-1 truncate">{subName}</span>
                    <input
                      type="number"
                      min={10}
                      max={1200}
                      value={secs}
                      onChange={(e) =>
                        setCfgForm((p) => ({
                          ...p,
                          subjectTimeAllocations: {
                            ...p.subjectTimeAllocations,
                            [subName]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-20 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                    <span className="text-[11px] text-slate-400">s</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newSubjectKey}
                  onChange={(e) => setNewSubjectKey(e.target.value)}
                  placeholder="Add subject name"
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={10}
                  max={1200}
                  value={newSubjectSec}
                  onChange={(e) => setNewSubjectSec(e.target.value)}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={addSubjectTime}
                  className="px-3 py-1.5 text-xs font-medium text-[#102A43] bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 max-w-xs">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Duration Override (minutes, optional)
              </label>
              <input
                type="number"
                min={1}
                max={360}
                value={cfgForm.durationOverrideMinutes ?? ''}
                onChange={(e) =>
                  setCfgForm((p) => ({
                    ...p,
                    durationOverrideMinutes: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                placeholder="Leave blank for auto-calculation"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Question Limits &amp; Marking Scheme
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Min Qs</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={cfgForm.minQuestionCount}
                  onChange={(e) => setCfgForm((p) => ({ ...p, minQuestionCount: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Default Qs</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={cfgForm.defaultQuestionCount}
                  onChange={(e) => setCfgForm((p) => ({ ...p, defaultQuestionCount: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Qs</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={cfgForm.maxQuestionCount}
                  onChange={(e) => setCfgForm((p) => ({ ...p, maxQuestionCount: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Correct Marks</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  value={cfgForm.defaultCorrectMarks}
                  onChange={(e) => setCfgForm((p) => ({ ...p, defaultCorrectMarks: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Negative Marks</label>
                <input
                  type="number"
                  step="0.25"
                  min={-100}
                  max={0}
                  value={cfgForm.defaultIncorrectMarks}
                  onChange={(e) => setCfgForm((p) => ({ ...p, defaultIncorrectMarks: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Unattempted</label>
                <input
                  type="number"
                  step="0.5"
                  min={-100}
                  max={100}
                  value={cfgForm.defaultUnattemptedMarks}
                  onChange={(e) =>
                    setCfgForm((p) => ({ ...p, defaultUnattemptedMarks: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600">
                  Target Difficulty Distribution (%)
                </p>
                <span
                  className={`font-mono text-xs font-semibold ${
                    diffSum === 100 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  Total: {diffSum}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 max-w-md">
                {(['easy', 'medium', 'hard'] as const).map((level) => (
                  <div key={level}>
                    <label className="block text-xs capitalize text-slate-600 mb-1">{level} (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={cfgForm.difficultyDistribution[level]}
                      onChange={(e) =>
                        setCfgForm((p) => ({
                          ...p,
                          difficultyDistribution: {
                            ...p.difficultyDistribution,
                            [level]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || diffSum !== 100}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save Examination Settings'}
          </button>
        </form>
      )}

      {/* Add / Edit Topic Modal */}
      {topicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#102A43]">
                {editingTopic ? 'Edit Syllabus Topic' : 'Add Syllabus Topic'}
              </h3>
              <button
                type="button"
                onClick={() => setTopicModalOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveTopic} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
                <select
                  value={tSubjectId}
                  onChange={(e) => {
                    setTSubjectId(Number(e.target.value));
                    setTChapterId('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Topic Name (exact syllabus name)
                </label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="e.g., Ratio and Proportion"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Optional Chapter Link
                </label>
                <select
                  value={tChapterId}
                  onChange={(e) => setTChapterId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">None</option>
                  {(subjects.find((s) => s.id === tSubjectId)?.chapters ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Topic-specific Time per Question (seconds, optional)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1200}
                  value={tTimeSec}
                  onChange={(e) => setTTimeSec(e.target.value)}
                  placeholder="Blank = use subject/default timing"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={tDescription}
                  onChange={(e) => setTDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex flex-wrap gap-6 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tIsActive}
                    onChange={(e) => setTIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Active</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tIsPublished}
                    onChange={(e) => setTIsPublished(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Published to students</span>
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTopicModalOpen(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg"
                >
                  {busy ? 'Saving...' : 'Save Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Questions Modal */}
      {assignTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#102A43]">
                  Assign Questions — {assignTopic.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Select questions from the Question Bank to link to this syllabus topic
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTopic(null)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-2">
              {candidateQuestions.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No questions exist in the Question Bank for this grade yet. Add questions in the Question Bank first.
                </p>
              ) : (
                candidateQuestions.map((q) => {
                  const checked = selectedQIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer text-xs ${
                        checked ? 'border-[#2563EB] bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedQIds((prev) =>
                            prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                          )
                        }
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                      />
                      <div className="min-w-0">
                        <p className="text-[#102A43] font-medium line-clamp-2">{q.prompt}</p>
                        <p className="text-slate-500 mt-0.5">
                          #{q.id} · {CATEGORY_LABELS[q.category as ExamCategory] || q.category} ·{' '}
                          <span className="capitalize">{q.difficulty}</span> ·{' '}
                          <span className="capitalize">{q.verificationStatus.replace('_', ' ')}</span>
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">{selectedQIds.length} question(s) selected</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTopic(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={saveQuestionAssignments}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg"
                >
                  Save Assignments
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Syllabus Topics Modal */}
      {importOpen && activeSyllabus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#102A43]">
                Import Official Syllabus Topics
              </h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={submitTopicImport} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Upload a CSV, Excel (.xlsx/.xls), or JSON file for <strong>{activeSyllabus.title}</strong>.
                Columns: <code>subject</code>, <code>topic</code>, and optional <code>description</code>,{' '}
                <code>time_per_question_seconds</code>. Exact topic names are preserved and imported as Draft.
              </p>
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.json"
                required
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-[#102A43] file:font-semibold"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !importFile}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                >
                  {busy ? 'Importing...' : 'Import as Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
