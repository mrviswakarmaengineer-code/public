import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { CATEGORY_LABELS, type ExamCategory, type SubjectItem } from '../types';

export const CategoriesPage: React.FC = () => {
  const [grade, setGrade] = useState<6 | 9>(9);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/curriculum?grade=${grade}`)
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load curriculum.');
        return res.json();
      })
      .then((data) => {
        if (active) {
          setSubjects(data.subjects || []);
          setError(null);
        }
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
  }, [grade]);

  const categories: ExamCategory[] = ['olympiad', 'dav_olympiad'];

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              Examination Categories
            </h1>
            <p className="mt-2 text-slate-600">
              Grade 6 and Grade 9 focus on Olympiad preparation. JEE Main and JEE Advanced are for Intermediate students (Class 11 and Class 12).
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg shrink-0 self-start">
            {[6, 9].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g as 6 | 9)}
                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  grade === g
                    ? 'bg-[#102A43] text-white'
                    : 'text-slate-600 hover:text-[#102A43]'
                }`}
              >
                Grade {g}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-12">
            {categories.map((cat) => {
              const catSubjects = subjects.filter((s) => s.category === cat);
              return (
                <section key={cat} className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <h2 className="font-display text-2xl font-bold text-[#102A43]">
                      {CATEGORY_LABELS[cat]}
                    </h2>
                    <Link
                      to={`/exams?grade=${grade}&category=${cat}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                    >
                      <span>View Grade {grade} tests</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {catSubjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-3"
                      >
                        <h3 className="font-display text-lg font-bold text-[#102A43]">
                          {sub.name}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {sub.description}
                        </p>
                        <div className="pt-2 border-t border-slate-100 mt-auto">
                          <p className="text-xs font-medium text-slate-500 mb-2">
                            Chapters ({sub.chapters.length})
                          </p>
                          <ul className="space-y-1 text-sm text-[#172B4D]">
                            {sub.chapters.map((ch) => (
                              <li key={ch.id} className="truncate">
                                · {ch.name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
