import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, FileUp, Plus } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { authFetch } from '../../lib/firebase';
import { CATEGORY_LABELS, formatDuration, type ExamCategory, type MonitoringPolicy } from '../../types';

export const AdminOverviewPage: React.FC = () => {
  const [data, setData] = useState<{
    stats: {
      students: number;
      exams: number;
      publishedExams: number;
      questions: number;
      attempts: number;
      pendingImports: number;
    };
    recentResults: Array<{
      attemptId: string;
      studentName: string;
      studentEmail: string;
      examTitle: string;
      marksObtained: number;
      totalMarks: number;
      accuracyPercent: number;
      gradedAt: string;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/admin/overview')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      mode="admin"
      title="Dashboard"
      subtitle="Monitor students, examinations, question bank, and results"
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/admin/questions"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Question</span>
          </Link>
          <Link
            to="/admin/exams"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Exam</span>
          </Link>
        </div>
      }
    >
      {loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Registered Students', value: data.stats.students },
              { label: 'Published Exams', value: `${data.stats.publishedExams} / ${data.stats.exams}` },
              { label: 'Questions in Bank', value: data.stats.questions },
              { label: 'Total Attempts', value: data.stats.attempts },
              { label: 'Pending Paper Imports', value: data.stats.pendingImports },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">{s.label}</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#102A43] tabular-nums">
                  {s.value}
                </p>
              </div>
            ))}
            <Link
              to="/admin/import"
              className="bg-[#102A43] text-white rounded-xl p-5 flex flex-col justify-between hover:bg-[#163A5C] transition-colors"
            >
              <FileUp className="w-5 h-5 text-blue-300" />
              <div className="mt-2">
                <p className="font-display text-sm font-bold text-white">Import Question Paper</p>
                <p className="text-xs text-slate-300">CSV, Excel (.xlsx), or PDF archive</p>
              </div>
            </Link>
          </div>

          <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                Recent Student Submissions
              </h2>
              <Link to="/admin/results" className="text-xs font-semibold text-[#2563EB] hover:underline">
                View all results
              </Link>
            </div>
            {data.recentResults.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No student examination attempts submitted yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Student</th>
                      <th className="py-2 px-3 font-medium">Examination</th>
                      <th className="py-2 px-3 font-medium text-right">Score</th>
                      <th className="py-2 px-3 font-medium text-right">Accuracy</th>
                      <th className="py-2 pl-3 font-medium text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentResults.map((r) => (
                      <tr key={r.attemptId}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#102A43]">{r.studentName}</p>
                          <p className="text-xs text-slate-500">{r.studentEmail}</p>
                        </td>
                        <td className="py-3 px-3 text-slate-700">{r.examTitle}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {r.marksObtained} / {r.totalMarks}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                          {r.accuracyPercent}%
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Link
                            to={`/results/${r.attemptId}`}
                            className="text-xs font-semibold text-[#2563EB] hover:underline"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
};

