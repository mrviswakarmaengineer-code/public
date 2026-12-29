import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '../lib/firebase';
import type { MonitoringEventType, MonitoringPolicy } from '../types';

interface QueuedEvent {
  eventType: MonitoringEventType;
  durationMs: number | null;
  clientTimestamp: string;
  contextTag: 'PAGE' | 'INPUT' | 'TEXTAREA' | 'OPTION' | 'SYSTEM';
  source: 'offline_flush';
}

export interface MonitoringState {
  interruptionCount: number;
  warningLevel: number;
  flagged: boolean;
  activeWarning: {
    level: number;
    message: string;
    detail: string;
    eventLabel: string;
  } | null;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
}

interface UseExamMonitoringOptions {
  attemptId?: string;
  active: boolean;
  enabled: boolean;
  policy?: MonitoringPolicy;
  initialCount?: number;
  initialWarningLevel?: number;
  initialFlagged?: boolean;
}

const EVENT_FRIENDLY: Record<MonitoringEventType, string> = {
  tab_hidden: 'Tab switch or page hidden',
  tab_visible: 'Returned to examination tab',
  window_blur: 'Browser window lost focus',
  window_focus: 'Browser window regained focus',
  fullscreen_enter: 'Entered fullscreen mode',
  fullscreen_exit: 'Exited fullscreen mode',
  copy_attempt: 'Copy action detected on the exam page',
  paste_attempt: 'Paste action detected in an answer field',
};

function getContextTag(target: EventTarget | null): 'PAGE' | 'INPUT' | 'TEXTAREA' | 'OPTION' | 'SYSTEM' {
  if (!(target instanceof HTMLElement)) return 'PAGE';
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT') return 'INPUT';
  if (tag === 'TEXTAREA') return 'TEXTAREA';
  return 'PAGE';
}

function warningCopy(level: number, count: number, policy?: MonitoringPolicy) {
  const flagThreshold = policy?.flagThreshold ?? 3;
  if (level >= 3 || count >= flagThreshold) {
    return {
      message: 'Attempt Flagged for Administrator Review',
      detail: `Multiple examination interruptions (${count}) were recorded. You may continue and submit your test normally — your attempt is not disqualified automatically, and an administrator will review the event log.`,
    };
  }
  if (level === 2) {
    return {
      message: 'Warning 2: Second Interruption Detected',
      detail: `Please stay on the examination screen until you finish. Further interruptions (reaching ${flagThreshold}) will flag this attempt for administrator review. Your timer is still running and your answers are autosaved.`,
    };
  }
  return {
    message: 'Warning 1: Examination Interruption Detected',
    detail:
      'Leaving the exam tab, exiting fullscreen, or using copy/paste is recorded during active examinations. Please remain on this screen. Your timer was not reset and your saved answers are safe.',
  };
}

