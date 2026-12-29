import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid,
  Maximize2,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import { useAuth } from '../context/AuthContext';
import { useExamMonitoring } from '../hooks/useExamMonitoring';
import { authFetch } from '../lib/firebase';
import {
  QUESTION_TYPE_LABELS,
  formatDuration,
  type ExamQuestionItem,
  type MonitoringPolicy,
  type ResponseStatus,
  type SavedResponse,
} from '../types';

interface AttemptPayload {
  status: string;
  serverNow: string;
  attempt: {
    id: string;
    mode: 'timed' | 'practice';
    startedAt: string;
    endsAt: string;
    durationSeconds: number;
    currentQuestionOrder: number;
  };
  exam: {
    id: number;
    title: string;
    grade: number;
    category: string;
    durationMinutes: number;
    totalMarks: number;
  };
  sections: Array<{ id: number; name: string; displayOrder: number }>;
  questions: ExamQuestionItem[];
  responses: SavedResponse[];
  monitoring?: {
    enabled: boolean;
    interruptionCount: number;
    warningLevel: number;
    flagged: boolean;
    reviewStatus: string;
    policy: MonitoringPolicy;
  };
}

function getPaletteClass(status: ResponseStatus, isActive: boolean): string {
  const ring = isActive ? 'ring-2 ring-offset-2 ring-[#2563EB]' : '';
  switch (status) {
    case 'answered':
      return `bg-[#16A34A] text-white ${ring}`;
    case 'answered_and_marked':
      return `bg-[#16A34A] text-white ${ring}`;
    case 'marked_for_review':
      return `bg-[#9333EA] text-white ${ring}`;
    case 'not_answered':
      return `bg-[#DC2626] text-white ${ring}`;
    default:
      return `bg-slate-200 text-slate-700 ${ring}`;
  }
}

