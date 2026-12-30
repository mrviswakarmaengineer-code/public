import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

const SCHOOL_ITEMS = ['Grade 6', 'Grade 9', 'DAV Olympiad', 'Other Olympiads'];
const INTERMEDIATE_ITEMS = ['Class 11', 'Class 12', 'JEE Main', 'JEE Advanced'];

const STEPS = [
  {
    number: '01',
    text: 'Select academic level and examination.',
  },
  {
    number: '02',
    text: 'Choose subjects, topics and number of questions.',
  },
  {
    number: '03',
    text: 'Attempt the examination and view your results.',
  },
];

export const HomePage: React.FC = () => {
  const { profile } = useAuth();

  const startDestination = profile ? '/exams/configure' : '/register';
  const signInDestination = profile
    ? profile.role === 'admin'
      ? '/admin'
      : '/dashboard'
    : '/login';
  const signInLabel = profile
    ? profile.role === 'admin'
      ? 'Admin'
      : 'Dashboard'
    : 'Sign In';

  const schoolDestination = '/exams/select-grade?level=school';
  const intermediateDestination = '/exams/select-grade?level=intermediate';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-[#102A43] overflow-x-clip">
      {/* Minimal Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            to="/"
            className="shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
          >
            <BrandLogo tone="dark" />
          </Link>

          <nav className="flex items-center gap-2 sm:gap-5 shrink-0" aria-label="Primary">
            <Link
              to={signInDestination}
              className="whitespace-nowrap shrink-0 text-xs sm:text-sm font-medium text-[#102A43] hover:text-[#2563EB] px-1.5 sm:px-2 py-1.5 transition-colors"
            >
              {signInLabel}
            </Link>
            <Link
              to={startDestination}
              className="whitespace-nowrap shrink-0 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] px-2.5 sm:px-4 py-2 rounded-md transition-colors"
            >
              Start Practising
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Motivational Tagline */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 text-center">
            <p className="animate-tagline-in font-display font-semibold tracking-tight text-[22px] sm:text-[26px] lg:text-[30px] leading-snug md:whitespace-nowrap">
              <span className="inline-block text-[#2563EB] transition-colors">
                Challenge Yourself.
              </span>{' '}
              <span className="inline-block">
                <span className="text-[#9333EA] transition-colors">Discover</span>{' '}
                <span className="text-[#16A34A] transition-colors">Your Potential.</span>
              </span>
            </p>
          </div>
        </section>

        {/* Home Page Banner */}
        <section className="relative overflow-hidden bg-[#102A43] border-b border-slate-200 h-[260px] sm:h-[340px] lg:h-[400px]">
          <img
            src="/assets/aistudio/image_f246930b.png"
            alt="Students smiling outdoors"
            className="w-full h-full object-cover object-[center_26%]"
          />
        </section>

        {/* Academic Level Selection + Matching Right Side Image */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] mb-6">
            Academic Level
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* School Students Panel */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-[#102A43]">
                  SCHOOL STUDENTS
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Olympiad preparation for Grade 6 and Grade 9 students, including DAV Olympiad and other Olympiads.
                </p>
                <ul className="mt-5 grid grid-cols-2 gap-y-2 gap-x-3 border-t border-slate-200 pt-4 text-sm text-[#102A43]">
                  {SCHOOL_ITEMS.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-7 pt-4 border-t border-slate-100">
                <Link
                  to={schoolDestination}
                  className="inline-flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold text-[#102A43] bg-[#F4F7FB] hover:bg-slate-200/70 border border-slate-200 rounded-md transition-colors"
                >
                  <span>Select School Level</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            {/* Intermediate Students Panel */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-[#102A43]">
                  INTERMEDIATE STUDENTS
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  JEE Main and JEE Advanced preparation for Class 11 and Class 12 intermediate students.
                </p>
                <ul className="mt-5 grid grid-cols-2 gap-y-2 gap-x-3 border-t border-slate-200 pt-4 text-sm text-[#102A43]">
                  {INTERMEDIATE_ITEMS.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-7 pt-4 border-t border-slate-100">
                <Link
                  to={intermediateDestination}
                  className="inline-flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold text-[#102A43] bg-[#F4F7FB] hover:bg-slate-200/70 border border-slate-200 rounded-md transition-colors"
                >
                  <span>Select Intermediate Level</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-[#102A43] h-[300px] md:h-auto">
              <img
                src="/assets/aistudio/image_05165711.png"
                alt="Children standing together by the garden pond"
                className="w-full h-full md:absolute md:inset-0 object-cover object-[center_22%]"
              />
            </div>
          </div>
        </section>

        {/* How It Works — Plain Numbered Steps (No Cards) */}
        <section className="bg-white border-t border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] mb-8">
              How It Works
            </h2>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className="border-t border-slate-300 pt-4"
                >
                  <span className="block font-mono text-xs font-semibold text-[#2563EB] tabular-nums">
                    {step.number}.
                  </span>
                  <p className="mt-2 text-sm sm:text-base text-[#102A43] leading-relaxed">
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      {/* Compact Portal Footer */}
      <footer className="bg-[#102A43] text-slate-300">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display font-semibold text-white tracking-tight">
              EXAM ARENA
            </span>
            <span className="text-slate-400">
              © {new Date().getFullYear()} All rights reserved.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-slate-300">
            <Link to="/exams" className="hover:text-white transition-colors">
              Mock Tests
            </Link>
            <Link to="/categories" className="hover:text-white transition-colors">
              Categories
            </Link>
            <Link to="/features" className="hover:text-white transition-colors">
              Features
            </Link>
            <Link to="/about" className="hover:text-white transition-colors">
              About
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