export const AdminStudentsPage: React.FC = () => {
  const [students, setStudents] = useState<
    Array<{
      id: number;
      email: string;
      fullName: string;
      role: 'student' | 'admin';
      grade: number | null;
      school: string | null;
      attemptsCount: number;
      avgAccuracy: number;
      createdAt: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    authFetch('/api/admin/students')
      .then((r) => r.json())
      .then((d) => setStudents(d.students || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleRole = async (id: number, role: 'student' | 'admin') => {
    setError(null);
    const nextRole = role === 'admin' ? 'student' : 'admin';
    const res = await authFetch(`/api/admin/students/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error || 'Role update failed.');
      return;
    }
    load();
  };

  return (
    <AppShell mode="admin" title="Student Management" subtitle="Registered accounts, grades, and role permissions">
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Account</th>
                  <th className="py-3 px-3 font-medium">Grade</th>
                  <th className="py-3 px-3 font-medium">Role</th>
                  <th className="py-3 px-3 font-medium text-right">Attempts</th>
                  <th className="py-3 px-3 font-medium text-right">Avg Accuracy</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#102A43]">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {s.grade ? `Grade ${s.grade}` : 'Unset'}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium capitalize text-[#102A43]">
                      {s.role}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{s.attemptsCount}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                      {s.avgAccuracy}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleRole(s.id, s.role)}
                        className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                      >
                        {s.role === 'admin' ? 'Set Student' : 'Make Admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AdminResultsPage: React.FC = () => {
  const [rows, setRows] = useState<
    Array<{
      attemptId: string;
      examTitle: string;
      grade: number;
      category: ExamCategory;
      studentName: string;
      studentEmail: string;
      marksObtained: number;
      totalMarks: number;
      accuracyPercent: number;
      totalTimeSeconds: number;
      gradedAt: string;
      releasedAt: string | null;
      monitoringInterruptionCount?: number;
      monitoringFlagged?: boolean;
      monitoringReviewStatus?: string;
    }>
  >([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    authFetch('/api/admin/results')
      .then((r) => r.json())
      .then((d) => setRows(d.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const releaseResult = async (attemptId: string) => {
    await authFetch(`/api/admin/results/${attemptId}/release`, { method: 'POST' });
    load();
  };

  const visibleRows = flaggedOnly ? rows.filter((r) => r.monitoringFlagged) : rows;

  return (
    <AppShell
      mode="admin"
      title="Results Monitoring"
      subtitle="All student examination submissions, flagged activity review, and manual release controls"
      actions={
        <button
          type="button"
          onClick={() => setFlaggedOnly((v) => !v)}
          className={`px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap transition-colors ${
            flaggedOnly
              ? 'bg-[#DC2626] border-[#DC2626] text-white'
              : 'bg-white border-slate-200 text-[#102A43] hover:bg-slate-50'
          }`}
        >
          {flaggedOnly ? 'Showing Flagged Only' : 'Filter Flagged Attempts'}
        </button>
      }
    >
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse" />
        ) : visibleRows.length === 0 ? (
          <p className="text-sm text-slate-500 p-10 text-center">
            {flaggedOnly ? 'No flagged examination attempts.' : 'No results submitted yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-3 font-medium">Examination</th>
                  <th className="py-3 px-3 font-medium text-right">Score</th>
                  <th className="py-3 px-3 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-3 font-medium text-right">Time</th>
                  <th className="py-3 px-3 font-medium text-center">Monitoring</th>
                  <th className="py-3 px-4 font-medium text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((r) => (
                  <tr key={r.attemptId} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#102A43]">{r.studentName}</p>
                      <p className="text-xs text-slate-500">{r.studentEmail}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-[#102A43]">{r.examTitle}</p>
                      <p className="text-xs text-slate-500">
                        Grade {r.grade} · {CATEGORY_LABELS[r.category]}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {r.marksObtained} / {r.totalMarks}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                      {r.accuracyPercent}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {formatDuration(r.totalTimeSeconds)}
                    </td>
                    <td className="py-3 px-3 text-center text-xs whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          r.monitoringFlagged
                            ? 'text-[#DC2626]'
                            : (r.monitoringInterruptionCount ?? 0) > 0
                              ? 'text-amber-700'
                              : 'text-[#16A34A]'
                        }`}
                      >
                        {r.monitoringFlagged
                          ? `Flagged (${r.monitoringInterruptionCount ?? 0})`
                          : (r.monitoringInterruptionCount ?? 0) > 0
                            ? `${r.monitoringInterruptionCount} alert(s)`
                            : 'Clear'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      {!r.releasedAt && (
                        <button
                          type="button"
                          onClick={() => releaseResult(r.attemptId)}
                          className="text-xs font-semibold text-[#16A34A] hover:underline"
                        >
                          Release
                        </button>
                      )}
                      <Link
                        to={`/results/${r.attemptId}`}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const [platformName, setPlatformName] = useState('EXAM ARENA');
  const [leaderboardEnabled, setLeaderboardEnabled] = useState(true);
  const [defaultReleaseMode, setDefaultReleaseMode] = useState<'immediate' | 'after_end' | 'manual'>('immediate');
  const [defaultSolutionsVisible, setDefaultSolutionsVisible] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    authFetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setPlatformName(d.settings.platformName || 'EXAM ARENA');
          setLeaderboardEnabled(Boolean(d.settings.leaderboardEnabled));
          setDefaultReleaseMode(d.settings.defaultReleaseMode || 'immediate');
          setDefaultSolutionsVisible(Boolean(d.settings.defaultSolutionsVisible));
        }
      });
  }, []);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        platformName,
        leaderboardEnabled,
        defaultReleaseMode,
        defaultSolutionsVisible,
      }),
    });
    if (res.ok) setSavedMsg('Platform settings saved.');
    setSaving(false);
  };

  return (
    <AppShell mode="admin" title="Platform Settings" subtitle="Default result visibility and leaderboard configuration">
      <form onSubmit={onSave} className="max-w-2xl bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        {savedMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#172B4D]">Platform Name</label>
          <input
            type="text"
            value={platformName}
            onChange={(e) => setPlatformName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#172B4D]">Default Result Release Mode</label>
          <select
            value={defaultReleaseMode}
            onChange={(e) => setDefaultReleaseMode(e.target.value as 'immediate' | 'after_end' | 'manual')}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="immediate">Immediate upon submission</option>
            <option value="after_end">After examination end date</option>
            <option value="manual">Manual administrator release</option>
          </select>
        </div>
        <label className="flex items-center gap-3 text-sm text-[#172B4D] cursor-pointer">
          <input
            type="checkbox"
            checked={defaultSolutionsVisible}
            onChange={(e) => setDefaultSolutionsVisible(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
          />
          <span>Show detailed solutions and explanations after result release</span>
        </label>
        <label className="flex items-center gap-3 text-sm text-[#172B4D] cursor-pointer">
          <input
            type="checkbox"
            checked={leaderboardEnabled}
            onChange={(e) => setLeaderboardEnabled(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
          />
          <span>Enable optional practice leaderboard on student profile page</span>
        </label>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <div className="max-w-2xl mt-6 bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold text-[#102A43]">
            Examination Timing, Question Limits &amp; Marking Rules
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Configure per-question timing, subject allocations, duration overrides, negative marking, and difficulty distributions.
          </p>
        </div>
        <Link
          to="/admin/syllabus?tab=settings"
          className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0"
        >
          Open Exam Rules
        </Link>
      </div>

      <MonitoringPolicyCard />
    </AppShell>
  );
};

const MonitoringPolicyCard: React.FC = () => {
  const [policy, setPolicy] = useState<MonitoringPolicy>({
    enabled: true,
    warning1Threshold: 1,
    warning2Threshold: 2,
    flagThreshold: 3,
    countTabHidden: true,
    countWindowBlur: true,
    countFullscreenExit: true,
    countCopyAttempt: true,
    countPasteAttempt: true,
    promptFullscreen: true,
    dedupeWindowSeconds: 3,
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    authFetch('/api/admin/monitoring/policy')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.policy) setPolicy(d.policy);
      });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    const res = await authFetch('/api/admin/monitoring/policy', {
      method: 'PUT',
      body: JSON.stringify(policy),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setMsg('Activity monitoring thresholds saved.');
    else setErr(d.error || 'Could not save monitoring policy.');
    setSaving(false);
  };

  return (
    <form onSubmit={save} className="max-w-2xl mt-6 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-[#102A43]">
          Examination Activity Monitoring Policy
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Configure warning thresholds for browser-observable events. Students are never disqualified automatically.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A]">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          {err}
        </div>
      )}

      <label className="flex items-center gap-3 text-sm text-[#172B4D] cursor-pointer">
        <input
          type="checkbox"
          checked={policy.enabled}
          onChange={(e) => setPolicy((p) => ({ ...p, enabled: e.target.checked }))}
          className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
        />
        <span>Enable activity monitoring during active CBT examinations</span>
      </label>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Warning 1 At</label>
          <input
            type="number"
            min={1}
            max={20}
            value={policy.warning1Threshold}
            onChange={(e) => setPolicy((p) => ({ ...p, warning1Threshold: Number(e.target.value) }))}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Warning 2 At</label>
          <input
            type="number"
            min={1}
            max={30}
            value={policy.warning2Threshold}
            onChange={(e) => setPolicy((p) => ({ ...p, warning2Threshold: Number(e.target.value) }))}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Flag Review At</label>
          <input
            type="number"
            min={1}
            max={50}
            value={policy.flagThreshold}
            onChange={(e) => setPolicy((p) => ({ ...p, flagThreshold: Number(e.target.value) }))}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Dedupe (sec)</label>
          <input
            type="number"
            min={1}
            max={30}
            value={policy.dedupeWindowSeconds}
            onChange={(e) => setPolicy((p) => ({ ...p, dedupeWindowSeconds: Number(e.target.value) }))}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#172B4D] pt-1">
        {(
          [
            ['countTabHidden', 'Count tab visibility changes'],
            ['countWindowBlur', 'Count browser window focus loss'],
            ['countFullscreenExit', 'Count fullscreen exits'],
            ['countCopyAttempt', 'Count copy attempts on exam page'],
            ['countPasteAttempt', 'Count paste attempts in answer fields'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={policy[key]}
              onChange={(e) => setPolicy((p) => ({ ...p, [key]: e.target.checked }))}
              className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
      >
        {saving ? 'Saving...' : 'Save Monitoring Policy'}
      </button>
    </form>
  );
};
