import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileUp } from 'lucide-react';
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

export const AdminImportPage: React.FC = () => {
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [sourceAttribution, setSourceAttribution] = useState('');
  const [sourceYear, setSourceYear] = useState('');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    authFetch('/api/admin/imports')
      .then((r) => r.json())
      .then((d) => setBatches(d.imports || []));
  };

  useEffect(() => {
    load();
  }, []);

  const downloadCsvTemplate = () => {
    const csv = [
      'grade,category,subject,topic,question_type,difficulty,prompt,option_a,option_b,option_c,option_d,correct_answer,explanation,correct_marks,incorrect_marks',
      '9,jee_main,Physics,Kinematics,single_choice,easy,"What is the SI unit of acceleration?",m/s,m/s^2,N,kg,B,"Acceleration is rate of change of velocity: m/s per s = m/s^2.",4,-1',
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

  return (
    <AppShell
      mode="admin"
      title="Question Paper Import"
      subtitle="Upload CSV/Excel spreadsheets or archive PDF papers for verification"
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
            Ensure uploaded papers are authorized for practice use. No questions or answer keys are ever invented automatically; all extracted items require administrator verification inside the Question Bank before appearing in published examinations.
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
                placeholder="e.g. 2025"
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
                placeholder="Authorized school worksheet / Olympiad practice booklet"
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
                            <th className="py-1.5 px-2 font-medium">Subject</th>
                            <th className="py-1.5 px-2 font-medium">Prompt Preview</th>
                            <th className="py-1.5 pl-2 font-medium">Answer</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {b.parsedPreview.slice(0, 5).map((item, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 pr-3 font-mono">{String(item['grade'])}</td>
                              <td className="py-1.5 px-2">{String(item['subject'])}</td>
                              <td className="py-1.5 px-2 truncate max-w-xs">{String(item['prompt'])}</td>
                              <td className="py-1.5 pl-2 font-mono">{String(item['correctAnswer'])}</td>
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
