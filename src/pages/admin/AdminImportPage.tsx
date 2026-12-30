import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { authFetch } from '../../lib/firebase';

interface ImportBatch {
  id: number;
  filename: string;
  fileType: 'csv' | 'xlsx' | 'pdf';
  status: 'pending_review' | 'approved' | 'rejected';
  totalExtracted: number;
  sourceAttribution: string | null;
  sourceYear: number | null;
  parsedPreview: Array<Record<string, unknown>>;
  createdAt: string;
}

interface PrajyaSource {
  id: number;
  editionMonth: string;
  editionYear: number;
  editionLabel: string;
  filename: string;
  pageCount: number | null;
  extractedSummary: string | null;
  verificationStatus: 'pending_review' | 'verified';
  uploadedAt: string;
  verifiedAt: string | null;
}

const PRAJYA_MONTHS = ['June', 'July', 'August', 'September', 'October', 'November'] as const;

export const AdminImportPage: React.FC = () => {
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [sourceAttribution, setSourceAttribution] = useState('');
  const [sourceYear, setSourceYear] = useState('');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Prajya Magazine GK Sources (June–November 2026)
  const [gkSources, setGkSources] = useState<PrajyaSource[]>([]);
  const [gkMonth, setGkMonth] = useState<(typeof PRAJYA_MONTHS)[number]>('June');
  const [gkFile, setGkFile] = useState<File | null>(null);
  const [gkPageCount, setGkPageCount] = useState('');
  const [gkSummary, setGkSummary] = useState('');
  const [gkUploading, setGkUploading] = useState(false);
  const [gkMessage, setGkMessage] = useState<string | null>(null);
  const [gkError, setGkError] = useState<string | null>(null);

  const load = () => {
    authFetch('/api/admin/imports')
      .then((r) => r.json())
      .then((d) => setBatches(d.imports || []));
  };

  const loadGkSources = () => {
    authFetch('/api/admin/gk-sources')
      .then((r) => r.json())
      .then((d) => setGkSources(d.sources || []));
  };

  useEffect(() => {
    load();
    loadGkSources();
  }, []);

  const downloadCsvTemplate = () => {
    const csv = [
      'grade,category,subject,topic,question_type,difficulty,prompt,option_a,option_b,option_c,option_d,correct_answer,explanation,correct_marks,incorrect_marks,source_edition,source_page',
      '6,dav_olympiad,Mathematics,Sample Format Topic,single_choice,easy,"Replace with verified question prompt",Option A,Option B,Option C,Option D,A,"Replace with verified explanation.",4,-1,,',
      '9,dav_olympiad,GK and Current Affairs,Sample GK Topic,single_choice,medium,"Replace with verified question from uploaded magazine",Option A,Option B,Option C,Option D,B,"Replace with verified explanation.",4,-1,"Prajya Magazine — June 2026",12',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'exam_arena_question_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const onUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('sourceAttribution', sourceAttribution.trim());
      form.append('sourceYear', sourceYear.trim());
      const res = await authFetch('/api/admin/imports/upload', {
        method: 'POST',
        body: form,
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Upload failed.');
      setMessage(
        d.message ||
          `Uploaded "${d.batch.filename}" with ${d.batch.totalExtracted} parsed rows queued for administrator verification.`
      );
      setFile(null);
      setSourceAttribution('');
      setSourceYear('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process file.');
    } finally {
      setUploading(false);
    }
  };

  const approveBatch = async (id: number) => {
    setError(null);
    setMessage(null);
    const res = await authFetch(`/api/admin/imports/${id}/approve`, { method: 'POST' });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'Could not approve batch.');
      return;
    }
    setMessage(
      `Imported ${d.insertedCount} questions into the Question Bank with status Pending Review so you can verify wording and answer keys before publishing.`
    );
    load();
  };

  const onUploadGkSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gkFile) return;
    setGkUploading(true);
    setGkError(null);
    setGkMessage(null);
    try {
      const form = new FormData();
      form.append('file', gkFile);
      form.append('editionMonth', gkMonth);
      if (gkPageCount.trim()) form.append('pageCount', gkPageCount.trim());
      if (gkSummary.trim()) form.append('extractedSummary', gkSummary.trim());
      const res = await authFetch('/api/admin/gk-sources/upload', {
        method: 'POST',
        body: form,
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Upload failed.');
      setGkMessage(
        d.message || `Saved Prajya Magazine — ${gkMonth} 2026 for administrator verification.`
      );
      setGkFile(null);
      setGkPageCount('');
      setGkSummary('');
      loadGkSources();
    } catch (err) {
      setGkError(err instanceof Error ? err.message : 'Unable to upload magazine PDF.');
    } finally {
      setGkUploading(false);
    }
  };

  const toggleGkVerify = async (src: PrajyaSource) => {
    setGkError(null);
    setGkMessage(null);
    const nextStatus = src.verificationStatus === 'verified' ? 'pending_review' : 'verified';
    const res = await authFetch(`/api/admin/gk-sources/${src.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus: nextStatus }),
    });
    const d = await res.json();
    if (!res.ok) {
      setGkError(d.error || 'Unable to update edition status.');
      return;
    }
    setGkMessage(
      nextStatus === 'verified'
        ? `"${src.editionLabel}" marked as Verified.`
        : `"${src.editionLabel}" moved back to Pending Review.`
    );
    loadGkSources();
  };

  const deleteGkSource = async (id: number) => {
    setGkError(null);
    const res = await authFetch(`/api/admin/gk-sources/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      setGkError('Unable to delete magazine edition.');
      return;
    }
    loadGkSources();
  };

  return (
    <AppShell
      mode="admin"
      title="Question Paper Import & GK Sources"
      subtitle="Upload CSV/Excel spreadsheets, archive PDF papers, and verify Prajya Magazine editions (June–November 2026)"
      actions={
        <button
          type="button"
          onClick={downloadCsvTemplate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>CSV Template</span>
        </button>
      }
    >
      <div className="space-y-6">
        <form onSubmit={onUpload} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#102A43]">Upload Question File</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Ensure uploaded papers are authorized for practice use. No questions or answer keys are ever invented automatically; all imported rows enter the Question Bank as Pending Review until an administrator verifies wording, source attribution, and answer keys before publishing.
          </p>

          {message && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                File (.csv, .xlsx, .xls, or .pdf)
              </label>
              <input
                type="file"
                required
                accept=".csv,.xlsx,.xls,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Source Year (optional)
              </label>
              <input
                type="number"
                min={1980}
                max={2100}
                value={sourceYear}
                onChange={(e) => setSourceYear(e.target.value)}
                placeholder="e.g. 2026"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Source Attribution
              </label>
              <input
                type="text"
                value={sourceAttribution}
                onChange={(e) => setSourceAttribution(e.target.value)}
                placeholder="Authorized school worksheet / DAV Olympiad practice booklet"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={!file || uploading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <FileUp className="w-4 h-4" />
              <span>{uploading ? 'Processing...' : 'Upload for Verification'}</span>
            </button>
          </div>
        </form>

        {/* Prajya Magazine GK Sources (June–November 2026) */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                Prajya Magazine GK Sources (June–November 2026)
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed mt-1">
                Upload the six authorized Prajya Magazine PDF editions here and record verified notes. No GK or current-affairs questions are fabricated automatically — after verifying an edition, author or import questions in the Question Bank with the matching Edition and Page Reference.
              </p>
            </div>
          </div>

          {gkMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{gkMessage}</span>
            </div>
          )}
          {gkError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{gkError}</span>
            </div>
          )}

          <form onSubmit={onUploadGkSource} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Edition Month (2026)
                </label>
                <select
                  value={gkMonth}
                  onChange={(e) => setGkMonth(e.target.value as (typeof PRAJYA_MONTHS)[number])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {PRAJYA_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m} 2026
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Magazine PDF (.pdf)
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf"
                  onChange={(e) => setGkFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Pages (optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={gkPageCount}
                  onChange={(e) => setGkPageCount(e.target.value)}
                  placeholder="e.g. 48"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Verified Notes / Key Highlights (optional)
                </label>
                <textarea
                  rows={2}
                  value={gkSummary}
                  onChange={(e) => setGkSummary(e.target.value)}
                  placeholder="Record verified topic index or page references from this edition..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={!gkFile || gkUploading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50 whitespace-nowrap"
              >
                <FileUp className="w-4 h-4" />
                <span>{gkUploading ? 'Saving...' : 'Upload Edition'}</span>
              </button>
            </div>
          </form>

          {/* 6-Edition Tracker */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 bg-slate-50 border-b border-slate-200">
                  <th className="py-2.5 px-4 font-semibold">Edition</th>
                  <th className="py-2.5 px-3 font-semibold">File</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PRAJYA_MONTHS.map((m) => {
                  const found = gkSources.find((s) => s.editionMonth === m && s.editionYear === 2026);
                  return (
                    <tr key={m}>
                      <td className="py-3 px-4 font-semibold text-[#102A43] whitespace-nowrap">
                        {m} 2026
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {found ? (
                          <span>
                            {found.filename}
                            {found.pageCount ? ` (${found.pageCount} pp.)` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not uploaded yet</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {found ? (
                          <span
                            className={`font-semibold capitalize ${
                              found.verificationStatus === 'verified'
                                ? 'text-[#16A34A]'
                                : 'text-amber-700'
                            }`}
                          >
                            {found.verificationStatus.replace('_', ' ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">Awaiting PDF</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {found ? (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => toggleGkVerify(found)}
                              className={`font-medium hover:underline ${
                                found.verificationStatus === 'verified'
                                  ? 'text-slate-600'
                                  : 'text-[#16A34A]'
                              }`}
                            >
                              {found.verificationStatus === 'verified'
                                ? 'Mark Pending'
                                : 'Mark Verified'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteGkSource(found.id)}
                              className="inline-flex items-center gap-1 text-[#DC2626] hover:underline font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#102A43]">Import History</h2>
          {batches.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No files uploaded yet.</p>
          ) : (
            <div className="space-y-4">
              {batches.map((b) => (
                <div key={b.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#102A43]">{b.filename}</p>
                      <p className="text-xs text-slate-500">
                        {b.fileType.toUpperCase()} · {b.totalExtracted} rows extracted ·{' '}
                        <span className="capitalize">{b.status.replace('_', ' ')}</span>
                        {b.sourceAttribution ? ` · ${b.sourceAttribution}` : ''}
                      </p>
                    </div>
                    {b.status === 'pending_review' && b.totalExtracted > 0 && (
                      <button
                        type="button"
                        onClick={() => approveBatch(b.id)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg"
                      >
                        Approve to Question Bank
                      </button>
                    )}
                  </div>
                  {b.parsedPreview && b.parsedPreview.length > 0 && (
                    <div className="overflow-x-auto border-t border-slate-100 pt-3">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-left text-slate-500 border-b border-slate-100">
                            <th className="py-1.5 pr-3 font-medium">Grade</th>
                            <th className="py-1.5 px-2 font-medium">Category</th>
                            <th className="py-1.5 px-2 font-medium">Subject</th>
                            <th className="py-1.5 px-2 font-medium">Prompt Preview</th>
                            <th className="py-1.5 pl-2 font-medium">Answer</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {b.parsedPreview.slice(0, 5).map((item, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 pr-3 font-mono">{String(item['grade'])}</td>
                              <td className="py-1.5 px-2">{String(item['category'])}</td>
                              <td className="py-1.5 px-2">{String(item['subject'])}</td>
                              <td className="py-1.5 px-2 truncate max-w-xs">
                                {String(item['prompt'])}
                              </td>
                              <td className="py-1.5 pl-2 font-mono">
                                {String(item['correctAnswer'])}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
