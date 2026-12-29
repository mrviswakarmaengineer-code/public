import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { authFetch } from '../../lib/firebase';
import {
  CATEGORY_LABELS,
  EXAM_TYPE_LABELS,
  type ExamCategory,
  type ExamSummary,
  type ExamType,
} from '../../types';

interface SelectableQuestion {
  id: number;
  grade: number;
  category: ExamCategory;
  subjectName: string;
  difficulty: string;
  prompt: string;
  defaultCorrectMarks: number;
}

export const AdminExamsPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [bankQuestions, setBankQuestions] = useState<SelectableQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [grade, setGrade] = useState<6 | 9>(9);
  const [category, setCategory] = useState<ExamCategory>('jee_main');
  const [examType, setExamType] = useState<ExamType>('full_mock');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [correctMarks, setCorrectMarks] = useState('4');
  const [incorrectMarks, setIncorrectMarks] = useState('-1');
  const [resultReleaseMode, setResultReleaseMode] = useState<'immediate' | 'after_end' | 'manual'>('immediate');
  const [solutionsVisible, setSolutionsVisible] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      authFetch('/api/admin/exams').then((r) => r.json()),
      authFetch('/api/admin/questions?status=verified').then((r) => r.json()),
    ])
      .then(([ex, qs]) => {
        setExams(ex.exams || []);
        setBankQuestions(qs.questions || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredQuestions = bankQuestions.filter(
    (q) => q.grade === grade && q.category === category
  );

  const autoSelectMatching = () => {
    setSelectedIds(filteredQuestions.map((q) => q.id));
  };

  const togglePublish = async (id: number) => {
    await authFetch(`/api/admin/exams/${id}/toggle-publish`, { method: 'PATCH' });
    loadAll();
  };

  const removeExam = async (id: number) => {
    await authFetch(`/api/admin/exams/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Please select at least one question from the question bank.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          grade,
          category,
          examType,
          durationMinutes: Number(durationMinutes) || 30,
          defaultCorrectMarks: Number(correctMarks) || 4,
          defaultIncorrectMarks: Number(incorrectMarks) || 0,
          defaultUnattemptedMarks: 0,
          resultReleaseMode,
          solutionsVisible,
          isPublished,
          questionIds: selectedIds,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not create examination.');
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setSelectedIds([]);
      setNotice('Examination created.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Creation failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="admin"
      title="Examination Creator"
      subtitle="Build, configure marking schemes, preview, and publish mock tests"
      actions={
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSelectedIds([]);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Create Exam</span>
        </button>
      }
    >
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse" />
        ) : exams.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No examinations created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-3 font-medium">Track</th>
                  <th className="py-3 px-3 font-medium text-right">Qs / Marks</th>
                  <th className="py-3 px-3 font-medium text-right">Duration</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#102A43]">{ex.title}</p>
                      <p className="text-xs text-slate-500">{EXAM_TYPE_LABELS[ex.examType]}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      Grade {ex.grade} · {CATEGORY_LABELS[ex.category]}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {ex.totalQuestions} / {ex.totalMarks}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {ex.durationMinutes}m
                    </td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span className={ex.isPublished ? 'text-[#16A34A]' : 'text-slate-500'}>
                        {ex.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => togglePublish(ex.id)}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        {ex.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExam(ex.id)}
                        className="inline-flex items-center text-xs font-semibold text-[#DC2626] hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#102A43]">Create New Examination</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={onCreate} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Examination title"
                  className="sm:col-span-2 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description"
                  className="sm:col-span-2 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as 6 | 9)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value={6}>Grade 6</option>
                  <option value={9}>Grade 9</option>
                </select>
                <select value={category} onChange={(e) => setCategory(e.target.value as ExamCategory)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="jee_main">JEE Main-Style</option>
                  <option value="jee_advanced">JEE Advanced-Style</option>
                  <option value="olympiad">Olympiad</option>
                </select>
                <select value={examType} onChange={(e) => setExamType(e.target.value as ExamType)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="full_mock">Full Mock Test</option>
                  <option value="chapter_wise">Chapter-wise</option>
                  <option value="topic_wise">Topic-wise</option>
                  <option value="previous_paper">Previous Paper</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="Minutes"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  step="0.5"
                  value={correctMarks}
                  onChange={(e) => setCorrectMarks(e.target.value)}
                  placeholder="+ Marks"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  step="0.5"
                  value={incorrectMarks}
                  onChange={(e) => setIncorrectMarks(e.target.value)}
                  placeholder="Negative Marks"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <select
                  value={resultReleaseMode}
                  onChange={(e) => setResultReleaseMode(e.target.value as 'immediate' | 'after_end' | 'manual')}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="immediate">Release Immediately</option>
                  <option value="after_end">After End Date</option>
                  <option value="manual">Manual Release</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-5 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={solutionsVisible}
                    onChange={(e) => setSolutionsVisible(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>Solutions visible after release</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>Publish immediately</span>
                </label>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#102A43]">
                    Select Questions ({selectedIds.length} selected)
                  </p>
                  <button
                    type="button"
                    onClick={autoSelectMatching}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Auto-select all matching ({filteredQuestions.length})
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {filteredQuestions.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">
                      No verified questions exist yet for Grade {grade} {CATEGORY_LABELS[category]}. Add questions first.
                    </p>
                  ) : (
                    filteredQuestions.map((q) => {
                      const checked = selectedIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className="flex items-start gap-3 p-3 text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                              )
                            }
                            className="mt-0.5 w-4 h-4"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[#172B4D] line-clamp-2">{q.prompt}</p>
                            <p className="text-slate-500 mt-0.5">
                              {q.subjectName} · {q.difficulty} · +{q.defaultCorrectMarks} marks
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Creating...' : 'Create Examination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