export function useExamMonitoring({
  attemptId,
  active,
  enabled,
  policy,
  initialCount = 0,
  initialWarningLevel = 0,
  initialFlagged = false,
}: UseExamMonitoringOptions) {
  const [interruptionCount, setInterruptionCount] = useState(initialCount);
  const [warningLevel, setWarningLevel] = useState(initialWarningLevel);
  const [flagged, setFlagged] = useState(initialFlagged);
  const [activeWarning, setActiveWarning] = useState<MonitoringState['activeWarning']>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement.requestFullscreen === 'function' &&
    Boolean(document.fullscreenEnabled ?? true);

  const hiddenAtRef = useRef<number | null>(null);
  const blurredAtRef = useRef<number | null>(null);
  const wasFullscreenRef = useRef<boolean>(false);
  const pendingWarningRef = useRef<{
    level: number;
    count: number;
    eventType: MonitoringEventType;
  } | null>(null);
  const localQueueKey = attemptId ? `exam_arena_mon_${attemptId}` : '';

  // Sync server-loaded baseline state on refresh
  useEffect(() => {
    setInterruptionCount(initialCount);
    setWarningLevel(initialWarningLevel);
    setFlagged(initialFlagged);
  }, [initialCount, initialWarningLevel, initialFlagged]);

  const enqueueOffline = useCallback(
    (item: QueuedEvent) => {
      if (!localQueueKey) return;
      try {
        const raw = localStorage.getItem(localQueueKey);
        const list: QueuedEvent[] = raw ? JSON.parse(raw) : [];
        if (list.length < 100) {
          list.push(item);
          localStorage.setItem(localQueueKey, JSON.stringify(list));
        }
      } catch {
        // ignore storage quota errors
      }
    },
    [localQueueKey]
  );

  const applyServerResult = useCallback(
    (
      data: {
        countedAsWarning?: boolean;
        interruptionCount?: number;
        warningLevel?: number;
        flagged?: boolean;
      },
      eventType: MonitoringEventType,
      deferModal: boolean
    ) => {
      if (typeof data.interruptionCount === 'number') setInterruptionCount(data.interruptionCount);
      if (typeof data.warningLevel === 'number') setWarningLevel(data.warningLevel);
      if (typeof data.flagged === 'boolean') setFlagged(data.flagged);

      if (data.countedAsWarning && (data.warningLevel ?? 0) > 0) {
        const lvl = data.warningLevel!;
        const cnt = data.interruptionCount ?? 1;
        const stillAway =
          deferModal &&
          typeof document !== 'undefined' &&
          (document.visibilityState === 'hidden' || !document.hasFocus());
        if (stillAway) {
          pendingWarningRef.current = { level: lvl, count: cnt, eventType };
        } else {
          const copy = warningCopy(lvl, cnt, policy);
          setActiveWarning({
            level: lvl,
            message: copy.message,
            detail: copy.detail,
            eventLabel: EVENT_FRIENDLY[eventType],
          });
        }
      }
    },
    [policy]
  );

  const flushMonitoringQueue = useCallback(async () => {
    if (!attemptId || !localQueueKey || !enabled) return;
    try {
      const raw = localStorage.getItem(localQueueKey);
      if (!raw) return;
      const list: QueuedEvent[] = JSON.parse(raw);
      if (!Array.isArray(list) || list.length === 0) return;

      const remaining: QueuedEvent[] = [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        try {
          const res = await authFetch(`/api/attempts/${attemptId}/monitoring-events`, {
            method: 'POST',
            body: JSON.stringify(item),
          });
          if (!res.ok) {
            if (res.status >= 500) {
              remaining.push(...list.slice(i));
              break;
            }
            continue;
          }
          const data = await res.json();
          applyServerResult(data, item.eventType, false);
        } catch {
          remaining.push(...list.slice(i));
          break;
        }
      }
      if (remaining.length === 0) {
        localStorage.removeItem(localQueueKey);
      } else {
        localStorage.setItem(localQueueKey, JSON.stringify(remaining));
      }
    } catch {
      // ignore corrupted storage
    }
  }, [attemptId, enabled, localQueueKey, applyServerResult]);

  const sendEvent = useCallback(
    async (
      eventType: MonitoringEventType,
      durationMs: number | null = null,
      contextTag: 'PAGE' | 'INPUT' | 'TEXTAREA' | 'OPTION' | 'SYSTEM' = 'PAGE',
      deferModal = false
    ) => {
      if (!attemptId || !active || !enabled) return;
      const payload = {
        eventType,
        durationMs,
        clientTimestamp: new Date().toISOString(),
        contextTag,
        source: 'live' as const,
      };
      try {
        const res = await authFetch(`/api/attempts/${attemptId}/monitoring-events`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          if (res.status >= 500) {
            enqueueOffline({ ...payload, source: 'offline_flush' });
          }
          return;
        }
        const data = await res.json();
        applyServerResult(data, eventType, deferModal);
      } catch {
        enqueueOffline({ ...payload, source: 'offline_flush' });
      }
    },
    [attemptId, active, enabled, enqueueOffline, applyServerResult]
  );

  // Flush any queued offline monitoring events on reconnect
  useEffect(() => {
    if (!active || !enabled) return;
    flushMonitoringQueue();
    const onOnline = () => {
      flushMonitoringQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [active, enabled, flushMonitoringQueue]);

  // Attach browser-observable event listeners (Page Visibility, Focus/Blur, Fullscreen, Clipboard)
  useEffect(() => {
    if (!attemptId || !active || !enabled) return;

    const showPendingReturnWarning = (fallbackEvent: MonitoringEventType) => {
      const pending = pendingWarningRef.current;
      if (!pending) return;
      pendingWarningRef.current = null;
      const copy = warningCopy(pending.level, pending.count, policy);
      setActiveWarning({
        level: pending.level,
        message: copy.message,
        detail: copy.detail,
        eventLabel: EVENT_FRIENDLY[pending.eventType || fallbackEvent],
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        sendEvent('tab_hidden', null, 'PAGE', true);
      } else {
        const duration = hiddenAtRef.current ? Date.now() - hiddenAtRef.current : null;
        hiddenAtRef.current = null;
        sendEvent('tab_visible', duration, 'PAGE', false);
        showPendingReturnWarning('tab_hidden');
      }
    };

    const onBlur = () => {
      if (document.visibilityState === 'hidden') {
        // Visibility handler already captured this transition; still log for completeness (server dedupes count)
        blurredAtRef.current = Date.now();
        sendEvent('window_blur', null, 'PAGE', true);
        return;
      }
      blurredAtRef.current = Date.now();
      sendEvent('window_blur', null, 'PAGE', true);
    };

    const onFocus = () => {
      const duration = blurredAtRef.current ? Date.now() - blurredAtRef.current : null;
      blurredAtRef.current = null;
      if (duration !== null) {
        sendEvent('window_focus', duration, 'PAGE', false);
      }
      showPendingReturnWarning('window_blur');
    };

    const onFullscreenChange = () => {
      const nowFull = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFull);
      if (nowFull && !wasFullscreenRef.current) {
        wasFullscreenRef.current = true;
        sendEvent('fullscreen_enter', null, 'SYSTEM', false);
      } else if (!nowFull && wasFullscreenRef.current) {
        wasFullscreenRef.current = false;
        sendEvent('fullscreen_exit', null, 'SYSTEM', false);
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      // Never inspect or store copied text content!
      sendEvent('copy_attempt', null, getContextTag(e.target), false);
    };

    const onPaste = (e: ClipboardEvent) => {
      // Record paste attempts strictly inside answer input/textarea fields; NEVER read clipboard text!
      const tag = getContextTag(e.target);
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        sendEvent('paste_attempt', null, tag, false);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
    };
  }, [attemptId, active, enabled, sendEvent, policy]);

  const enterFullscreen = useCallback(async () => {
    if (!fullscreenSupported) return false;
    try {
      await document.documentElement.requestFullscreen();
      return true;
    } catch {
      return false;
    }
  }, [fullscreenSupported]);

  const dismissWarning = useCallback(() => {
    setActiveWarning(null);
  }, []);

  return {
    interruptionCount,
    warningLevel,
    flagged,
    activeWarning,
    isFullscreen,
    fullscreenSupported,
    enterFullscreen,
    dismissWarning,
    flushMonitoringQueue,
  };
}