export const ExamEnginePage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [payload, setPayload] = useState<AttemptPayload | null>(null);
  const [responses, setResponses] = useState<Record<number, SavedResponse>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingStatus, setSavingStatus] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<Set<number>>(new Set());

  const serverOffsetRef = useRef<number>(0);
  const questionStartTimeRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef<boolean>(false);
  const pendingKey = attemptId ? `exam_arena_pending_${attemptId}` : '';

  const flushPendingQueue = useCallback(async () => {
    if (!attemptId || !pendingKey) return;
    try {
      const raw = localStorage.getItem(pendingKey);
      if (!raw) return;
      const queued: Record<string, SavedResponse & { currentQuestionOrder?: number }> = JSON.parse(raw);
      const entries = Object.values(queued);
      if (entries.length === 0) return;

      for (const item of entries) {
        const res = await authFetch(`/api/attempts/${attemptId}/responses`, {
          method: 'PUT',
          body: JSON.stringify(item),
        });
        if (!res.ok) return;
        delete queued[String(item.questionId)];
      }
      localStorage.removeItem(pendingKey);
      setSavingStatus('saved');
    } catch {
      setSavingStatus('offline');
    }
  }, [attemptId, pendingKey]);

  // Load attempt from server (preserves timer & responses across refreshes)
  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    setLoading(true);

    authFetch(`/api/attempts/${attemptId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load examination session.');
        return data as AttemptPayload;
      })
      .then((data) => {
        if (!active) return;
        if (data.status !== 'in_progress') {
          navigate(`/results/${attemptId}`, { replace: true });
          return;
        }
        serverOffsetRef.current = Date.parse(data.serverNow) - Date.now();
        const endsAtMs = Date.parse(data.attempt.endsAt);
        setRemainingSeconds(Math.max(0, Math.floor((endsAtMs - (Date.now() + serverOffsetRef.current)) / 1000)));
        setPayload(data);

        const respMap: Record<number, SavedResponse> = {};
        for (const r of data.responses) {
          respMap[r.questionId] = r;
        }

        // Merge any offline queued saves from localStorage
        if (pendingKey) {
          try {
            const pendingRaw = localStorage.getItem(pendingKey);
            if (pendingRaw) {
              const queued: Record<string, SavedResponse> = JSON.parse(pendingRaw);
              Object.values(queued).forEach((qItem) => {
                respMap[qItem.questionId] = qItem;
              });
            }
          } catch {
            // ignore corrupted local cache
          }
        }

        setResponses(respMap);
        const bmSet = new Set<number>();
        data.questions.forEach((q) => {
          if (q.isBookmarked) bmSet.add(q.questionId);
        });
        setBookmarks(bmSet);

        const initialOrder = data.attempt.currentQuestionOrder || 1;
        const foundIdx = data.questions.findIndex((q) => q.order === initialOrder);
        setCurrentIdx(foundIdx >= 0 ? foundIdx : 0);
        questionStartTimeRef.current = Date.now();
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
  }, [attemptId, navigate, pendingKey]);

  // Listen for reconnect to flush queued saves
  useEffect(() => {
    const onOnline = () => {
      flushPendingQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushPendingQueue]);

  const monitoring = useExamMonitoring({
    attemptId,
    active: Boolean(payload && payload.status === 'in_progress'),
    enabled: Boolean(payload?.monitoring?.enabled),
    policy: payload?.monitoring?.policy,
    initialCount: payload?.monitoring?.interruptionCount ?? 0,
    initialWarningLevel: payload?.monitoring?.warningLevel ?? 0,
    initialFlagged: payload?.monitoring?.flagged ?? false,
  });

  const handleSubmit = useCallback(async () => {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    try {
      await flushPendingQueue();
      await monitoring.flushMonitoringQueue();
      const res = await authFetch(`/api/attempts/${attemptId}/submit`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      if (pendingKey) localStorage.removeItem(pendingKey);
      localStorage.removeItem(`exam_arena_mon_${attemptId}`);
      navigate(`/results/${attemptId}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit examination.');
      setSubmitting(false);
    }
  }, [attemptId, flushPendingQueue, monitoring, navigate, pendingKey, submitting]);

  // Server-authoritative countdown ticker
  useEffect(() => {
    if (!payload || payload.attempt.mode === 'practice') return;
    const endsAtMs = Date.parse(payload.attempt.endsAt);

    const interval = window.setInterval(() => {
      const serverNowApprox = Date.now() + serverOffsetRef.current;
      const secs = Math.max(0, Math.floor((endsAtMs - serverNowApprox) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleSubmit();
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [payload, handleSubmit]);

  const persistResponse = useCallback(
    async (entry: SavedResponse, nextOrder?: number) => {
      if (!attemptId) return;
      setSavingStatus('saving');

      const bodyPayload = {
        questionId: entry.questionId,
        selectedOptionKeys: entry.selectedOptionKeys,
        numericalAnswer: entry.numericalAnswer,
        status: entry.status,
        timeSpentSeconds: entry.timeSpentSeconds,
        currentQuestionOrder: nextOrder,
      };

      try {
        const res = await authFetch(`/api/attempts/${attemptId}/responses`, {
          method: 'PUT',
          body: JSON.stringify(bodyPayload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.autoSubmitted) {
            navigate(`/results/${attemptId}`, { replace: true });
            return;
          }
          throw new Error(data.error || 'Save failed');
        }
        setSavingStatus('saved');
        if (pendingKey) {
          try {
            const raw = localStorage.getItem(pendingKey);
            if (raw) {
              const queued = JSON.parse(raw);
              delete queued[String(entry.questionId)];
              if (Object.keys(queued).length === 0) localStorage.removeItem(pendingKey);
              else localStorage.setItem(pendingKey, JSON.stringify(queued));
            }
          } catch {
            // ignore
          }
        }
      } catch {
        setSavingStatus('offline');
        if (pendingKey) {
          try {
            const raw = localStorage.getItem(pendingKey);
            const queued = raw ? JSON.parse(raw) : {};
            queued[String(entry.questionId)] = bodyPayload;
            localStorage.setItem(pendingKey, JSON.stringify(queued));
          } catch {
            // ignore storage limit
          }
        }
      }
    },
    [attemptId, navigate, pendingKey]
  );

  const currentQuestion = payload?.questions[currentIdx];

  const getCurrentResponse = (q: ExamQuestionItem): SavedResponse =>
    responses[q.questionId] ?? {
      questionId: q.questionId,
      selectedOptionKeys: [],
      numericalAnswer: '',
      status: 'not_visited',
      timeSpentSeconds: 0,
    };

  const hasAnswer = (q: ExamQuestionItem, r: SavedResponse): boolean =>
    q.questionType === 'numerical'
      ? (r.numericalAnswer ?? '').trim() !== ''
      : r.selectedOptionKeys.length > 0;

  const commitAndGo = (
    nextIdx: number,
    explicitStatus?: ResponseStatus,
    overrideResp?: Partial<SavedResponse>
  ) => {
    if (!payload || !currentQuestion) return;
    const elapsed = Math.max(0, Math.round((Date.now() - questionStartTimeRef.current) / 1000));
    const existing = getCurrentResponse(currentQuestion);
    const merged: SavedResponse = {
      ...existing,
      ...overrideResp,
      timeSpentSeconds: existing.timeSpentSeconds + elapsed,
    };

    const answered = hasAnswer(currentQuestion, merged);
    const resolvedStatus: ResponseStatus =
      explicitStatus ??
      (merged.status === 'marked_for_review' || merged.status === 'answered_and_marked'
        ? answered
          ? 'answered_and_marked'
          : 'marked_for_review'
        : answered
          ? 'answered'
          : 'not_answered');

    merged.status = resolvedStatus;

    setResponses((prev) => ({ ...prev, [currentQuestion.questionId]: merged }));
    const clampedIdx = Math.max(0, Math.min(payload.questions.length - 1, nextIdx));
    const targetOrder = payload.questions[clampedIdx]?.order;
    persistResponse(merged, targetOrder);

    questionStartTimeRef.current = Date.now();
    setCurrentIdx(clampedIdx);
    setPaletteOpen(false);
  };

  const handleToggleOption = (key: string) => {
    if (!currentQuestion) return;
    const existing = getCurrentResponse(currentQuestion);
    let nextKeys: string[];
    if (currentQuestion.questionType === 'multiple_choice') {
      nextKeys = existing.selectedOptionKeys.includes(key)
        ? existing.selectedOptionKeys.filter((k) => k !== key)
        : [...existing.selectedOptionKeys, key];
    } else {
      nextKeys = [key];
    }
    const updated: SavedResponse = {
      ...existing,
      selectedOptionKeys: nextKeys,
    };
    setResponses((prev) => ({ ...prev, [currentQuestion.questionId]: updated }));
  };

  const handleNumericalChange = (value: string) => {
    if (!currentQuestion) return;
    const existing = getCurrentResponse(currentQuestion);
    setResponses((prev) => ({
      ...prev,
      [currentQuestion.questionId]: { ...existing, numericalAnswer: value },
    }));
  };

  const handleSaveAndNext = () => {
    if (!payload || !currentQuestion) return;
    const existing = getCurrentResponse(currentQuestion);
    const answered = hasAnswer(currentQuestion, existing);
    const nextIdx = currentIdx < payload.questions.length - 1 ? currentIdx + 1 : currentIdx;
    commitAndGo(nextIdx, answered ? 'answered' : 'not_answered');
  };

  const handleMarkReviewAndNext = () => {
    if (!payload || !currentQuestion) return;
    const existing = getCurrentResponse(currentQuestion);
    const answered = hasAnswer(currentQuestion, existing);
    const nextIdx = currentIdx < payload.questions.length - 1 ? currentIdx + 1 : currentIdx;
    commitAndGo(nextIdx, answered ? 'answered_and_marked' : 'marked_for_review');
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    const cleared: SavedResponse = {
      ...getCurrentResponse(currentQuestion),
      selectedOptionKeys: [],
      numericalAnswer: '',
      status: 'not_answered',
    };
    setResponses((prev) => ({ ...prev, [currentQuestion.questionId]: cleared }));
    persistResponse(cleared, currentQuestion.order);
  };

  const toggleBookmark = async () => {
    if (!currentQuestion) return;
    const qId = currentQuestion.questionId;
    const isBm = bookmarks.has(qId);
    try {
      if (isBm) {
        await authFetch(`/api/bookmarks/${qId}`, { method: 'DELETE' });
        setBookmarks((prev) => {
          const next = new Set(prev);
          next.delete(qId);
          return next;
        });
      } else {
        await authFetch('/api/bookmarks', {
          method: 'POST',
          body: JSON.stringify({ questionId: qId }),
        });
        setBookmarks((prev) => new Set(prev).add(qId));
      }
    } catch {
      // non-fatal
    }
  };

  const summary = useMemo(() => {
    const counts = {
      answered: 0,
      not_answered: 0,
      marked_for_review: 0,
      answered_and_marked: 0,
      not_visited: 0,
    };
    if (!payload) return counts;
    for (const q of payload.questions) {
      const st = responses[q.questionId]?.status ?? 'not_visited';
      counts[st] += 1;
    }
    return counts;
  }, [payload, responses]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#102A43]/20 border-t-[#2563EB] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Loading examination workspace...</p>
        </div>
      </div>
    );
  }

  if (error && !payload) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
        <div className="bg-white rounded-xl border border-red-200 p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#102A43]">Session unavailable</h1>
          <p className="text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] rounded-lg"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!payload || !currentQuestion) return null;

  const activeResp = getCurrentResponse(currentQuestion);
  const currentSection = payload.sections.find((s) => s.id === currentQuestion.sectionId);
  const lowTime = payload.attempt.mode === 'timed' && remainingSeconds <= 300;

  const renderPaletteContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-[#102A43]">Question Palette</p>
          <p className="text-xs text-slate-500">{profile?.fullName || 'Candidate'}</p>
        </div>
        <button
          type="button"
          onClick={() => setPaletteOpen(false)}
          className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close question palette"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Status Summary Legend */}
      <div className="p-4 border-b border-slate-200 grid grid-cols-2 gap-2.5 text-[11px] text-slate-700">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded bg-[#16A34A] text-white font-mono font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
            {summary.answered}
          </span>
          <span>Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded bg-[#DC2626] text-white font-mono font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
            {summary.not_answered}
          </span>
          <span>Not Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded bg-slate-200 text-slate-700 font-mono font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
            {summary.not_visited}
          </span>
          <span>Not Visited</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded bg-[#9333EA] text-white font-mono font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
            {summary.marked_for_review}
          </span>
          <span>Marked Review</span>
        </div>
        <div className="col-span-2 flex items-center gap-2">
          <span className="relative w-6 h-6 rounded bg-[#16A34A] text-white font-mono font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
            {summary.answered_and_marked}
            <span className="w-2 h-2 rounded-full bg-[#9333EA] border border-white absolute -top-0.5 -right-0.5" />
          </span>
          <span>Answered &amp; Marked for Review</span>
        </div>
      </div>

      {/* Question Number Buttons */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-5 gap-2.5">
          {payload.questions.map((q, idx) => {
            const st = responses[q.questionId]?.status ?? 'not_visited';
            return (
              <button
                key={q.questionId}
                type="button"
                onClick={() => commitAndGo(idx)}
                className={`relative h-10 rounded-lg font-mono text-sm font-semibold tabular-nums transition-colors ${getPaletteClass(
                  st,
                  idx === currentIdx
                )}`}
              >
                {q.order}
                {st === 'answered_and_marked' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#9333EA] border border-white absolute -top-1 -right-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => {
            setPaletteOpen(false);
            setSubmitModalOpen(true);
          }}
          className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
        >
          Submit Test
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-[#172B4D]">
      {/* Compact CBT Examination Header */}
      <header className="sticky top-0 z-30 bg-[#102A43] text-white h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
            {payload.exam.title}
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-200 truncate">
            Grade {payload.exam.grade} · {currentSection?.name || currentQuestion.subjectName} ·{' '}
            <span className="tabular-nums">
              {summary.answered + summary.answered_and_marked}/{payload.questions.length} answered
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {savingStatus === 'offline' && (
            <span className="inline-flex items-center gap-1 text-xs text-amber-300" title="Saved locally until reconnected">
              <WifiOff className="w-4 h-4" />
              <span className="hidden md:inline">Offline</span>
            </span>
          )}
          {savingStatus === 'saved' && (
            <span className="hidden md:inline text-xs text-slate-300">Saved</span>
          )}

          {payload.monitoring?.enabled && monitoring.fullscreenSupported && !monitoring.isFullscreen && (
            <button
              type="button"
              onClick={monitoring.enterFullscreen}
              title="Enter fullscreen mode"
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Fullscreen</span>
            </button>
          )}

          {payload.attempt.mode === 'timed' ? (
            <div
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-mono text-xs sm:text-sm font-semibold tabular-nums ${
                lowTime ? 'bg-[#DC2626] text-white' : 'bg-white/15 text-white'
              }`}
              aria-live="polite"
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{formatDuration(remainingSeconds)}</span>
            </div>
          ) : (
            <div className="px-2.5 py-1.5 rounded-lg bg-white/15 text-xs font-medium text-blue-100 whitespace-nowrap">
              Untimed
            </div>
          )}

          <button
            type="button"
            onClick={() => setSubmitModalOpen(true)}
            className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white whitespace-nowrap"
          >
            Submit Test
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white"
            aria-label="Open question palette"
          >
            <Grid className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Section Tabs */}
      {payload.sections.length > 1 && (
        <div className="bg-white border-b border-slate-200 px-3 sm:px-6 overflow-x-auto">
          <div className="flex items-center gap-2 py-2 min-w-max">
            {payload.sections.map((sec) => {
              const active = sec.id === currentQuestion.sectionId;
              const firstIdx = payload.questions.findIndex((q) => q.sectionId === sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => firstIdx >= 0 && commitAndGo(firstIdx)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F4F7FB] text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {sec.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-w-0">
        {/* Question Canvas */}
        <main className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {payload.monitoring?.enabled && monitoring.interruptionCount > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Monitoring notice: <strong>{monitoring.interruptionCount}</strong> interruption(s) recorded
                    {monitoring.flagged ? ' — flagged for administrator review.' : '.'}
                  </span>
                </span>
                {monitoring.fullscreenSupported && !monitoring.isFullscreen && (
                  <button
                    type="button"
                    onClick={monitoring.enterFullscreen}
                    className="font-semibold text-[#102A43] hover:underline"
                  >
                    Return to Fullscreen
                  </button>
                )}
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {/* Question Metadata Bar */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                  <span className="font-mono font-bold text-[#102A43] text-sm">
                    Q{currentQuestion.order}.
                  </span>
                  <span>{currentQuestion.subjectName}</span>
                  <span>·</span>
                  <span>{QUESTION_TYPE_LABELS[currentQuestion.questionType]}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums text-[#16A34A]">
                    +{currentQuestion.correctMarks}
                  </span>
                  <span>/</span>
                  <span className="font-mono tabular-nums text-[#DC2626]">
                    {currentQuestion.incorrectMarks}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleBookmark}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#2563EB] whitespace-nowrap"
                >
                  {bookmarks.has(currentQuestion.questionId) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4 text-[#2563EB]" />
                      <span className="text-[#2563EB]">Bookmarked</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      <span>Bookmark</span>
                    </>
                  )}
                </button>
              </div>

              {/* Question Body */}
              <div className="p-4 sm:p-6 space-y-6">
                <div className="text-[15px] sm:text-base text-[#172B4D] leading-relaxed">
                  <MathText text={currentQuestion.prompt} />
                </div>

                {currentQuestion.imageUrl && (
                  <figure className="space-y-1.5">
                    <img
                      src={currentQuestion.imageUrl}
                      alt={currentQuestion.diagramCaption || `Diagram for question ${currentQuestion.order}`}
                      referrerPolicy="no-referrer"
                      className="max-h-80 rounded-lg border border-slate-200 bg-white"
                    />
                    {currentQuestion.diagramCaption && (
                      <figcaption className="text-xs text-slate-500">
                        {currentQuestion.diagramCaption}
                      </figcaption>
                    )}
                  </figure>
                )}

                {/* Answer Controls */}
                {currentQuestion.questionType === 'numerical' ? (
                  <div className="max-w-xs space-y-2">
                    <label
                      htmlFor="numerical-input"
                      className="block text-xs font-semibold text-[#102A43]"
                    >
                      Enter your numerical answer
                    </label>
                    <input
                      id="numerical-input"
                      type="number"
                      step="any"
                      value={activeResp.numericalAnswer ?? ''}
                      onChange={(e) => handleNumericalChange(e.target.value)}
                      placeholder="Type a number..."
                      className="w-full px-4 py-3 text-base font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                    <p className="text-xs text-slate-500">
                      Accepts integer or decimal values.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentQuestion.questionType === 'multiple_choice' && (
                      <p className="text-xs font-medium text-[#2563EB]">
                        One or more options may be correct. Select all that apply.
                      </p>
                    )}
                    {currentQuestion.options.map((opt) => {
                      const selected = activeResp.selectedOptionKeys.includes(opt.optionKey);
                      return (
                        <button
                          key={opt.optionKey}
                          type="button"
                          onClick={() => handleToggleOption(opt.optionKey)}
                          className={`w-full min-h-[52px] text-left p-4 rounded-xl border transition-colors flex items-start gap-3 ${
                            selected
                              ? 'border-[#2563EB] bg-blue-50 text-[#102A43]'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-[#172B4D]'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 ${
                              currentQuestion.questionType === 'multiple_choice' ? 'rounded-md' : 'rounded-full'
                            } border text-xs font-mono font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                : 'bg-white border-slate-300 text-slate-600'
                            }`}
                          >
                            {opt.optionKey}
                          </span>
                          <div className="flex-1 text-sm sm:text-[15px] leading-relaxed">
                            <MathText text={opt.optionText} />
                            {opt.imageUrl && (
                              <img
                                src={opt.imageUrl}
                                alt={`Option ${opt.optionKey}`}
                                referrerPolicy="no-referrer"
                                className="mt-2 max-h-40 rounded border border-slate-200"
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Bottom Control Bar */}
          <footer className="sticky bottom-0 z-20 bg-white border-t border-slate-200 px-3 sm:px-6 py-3">
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => commitAndGo(currentIdx - 1)}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#102A43] bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 rounded-lg disabled:opacity-40 whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearResponse}
                  className="px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:text-[#DC2626] hover:bg-red-50 border border-slate-200 rounded-lg whitespace-nowrap"
                >
                  Clear Response
                </button>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkReviewAndNext}
                  className="px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#9333EA] hover:bg-[#7E22CE] rounded-lg whitespace-nowrap"
                >
                  Mark for Review
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndNext}
                  className="inline-flex items-center justify-center gap-1 px-3.5 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg whitespace-nowrap"
                >
                  <span>Save &amp; Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="sm:hidden w-full py-2.5 text-xs font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg"
              >
                Submit Test
              </button>
            </div>
          </footer>
        </main>

        {/* Desktop Right Question Palette */}
        <aside className="hidden lg:flex lg:flex-col lg:w-80 bg-white border-l border-slate-200 shrink-0 sticky top-16 h-[calc(100vh-4rem)]">
          {renderPaletteContent()}
        </aside>
      </div>

      {/* Mobile/Tablet Slide-Out Palette Drawer */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-[#102A43]/60"
            onClick={() => setPaletteOpen(false)}
          />
          <aside className="relative w-80 max-w-[90vw] bg-white h-full shadow-2xl">
            {renderPaletteContent()}
          </aside>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {submitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/60">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-xl">
            <div>
              <h2 className="font-display text-xl font-bold text-[#102A43]">
                Submit Examination?
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Once submitted, your answers will be graded on the server and cannot be changed.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center py-3 border-y border-slate-100">
              <div>
                <p className="font-mono text-lg font-bold text-[#16A34A] tabular-nums">
                  {summary.answered + summary.answered_and_marked}
                </p>
                <p className="text-xs text-slate-500">Answered</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#9333EA] tabular-nums">
                  {summary.marked_for_review + summary.answered_and_marked}
                </p>
                <p className="text-xs text-slate-500">Review</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#DC2626] tabular-nums">
                  {summary.not_answered + summary.not_visited}
                </p>
                <p className="text-xs text-slate-500">Remaining</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSubmitModalOpen(false)}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Activity Monitoring Warning Dialog (Non-disqualifying, timer continues) */}
      {monitoring.activeWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102A43]/65">
          <div className="bg-white rounded-xl border border-amber-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className={`w-6 h-6 shrink-0 mt-0.5 ${
                  monitoring.activeWarning.level >= 3 ? 'text-[#DC2626]' : 'text-amber-600'
                }`}
              />
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-bold text-[#102A43]">
                  {monitoring.activeWarning.message}
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  Detected event: {monitoring.activeWarning.eventLabel}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {monitoring.activeWarning.detail}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {monitoring.fullscreenSupported && !monitoring.isFullscreen && (
                <button
                  type="button"
                  onClick={async () => {
                    await monitoring.enterFullscreen();
                    monitoring.dismissWarning();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#102A43] bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Enter Fullscreen &amp; Continue
                </button>
              )}
              <button
                type="button"
                onClick={monitoring.dismissWarning}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg"
              >
                Continue Examination
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
