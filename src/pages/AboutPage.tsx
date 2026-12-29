import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';

export const AboutPage: React.FC = () => {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
            About EXAM ARENA
          </h1>
          <p className="mt-3 text-lg text-slate-600 leading-relaxed">
            Practice. Challenge. Improve. Achieve.
          </p>
        </div>

        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#102A43]">
            Our Purpose
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            EXAM ARENA provides Grade 6 and Grade 9 learners with a calm, focused, computer-based environment to practise conceptual science, mathematics, and logical reasoning. By familiarizing students early with timed palettes, negative marking rules, and structured review, the platform helps learners concentrate on thinking clearly under exam conditions.
          </p>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#102A43]">
            Academic Honesty &amp; Affiliation Notice
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            All examinations on EXAM ARENA are independent, age-appropriate practice assessments inspired by competitive formats such as JEE Main, JEE Advanced, and national Mathematics, Science, and Reasoning Olympiads. EXAM ARENA is not affiliated with, endorsed by, or an official examination of NTA, IITs, or Olympiad organizing bodies.
          </p>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#102A43]">
            Student Privacy &amp; Data Protection
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Every student account accesses only its own attempts, bookmarks, and results. Administrator controls are protected on the server by role verification, and question answer keys remain isolated from student browser requests until the allowed release window.
          </p>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/register"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
          >
            Create Student Account
          </Link>
          <Link
            to="/categories"
            className="px-5 py-2.5 text-sm font-semibold text-[#102A43] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Explore Categories
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
};
