import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { MathText } from '../../components/MathText';
import { authFetch } from '../../lib/firebase';
import { EXAM_PATHWAYS, type PathwayKey } from '../../lib/pathways';

interface LessonRow {
  id: number;
  pathwayKey: PathwayKey;
  subjectName: string;
  chapterName: string;
  topicName: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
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
  displayOrder: number;
  isPublished: boolean;
}

interface ShortcutRow {
  id: number;
  pathwayKey: PathwayKey;
  subjectName: string;
  chapterName: string;
  topicName: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  title: string;
  applicableConcept: string;
  conventionalMethod: string;
  shortcutTechnique: string;
  formulaOrPrinciple: string;
  stepByStepExplanation: string;
  solvedExample: string;
  practiceQuestions: Array<{
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
  commonMistakes: string;
  whenApplicable: string;
  whenNotApplicable: string;
  displayOrder: number;
  isPublished: boolean;
}

type AdminTab = 'lessons' | 'shortcuts';

const PATHWAY_NAME = new Map(EXAM_PATHWAYS.map((p) => [p.key, p.shortName]));

function emptyLesson(pathwayKey: PathwayKey = 'jee-main'): Omit<LessonRow, 'id'> {
  const subjects = EXAM_PATHWAYS.find((p) => p.key === pathwayKey)?.subjects ?? ['Mathematics'];
  return {
    pathwayKey,
    subjectName: subjects[0] ?? 'Mathematics',
    chapterName: '',
    topicName: '',
    title: '',
    difficulty: 'medium',
    summary: '',
    conceptExplanation: '',
    definitionsAndFormulas: [{ term: '', detail: '' }],
    solvedExamples: [{ problem: '', steps: '', answer: '' }],
    diagramUrl: '',
    diagramCaption: '',
    conceptualQuestions: [
      { question: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' },
    ],
    revisionNotes: '',
    displayOrder: 0,
    isPublished: true,
  };
}

function emptyShortcut(pathwayKey: PathwayKey = 'dav-olympiad-6'): Omit<ShortcutRow, 'id'> {
  const subjects = EXAM_PATHWAYS.find((p) => p.key === pathwayKey)?.subjects ?? ['Mathematics'];
  return {
    pathwayKey,
    subjectName: subjects[0] ?? 'Mathematics',
    chapterName: '',
    topicName: '',
    category: 'Mental Calculations',
    difficulty: 'medium',
    title: '',
    applicableConcept: '',
    conventionalMethod: '',
    shortcutTechnique: '',
    formulaOrPrinciple: '',
    stepByStepExplanation: '',
    solvedExample: '',
    practiceQuestions: [
      { prompt: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' },
      { prompt: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' },
      { prompt: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' },
    ],
    commonMistakes: '',
    whenApplicable: '',
    whenNotApplicable: '',
    displayOrder: 0,
    isPublished: true,
  };
}

export const AdminPathwayContentPage: React.FC = () => {
  const [tab, setTab] = useState<AdminTab>('lessons');
  const [pathwayFilter, setPathwayFilter] = useState<'all' | PathwayKey>('all');
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [shortcutItems, setShortcutItems] = useState<ShortcutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ type: AdminTab; id: number; title: string } | null>(null);

  // Lesson modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [lessonForm, setLessonForm] = useState<Omit<LessonRow, 'id'>>(() => emptyLesson());
  const [previewLesson, setPreviewLesson] = useState(false);

  // Shortcut modal
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false);
  const [editingShortcutId, setEditingShortcutId] = useState<number | null>(null);
  const [shortcutForm, setShortcutForm] = useState<Omit<ShortcutRow, 'id'>>(() => emptyShortcut());
  const [previewShortcut, setPreviewShortcut] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setMessage(null);
    const qs = pathwayFilter !== 'all' ? `?pathwayKey=${pathwayFilter}` : '';
    try {
      const [lRes, sRes] = await Promise.all([
        authFetch(`/api/admin/lessons${qs}`),
        authFetch(`/api/admin/shortcuts${qs}`),
      ]);
      const lJson = await lRes.json().catch(() => null);
      const sJson = await sRes.json().catch(() => null);
      if (!lRes.ok) throw new Error(lJson?.error || 'Unable to load lessons.');
      if (!sRes.ok) throw new Error(sJson?.error || 'Unable to load shortcuts.');
      setLessons(lJson?.lessons ?? []);
      setShortcutItems(sJson?.shortcuts ?? []);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load pathway content.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathwayFilter]);

  const openNewLesson = () => {
    setEditingLessonId(null);
    setLessonForm(emptyLesson(pathwayFilter === 'all' ? 'jee-main' : pathwayFilter));
    setPreviewLesson(false);
    setLessonModalOpen(true);
  };

  const openEditLesson = (row: LessonRow) => {
    setEditingLessonId(row.id);
    setLessonForm({
      pathwayKey: row.pathwayKey,
      subjectName: row.subjectName,
      chapterName: row.chapterName,
      topicName: row.topicName,
      title: row.title,
      difficulty: row.difficulty,
      summary: row.summary ?? '',
      conceptExplanation: row.conceptExplanation,
      definitionsAndFormulas: row.definitionsAndFormulas?.length
        ? row.definitionsAndFormulas
        : [{ term: '', detail: '' }],
      solvedExamples: row.solvedExamples?.length
        ? row.solvedExamples
        : [{ problem: '', steps: '', answer: '' }],
      diagramUrl: row.diagramUrl ?? '',
      diagramCaption: row.diagramCaption ?? '',
      conceptualQuestions: row.conceptualQuestions?.length
        ? row.conceptualQuestions
        : [{ question: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' }],
      revisionNotes: row.revisionNotes ?? '',
      displayOrder: row.displayOrder ?? 0,
      isPublished: Boolean(row.isPublished),
    });
    setPreviewLesson(false);
    setLessonModalOpen(true);
  };

  const saveLesson = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const url = editingLessonId ? `/api/admin/lessons/${editingLessonId}` : '/api/admin/lessons';
      const method = editingLessonId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(lessonForm),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to save lesson.');
      setLessonModalOpen(false);
      setMessage({
        type: 'success',
        text: editingLessonId ? 'Lesson updated successfully.' : 'Lesson created successfully.',
      });
      await loadData();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save lesson.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openNewShortcut = () => {
    setEditingShortcutId(null);
    setShortcutForm(emptyShortcut(pathwayFilter === 'all' ? 'dav-olympiad-6' : pathwayFilter));
    setPreviewShortcut(false);
    setShortcutModalOpen(true);
  };

  const openEditShortcut = (row: ShortcutRow) => {
    const pq = [...(row.practiceQuestions ?? [])];
    while (pq.length < 3) {
      pq.push({ prompt: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' });
    }
    setEditingShortcutId(row.id);
    setShortcutForm({
      pathwayKey: row.pathwayKey,
      subjectName: row.subjectName,
      chapterName: row.chapterName,
      topicName: row.topicName,
      category: row.category,
      difficulty: row.difficulty,
      title: row.title,
      applicableConcept: row.applicableConcept,
      conventionalMethod: row.conventionalMethod,
      shortcutTechnique: row.shortcutTechnique,
      formulaOrPrinciple: row.formulaOrPrinciple,
      stepByStepExplanation: row.stepByStepExplanation,
      solvedExample: row.solvedExample,
      practiceQuestions: pq,
      commonMistakes: row.commonMistakes,
      whenApplicable: row.whenApplicable,
      whenNotApplicable: row.whenNotApplicable,
      displayOrder: row.displayOrder ?? 0,
      isPublished: Boolean(row.isPublished),
    });
    setPreviewShortcut(false);
    setShortcutModalOpen(true);
  };

  const saveShortcut = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const url = editingShortcutId
        ? `/api/admin/shortcuts/${editingShortcutId}`
        : '/api/admin/shortcuts';
      const method = editingShortcutId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(shortcutForm),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to save shortcut.');
      setShortcutModalOpen(false);
      setMessage({
        type: 'success',
        text: editingShortcutId
          ? 'Shortcut updated successfully.'
          : 'Shortcut created successfully.',
      });
      await loadData();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save shortcut.',
      });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (type: AdminTab, id: number, nextPublished: boolean) => {
    setMessage(null);
    try {
      const res = await authFetch(`/api/admin/${type}/${id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: nextPublished }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to update publication status.');
      await loadData();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await authFetch(`/api/admin/${confirmDelete.type}/${confirmDelete.id}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Unable to delete item.');
      setConfirmDelete(null);
      setMessage({ type: 'success', text: 'Item deleted.' });
      await loadData();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete item.',
      });
    } finally {
      setSaving(false);
    }
  };

  const lessonSubjectOptions =
    EXAM_PATHWAYS.find((p) => p.key === lessonForm.pathwayKey)?.subjects ?? [];
  const shortcutSubjectOptions =
    EXAM_PATHWAYS.find((p) => p.key === shortcutForm.pathwayKey)?.subjects ?? [];

  return (
    <AppShell
      mode="admin"
      title="Learning & Shortcuts Manager"
      subtitle="Manage isolated Learning Mode lessons and Shortcuts & Tricks across all four examination pathways"
      actions={
        <button
          type="button"
          onClick={tab === 'lessons' ? openNewLesson : openNewShortcut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{tab === 'lessons' ? 'Add Lesson' : 'Add Shortcut'}</span>
        </button>
      }
    >
      {message && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
              : 'bg-red-50 border-red-200 text-[#DC2626]'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Tabs + Pathway Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('lessons')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              tab === 'lessons'
                ? 'bg-[#102A43] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Learning Lessons ({lessons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shortcuts')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              tab === 'shortcuts'
                ? 'bg-[#102A43] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Shortcuts ({shortcutItems.length})</span>
          </button>
        </div>

        <select
          value={pathwayFilter}
          onChange={(e) => setPathwayFilter(e.target.value as 'all' | PathwayKey)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
        >
          <option value="all">All 4 Examination Pathways</option>
          {EXAM_PATHWAYS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading content...</div>
        ) : tab === 'lessons' ? (
          lessons.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#102A43]">No lessons found</p>
              <p className="text-xs text-slate-500">
                Click &ldquo;Add Lesson&rdquo; to publish conceptual material for this pathway.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Lesson</th>
                    <th className="py-3 px-3 font-semibold">Pathway</th>
                    <th className="py-3 px-3 font-semibold">Subject / Topic</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lessons.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#102A43]">{row.title}</p>
                        <p className="text-xs text-slate-500 capitalize">
                          {row.difficulty} · {row.conceptualQuestions?.length ?? 0} conceptual Qs
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {PATHWAY_NAME.get(row.pathwayKey) ?? row.pathwayKey}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        <p className="font-medium text-[#102A43]">{row.subjectName}</p>
                        <p>{row.chapterName} · {row.topicName}</p>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => togglePublish('lessons', row.id, !row.isPublished)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border ${
                            row.isPublished
                              ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {row.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {row.isPublished ? 'Published' : 'Draft'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditLesson(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 rounded-lg"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ type: 'lessons', id: row.id, title: row.title })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 rounded-lg ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : shortcutItems.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#102A43]">No shortcuts found</p>
            <p className="text-xs text-slate-500">
              Click &ldquo;Add Shortcut&rdquo; to publish a new solving technique.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Shortcut</th>
                  <th className="py-3 px-3 font-semibold">Pathway</th>
                  <th className="py-3 px-3 font-semibold">Category / Subject</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shortcutItems.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#102A43]">
                        <MathText text={row.title} />
                      </p>
                      <p className="text-xs text-slate-500 capitalize">
                        {row.difficulty} · {row.practiceQuestions?.length ?? 0} practice Qs
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {PATHWAY_NAME.get(row.pathwayKey) ?? row.pathwayKey}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      <p className="font-medium text-[#102A43]">{row.subjectName}</p>
                      <p>{row.category}</p>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => togglePublish('shortcuts', row.id, !row.isPublished)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          row.isPublished
                            ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {row.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {row.isPublished ? 'Published' : 'Draft'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditShortcut(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({ type: 'shortcuts', id: row.id, title: row.title })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 rounded-lg ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#102A43]">Confirm deletion</h3>
            <p className="text-sm text-slate-600">
              Delete <span className="font-semibold text-[#102A43]">{confirmDelete.title}</span>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={executeDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson Modal */}
      {lessonModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                {editingLessonId ? 'Edit Learning Lesson' : 'New Learning Lesson'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewLesson((v) => !v)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-blue-50 rounded-lg"
                >
                  {previewLesson ? 'Edit Fields' : 'KaTeX Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => setLessonModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              {previewLesson ? (
                <div className="space-y-4">
                  <h4 className="font-display text-xl font-bold text-[#102A43]">
                    {lessonForm.title || 'Untitled Lesson'}
                  </h4>
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                    <MathText text={lessonForm.conceptExplanation} />
                  </div>
                  {lessonForm.revisionNotes && (
                    <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
                      <MathText text={lessonForm.revisionNotes} />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Pathway *</span>
                      <select
                        value={lessonForm.pathwayKey}
                        onChange={(e) => {
                          const pk = e.target.value as PathwayKey;
                          const subs = EXAM_PATHWAYS.find((p) => p.key === pk)?.subjects ?? [];
                          setLessonForm((f) => ({
                            ...f,
                            pathwayKey: pk,
                            subjectName: subs[0] ?? f.subjectName,
                          }));
                        }}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        {EXAM_PATHWAYS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Subject *</span>
                      <select
                        value={lessonForm.subjectName}
                        onChange={(e) =>
                          setLessonForm((f) => ({ ...f, subjectName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        {lessonSubjectOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Chapter *</span>
                      <input
                        type="text"
                        value={lessonForm.chapterName}
                        onChange={(e) =>
                          setLessonForm((f) => ({ ...f, chapterName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Topic *</span>
                      <input
                        type="text"
                        value={lessonForm.topicName}
                        onChange={(e) =>
                          setLessonForm((f) => ({ ...f, topicName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-slate-600">Lesson Title *</span>
                      <input
                        type="text"
                        value={lessonForm.title}
                        onChange={(e) => setLessonForm((f) => ({ ...f, title: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Difficulty</span>
                      <select
                        value={lessonForm.difficulty}
                        onChange={(e) =>
                          setLessonForm((f) => ({
                            ...f,
                            difficulty: e.target.value as 'easy' | 'medium' | 'hard',
                          }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">Summary</span>
                    <input
                      type="text"
                      value={lessonForm.summary}
                      onChange={(e) => setLessonForm((f) => ({ ...f, summary: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      Concept Explanation * (supports KaTeX with $...$)
                    </span>
                    <textarea
                      rows={4}
                      value={lessonForm.conceptExplanation}
                      onChange={(e) =>
                        setLessonForm((f) => ({ ...f, conceptExplanation: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        Diagram URL (optional)
                      </span>
                      <input
                        type="url"
                        value={lessonForm.diagramUrl}
                        onChange={(e) =>
                          setLessonForm((f) => ({ ...f, diagramUrl: e.target.value }))
                        }
                        placeholder="https://..."
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Diagram Caption</span>
                      <input
                        type="text"
                        value={lessonForm.diagramCaption}
                        onChange={(e) =>
                          setLessonForm((f) => ({ ...f, diagramCaption: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                  </div>

                  {/* Definitions & Formulas */}
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#102A43]">
                        Definitions &amp; Formulas
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLessonForm((f) => ({
                            ...f,
                            definitionsAndFormulas: [
                              ...f.definitionsAndFormulas,
                              { term: '', detail: '' },
                            ],
                          }))
                        }
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        + Add Row
                      </button>
                    </div>
                    {lessonForm.definitionsAndFormulas.map((df, i) => (
                      <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          placeholder="Term"
                          value={df.term}
                          onChange={(e) =>
                            setLessonForm((f) => ({
                              ...f,
                              definitionsAndFormulas: f.definitionsAndFormulas.map((item, idx) =>
                                idx === i ? { ...item, term: e.target.value } : item
                              ),
                            }))
                          }
                          className="sm:col-span-4 px-3 py-2 border border-slate-200 rounded-lg text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Definition or formula"
                          value={df.detail}
                          onChange={(e) =>
                            setLessonForm((f) => ({
                              ...f,
                              definitionsAndFormulas: f.definitionsAndFormulas.map((item, idx) =>
                                idx === i ? { ...item, detail: e.target.value } : item
                              ),
                            }))
                          }
                          className="sm:col-span-7 px-3 py-2 border border-slate-200 rounded-lg text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLessonForm((f) => ({
                              ...f,
                              definitionsAndFormulas: f.definitionsAndFormulas.filter(
                                (_, idx) => idx !== i
                              ),
                            }))
                          }
                          className="sm:col-span-1 text-[#DC2626] hover:bg-red-50 rounded-lg py-1"
                        >
                          <Trash2 className="w-3.5 h-3.5 mx-auto" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Solved Examples */}
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#102A43]">Solved Examples</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLessonForm((f) => ({
                            ...f,
                            solvedExamples: [
                              ...f.solvedExamples,
                              { problem: '', steps: '', answer: '' },
                            ],
                          }))
                        }
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        + Add Example
                      </button>
                    </div>
                    {lessonForm.solvedExamples.map((ex, i) => (
                      <div key={i} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                        <input
                          type="text"
                          placeholder="Problem statement"
                          value={ex.problem}
                          onChange={(e) =>
                            setLessonForm((f) => ({
                              ...f,
                              solvedExamples: f.solvedExamples.map((item, idx) =>
                                idx === i ? { ...item, problem: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                        />
                        <textarea
                          rows={2}
                          placeholder="Step-by-step solution"
                          value={ex.steps}
                          onChange={(e) =>
                            setLessonForm((f) => ({
                              ...f,
                              solvedExamples: f.solvedExamples.map((item, idx) =>
                                idx === i ? { ...item, steps: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Final answer"
                          value={ex.answer}
                          onChange={(e) =>
                            setLessonForm((f) => ({
                              ...f,
                              solvedExamples: f.solvedExamples.map((item, idx) =>
                                idx === i ? { ...item, answer: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                        />
                      </div>
                    ))}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">Revision Notes</span>
                    <textarea
                      rows={2}
                      value={lessonForm.revisionNotes}
                      onChange={(e) =>
                        setLessonForm((f) => ({ ...f, revisionNotes: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#102A43]">
                    <input
                      type="checkbox"
                      checked={lessonForm.isPublished}
                      onChange={(e) =>
                        setLessonForm((f) => ({ ...f, isPublished: e.target.checked }))
                      }
                    />
                    Publish lesson immediately
                  </label>
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLessonModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveLesson}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingLessonId ? 'Save Changes' : 'Create Lesson'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortcut Modal */}
      {shortcutModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                {editingShortcutId ? 'Edit Shortcut' : 'New Shortcut & Trick'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewShortcut((v) => !v)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-blue-50 rounded-lg"
                >
                  {previewShortcut ? 'Edit Fields' : 'KaTeX Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => setShortcutModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              {previewShortcut ? (
                <div className="space-y-3">
                  <h4 className="font-display text-xl font-bold text-[#102A43]">
                    <MathText text={shortcutForm.title || 'Untitled Shortcut'} />
                  </h4>
                  <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                    <MathText text={shortcutForm.shortcutTechnique} />
                  </div>
                  <div className="p-4 rounded-lg bg-[#102A43] text-white">
                    <MathText text={shortcutForm.formulaOrPrinciple} />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Pathway *</span>
                      <select
                        value={shortcutForm.pathwayKey}
                        onChange={(e) => {
                          const pk = e.target.value as PathwayKey;
                          const subs = EXAM_PATHWAYS.find((p) => p.key === pk)?.subjects ?? [];
                          setShortcutForm((f) => ({
                            ...f,
                            pathwayKey: pk,
                            subjectName: subs[0] ?? f.subjectName,
                          }));
                        }}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        {EXAM_PATHWAYS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Subject *</span>
                      <select
                        value={shortcutForm.subjectName}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, subjectName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        {shortcutSubjectOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Chapter *</span>
                      <input
                        type="text"
                        value={shortcutForm.chapterName}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, chapterName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Topic *</span>
                      <input
                        type="text"
                        value={shortcutForm.topicName}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, topicName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Category *</span>
                      <input
                        type="text"
                        value={shortcutForm.category}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, category: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Difficulty</span>
                      <select
                        value={shortcutForm.difficulty}
                        onChange={(e) =>
                          setShortcutForm((f) => ({
                            ...f,
                            difficulty: e.target.value as 'easy' | 'medium' | 'hard',
                          }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">1. Shortcut Title *</span>
                    <input
                      type="text"
                      value={shortcutForm.title}
                      onChange={(e) => setShortcutForm((f) => ({ ...f, title: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      2. Applicable Concept *
                    </span>
                    <input
                      type="text"
                      value={shortcutForm.applicableConcept}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, applicableConcept: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        3. Conventional Method *
                      </span>
                      <textarea
                        rows={2}
                        value={shortcutForm.conventionalMethod}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, conventionalMethod: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        4. Shortcut Technique *
                      </span>
                      <textarea
                        rows={2}
                        value={shortcutForm.shortcutTechnique}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, shortcutTechnique: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      5. Formula / Principle *
                    </span>
                    <input
                      type="text"
                      value={shortcutForm.formulaOrPrinciple}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, formulaOrPrinciple: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      6. Step-by-Step Explanation *
                    </span>
                    <textarea
                      rows={2}
                      value={shortcutForm.stepByStepExplanation}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, stepByStepExplanation: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      7. Solved Example *
                    </span>
                    <textarea
                      rows={2}
                      value={shortcutForm.solvedExample}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, solvedExample: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>

                  {/* 8. Practice Questions */}
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <span className="text-xs font-bold text-[#102A43]">
                      8. Practice Questions (3 recommended)
                    </span>
                    {shortcutForm.practiceQuestions.map((pq, qIdx) => (
                      <div
                        key={qIdx}
                        className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                      >
                        <input
                          type="text"
                          placeholder={`Practice Q${qIdx + 1} prompt`}
                          value={pq.prompt}
                          onChange={(e) =>
                            setShortcutForm((f) => ({
                              ...f,
                              practiceQuestions: f.practiceQuestions.map((item, idx) =>
                                idx === qIdx ? { ...item, prompt: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          {[0, 1, 2, 3].map((optIdx) => (
                            <input
                              key={optIdx}
                              type="text"
                              placeholder={`Option ${optIdx + 1}`}
                              value={pq.options[optIdx] ?? ''}
                              onChange={(e) =>
                                setShortcutForm((f) => ({
                                  ...f,
                                  practiceQuestions: f.practiceQuestions.map((item, idx) => {
                                    if (idx !== qIdx) return item;
                                    const nextOpts = [...item.options];
                                    nextOpts[optIdx] = e.target.value;
                                    return { ...item, options: nextOpts };
                                  }),
                                }))
                              }
                              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                          ))}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Correct answer (exact option text)"
                            value={pq.correctAnswer}
                            onChange={(e) =>
                              setShortcutForm((f) => ({
                                ...f,
                                practiceQuestions: f.practiceQuestions.map((item, idx) =>
                                  idx === qIdx ? { ...item, correctAnswer: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Explanation"
                            value={pq.explanation}
                            onChange={(e) =>
                              setShortcutForm((f) => ({
                                ...f,
                                practiceQuestions: f.practiceQuestions.map((item, idx) =>
                                  idx === qIdx ? { ...item, explanation: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">
                      9. Common Mistakes *
                    </span>
                    <textarea
                      rows={2}
                      value={shortcutForm.commonMistakes}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, commonMistakes: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        10a. When Applicable *
                      </span>
                      <textarea
                        rows={2}
                        value={shortcutForm.whenApplicable}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, whenApplicable: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        10b. When Not Applicable *
                      </span>
                      <textarea
                        rows={2}
                        value={shortcutForm.whenNotApplicable}
                        onChange={(e) =>
                          setShortcutForm((f) => ({ ...f, whenNotApplicable: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </label>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#102A43]">
                    <input
                      type="checkbox"
                      checked={shortcutForm.isPublished}
                      onChange={(e) =>
                        setShortcutForm((f) => ({ ...f, isPublished: e.target.checked }))
                      }
                    />
                    Publish shortcut immediately
                  </label>
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShortcutModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveShortcut}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingShortcutId ? 'Save Changes' : 'Create Shortcut'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
