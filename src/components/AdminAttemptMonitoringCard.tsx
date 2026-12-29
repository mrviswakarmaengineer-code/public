import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { MONITORING_EVENT_LABELS, type MonitoringEventType } from '../types';

interface MonitoringReport {
  attemptId: string;
  studentId: number;
  studentName: string;
  studentEmail: string;
  examTitle: string;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  summary: {
    totalEvents: number;
    totalInterruptions: number;
    warningLevel: number;
    flagged: boolean;
    reviewStatus: 'clear' | 'flagged' | 'reviewed_ok' | 'reviewed_action';
    reviewNote: string;
    reviewedAt: string | null;
    tabVisibilityChanges: number;
    windowFocusChanges: number;
    fullscreenExits: number;
    copyEvents: number;
    pasteEvents: number;
  };
  events: Array<{
    id: number;
    sequenceNumber: number;
    eventType: MonitoringEventType;
    isInterruption: boolean;
    countedAsWarning: boolean;
    durationMs: number | null;
    serverTimestamp: string;
    metadata?: { contextTag?: string; source?: string; deduped?: boolean } | null;
  }>;
}

const REVIEW_LABELS: Record<string, string> = {
  clear: 'Clear',
  flagged: 'Flagged for Review',
  reviewed_ok: 'Reviewed — OK',
  reviewed_action: 'Reviewed — Action Noted',
};

export const AdminAttemptMonitoringCard: React.FC<{ attemptId: string }> = ({ attemptId }) => {
  const [report, setReport] = useState<MonitoringReport | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'clear' | 'flagged' | 'reviewed_ok' | 'reviewed_action'>('clear');
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    authFetch(`/api/admin/monitoring/attempts/${attemptId}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Unable to load monitoring report.');
        return d as MonitoringReport;
      })
      .then((d) => {
        setReport(d);
        setReviewStatus(d.summary.reviewStatus);
        setReviewNote(d.summary.reviewNote || '');
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Load failed.'));
  };

  useEffect(() => {
    load();
  }, [attemptId]);

  const saveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/monitoring/attempts/${attemptId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ reviewStatus, reviewNote }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Save failed.');
      setNotice('Review status saved.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setSaving(false);
    }
  };

  if (error && !report) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-5 text-xs text-[#DC2626] flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!report) return null;

  const s = report.summary;

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#102A43] flex items-center gap-2">
            <ShieldAlert className={`w-4 h-4 ${s.flagged ? 'text-[#DC2626]' : 'text-[#2563EB]'}`} />
            <span>Examination Activity Monitoring (Admin Report)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Student ID #{report.studentId} · Attempt {report.attemptId.slice(0, 8)}… · Review status:{' '}
            <strong className={s.flagged ? 'text-[#DC2626]' : 'text-[#102A43]'}>
              {REVIEW_LABELS[s.reviewStatus] || s.reviewStatus}
            </strong>
          </p>
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Interruptions', value: s.totalInterruptions, alert: s.flagged },
          { label: 'Tab Visibility', value: s.tabVisibilityChanges },
          { label: 'Window Blur', value: s.windowFocusChanges },
          { label: 'Fullscreen Exits', value: s.fullscreenExits },
          { label: 'Copy Events', value: s.copyEvents },
          { label: 'Paste Events', value: s.pasteEvents },
        ].map((item) => (
          <div key={item.label} className="p-3.5 rounded-lg bg-[#F4F7FB] border border-slate-200">
            <p className="text-[11px] text-slate-500">{item.label}</p>
            <p
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                item.alert ? 'text-[#DC2626]' : 'text-[#102A43]'
              }`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Admin Review Decision */}
      <form onSubmit={saveReview} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
        <p className="text-xs font-semibold text-[#102A43]">Administrator Review Decision</p>
        {notice && (
          <p className="text-xs text-[#16A34A] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{notice}</span>
          </p>
        )}
        {error && (
          <p className="text-xs text-[#DC2626] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{error}</span>
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={reviewStatus}
            onChange={(e) =>
              setReviewStatus(e.target.value as 'clear' | 'flagged' | 'reviewed_ok' | 'reviewed_action')
            }
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="clear">Clear</option>
            <option value="flagged">Flagged for Review</option>
            <option value="reviewed_ok">Reviewed — OK</option>
            <option value="reviewed_action">Reviewed — Action Noted</option>
          </select>
          <input
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Optional review note (e.g. Verified network glitch)"
            className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Review Status'}
        </button>
      </form>

      {/* Event Timeline */}
      {report.events.length === 0 ? (
        <p className="text-xs text-slate-500 py-3 text-center">
          No monitoring events were recorded during this attempt.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Seq</th>
                <th className="py-2 px-3 font-medium">Event</th>
                <th className="py-2 px-3 font-medium">Warning Counted</th>
                <th className="py-2 px-3 font-medium text-right">Duration</th>
                <th className="py-2 pl-3 font-medium text-right">Server Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500">
                    #{ev.sequenceNumber}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#102A43]">
                    {MONITORING_EVENT_LABELS[ev.eventType] || ev.eventType}
                    {ev.metadata?.source === 'offline_flush' && (
                      <span className="ml-1.5 text-[10px] text-slate-400">(synced after reconnect)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {ev.countedAsWarning
                      ? 'Yes'
                      : ev.metadata?.deduped
                        ? 'Grouped (deduped)'
                        : 'Info'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {ev.durationMs !== null ? `${(ev.durationMs / 1000).toFixed(1)}s` : '—'}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {new Date(ev.serverTimestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Note: Browser-based monitoring records only standard page visibility, focus, fullscreen, and DOM clipboard events.
        It cannot identify external application names or inspect private device activity.
      </p>
    </section>
  );
};
