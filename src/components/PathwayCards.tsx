import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Atom,
  Award,
  BookOpen,
  ClipboardList,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import type { PathwayDefinition } from '../lib/pathways';

export interface PathwaySummary extends PathwayDefinition {
  lessonsCount: number;
  completedLessonsCount: number;
  shortcutsCount: number;
  masteredShortcutsCount: number;
  examsCount: number;
  verifiedQuestionsCount: number;
  publishedTopicsCount: number;
  attemptsCount: number;
  avgAccuracy: number;
}

const ICON_MAP = {
  award: Award,
  trophy: Trophy,
  atom: Atom,
  zap: Zap,
};

export const PathwayCards: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [pathways, setPathways] = useState<PathwaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const request = firebaseUser ? authFetch('/api/pathways') : fetch('/api/pathways');
    request
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error || `Unable to load pathways (HTTP ${res.status}).`);
        }
        return (json?.pathways ?? []) as PathwaySummary[];
      })
      .then((list) => {
        if (active) setPathways(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load examination pathways.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, retryKey]);

  return (
    <section className="mb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#102A43]">
            Examination Pathways
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Four completely separate tracks — each with Learning Mode, Shortcuts &amp; Tricks, and Exam Mode.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] mb-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold bg-white border border-red-200 rounded-lg hover:bg-red-100 self-start sm:self-center whitespace-nowrap"
          >
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {pathways.map((pathway) => {
            const Icon = ICON_MAP[pathway.iconKey] ?? Award;
            return (
              <Link
                key={pathway.key}
                to={`/pathways/${pathway.key}`}
                className="group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all flex flex-col overflow-hidden"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: pathway.accentColor }}
                />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${pathway.softBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 text-right leading-tight">
                      {pathway.targetLearners}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#102A43] mt-4 group-hover:text-[#2563EB] transition-colors">
                    {pathway.name}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5 flex-1">
                    {pathway.description}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
                    <div>
                      <div className="flex items-center justify-center gap-1 text-slate-400">
                        <BookOpen className="w-3 h-3" />
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums mt-0.5">
                        {pathway.lessonsCount}
                      </p>
                      <p className="text-[10px] text-slate-500">Lessons</p>
                    </div>
                    <div>
                      <div className="flex items-center justify-center gap-1 text-slate-400">
                        <Sparkles className="w-3 h-3" />
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums mt-0.5">
                        {pathway.shortcutsCount}
                      </p>
                      <p className="text-[10px] text-slate-500">Shortcuts</p>
                    </div>
                    <div>
                      <div className="flex items-center justify-center gap-1 text-slate-400">
                        <ClipboardList className="w-3 h-3" />
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#102A43] tabular-nums mt-0.5">
                        {pathway.examsCount}
                      </p>
                      <p className="text-[10px] text-slate-500">Mocks</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs font-semibold" style={{ color: pathway.accentColor }}>
                    <span>Open Pathway</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};
