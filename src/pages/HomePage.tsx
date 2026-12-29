import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, BarChart3, Clock, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

const HERO_IMG = '/src/assets/images/hero_exam_arena_1798546591430.jpg';
const GRADE_6_IMG = '/src/assets/images/grade_six_focus_1798546590768.jpg';
const GRADE_9_IMG = '/src/assets/images/grade_nine_focus_1798546592466.jpg';
const OLYMPIAD_IMG = '/src/assets/images/olympiad_geometry_1798546592779.jpg';

export const HomePage: React.FC = () => {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <p className="text-sm font-medium text-[#2563EB]">
                Practice. Challenge. Improve. Achieve.
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#102A43] leading-[1.12]">
                Practice exams for Grade 6 and Grade 9
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Take timed mock tests and subject practice sets inspired by JEE Main, JEE Advanced, and school Olympiads.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>Start Practising</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/exams"
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-[#102A43] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                >
                  View Mock Tests
                </Link>
              </div>
              <p className="text-xs text-slate-500">
                Practice platform only · Not an official JEE or Olympiad examination site
              </p>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 min-h-[260px] sm:min-h-[340px]">
                <img
                  src={HERO_IMG}
                  alt="Study desk prepared for online examination practice"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Grade 6 & Grade 9 Tracks */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            Select your grade
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Questions and mock tests match the topics taught in your grade.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
              <img
                src={GRADE_6_IMG}
                alt="Grade 6 mathematics and science study tools"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  Grade 6
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Physics, Chemistry, Mathematics, Science, and Logical Reasoning basics.
                </p>
              </div>
              <Link
                to="/exams/select-category?grade=6"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <span>Open Grade 6 exams</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
              <img
                src={GRADE_9_IMG}
                alt="Grade 9 physics prism and chemistry tools"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  Grade 9
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Motion, force, mole concept, polynomials, geometry, and reasoning puzzles.
                </p>
              </div>
              <Link
                to="/exams/select-category?grade=9"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <span>Open Grade 9 exams</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Examination Categories */}
      <section className="bg-white border-y border-slate-200/80 py-14 sm:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-10">
            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
                Three competitive exam styles
              </h2>
              <p className="mt-2 text-slate-600 max-w-2xl">
                Attempt full-length timed mocks, chapter-wise sets, topic drills, and previous question paper archives with grade-calibrated marking schemes.
              </p>
            </div>
            <div className="lg:col-span-5 hidden lg:block">
              <div className="aspect-[16/7] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={OLYMPIAD_IMG}
                  alt="Isometric geometric polyhedra on a precision grid"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl bg-[#F4F7FB] border border-slate-200 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Physics · Chemistry · Mathematics
                </p>
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  JEE Main-Style Foundation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Single-correct MCQs and numerical-value questions with configurable positive and negative marking rules (+4 / -1 patterns) and section tabs.
                </p>
              </div>
              <Link
                to="/exams?category=jee_main"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] hover:text-[#2563EB]"
              >
                <span>View mock tests</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="p-6 rounded-xl bg-[#F4F7FB] border border-slate-200 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Physics · Chemistry · Mathematics
                </p>
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  JEE Advanced-Style Foundation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Multi-concept problems featuring multiple-correct MCQs and exact numerical challenges that sharpen deduction and eliminate guesswork.
                </p>
              </div>
              <Link
                to="/exams?category=jee_advanced"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] hover:text-[#2563EB]"
              >
                <span>View mock tests</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="p-6 rounded-xl bg-[#F4F7FB] border border-slate-200 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Mathematics · Science · Reasoning
                </p>
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  Olympiad Practice Track
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Non-routine number theory, scientific inquiry, series completion, and logical deduction designed for curious young thinkers.
                </p>
              </div>
              <Link
                to="/exams?category=olympiad"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] hover:text-[#2563EB]"
              >
                <span>View mock tests</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            Engineered for authentic exam readiness
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <Clock className="w-5 h-5 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Server-Timed CBT Engine
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Countdown timers run from server timestamps so refreshing or reconnecting never resets exam time, with automatic submission on expiry.
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <BookOpen className="w-5 h-5 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Math Typesetting &amp; Palettes
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Equations render cleanly with KaTeX alongside a full colour-coded question palette supporting review flags and instant autosave.
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <BarChart3 className="w-5 h-5 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Subject &amp; Topic Analytics
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              After submission, review accuracy breakdowns, negative-marking impact, weak topics, and step-by-step explanations.
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#102A43]">
              Protected Answer Keys
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Answer keys stay isolated on the server and are never exposed during active tests. All grading happens server-side.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-t border-slate-200/80 py-14 sm:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              How it works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2 border-t-2 border-[#102A43] pt-4">
              <p className="font-mono text-xs text-slate-500 tabular-nums">01</p>
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                Select your grade &amp; track
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Create your student account, choose Grade 6 or Grade 9, and pick JEE Main-style, JEE Advanced-style, or Olympiad practice sets.
              </p>
            </div>
            <div className="space-y-2 border-t-2 border-[#2563EB] pt-4">
              <p className="font-mono text-xs text-slate-500 tabular-nums">02</p>
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                Attempt in CBT mode
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Read the instructions and marking scheme, then answer questions with Save &amp; Next, Mark for Review, and a mobile-friendly palette drawer.
              </p>
            </div>
            <div className="space-y-2 border-t-2 border-[#16A34A] pt-4">
              <p className="font-mono text-xs text-slate-500 tabular-nums">03</p>
              <h3 className="font-display text-lg font-bold text-[#102A43]">
                Review solutions &amp; improve
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Inspect server-graded scores, accuracy by subject, weak topics, and bookmark tricky problems to revisit in your permanent history.
              </p>
            </div>
          </div>

          <div className="mt-12 rounded-xl bg-[#102A43] text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl font-bold text-white">
                Ready for your first mock examination?
              </h2>
              <p className="text-sm text-slate-300">
                Sign in with your account to track every attempt, bookmark key questions, and build consistent exam confidence.
              </p>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#102A43] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Start Practising</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
