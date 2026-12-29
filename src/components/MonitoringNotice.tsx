import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { MonitoringPolicy } from '../types';

interface MonitoringNoticeProps {
  policy?: MonitoringPolicy | null;
}

export const MonitoringNotice: React.FC<MonitoringNoticeProps> = ({ policy }) => {
  if (policy && !policy.enabled) return null;

  const w1 = policy?.warning1Threshold ?? 1;
  const w2 = policy?.warning2Threshold ?? 2;
  const flag = policy?.flagThreshold ?? 3;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm text-[#172B4D]">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <p className="font-semibold text-[#102A43]">
            Examination Activity Monitoring is Enabled
          </p>
          <p className="text-slate-700 leading-relaxed">
            During this examination, only standard browser-observable events are recorded with server timestamps:
            tab visibility changes, browser window focus/blur, fullscreen entry/exit, copy attempts on the exam page,
            and paste attempts inside answer fields.
          </p>
          <p className="text-slate-700 leading-relaxed">
            <strong>Warning Policy:</strong> Interruption {w1} shows <strong>Warning 1</strong>, interruption {w2}{' '}
            shows <strong>Warning 2</strong>, and interruption {flag} flags the attempt for administrator review.
            You are <strong>never automatically disqualified</strong> by browser visibility events, and your server timer continues running.
          </p>
          <p className="text-[11px] text-slate-600">
            Privacy guarantee: EXAM ARENA does not scan your device, identify other apps, read messages, capture screenshots, log keystrokes outside answer fields, or access your camera or microphone.
          </p>
        </div>
      </div>
    </div>
  );
};
