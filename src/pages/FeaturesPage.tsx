import React from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  Lock,
  Smartphone,
  Sigma,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

const FEATURES = [
  {
    icon: Clock,
    title: 'Server-Authoritative Countdown',
    description:
      'Every timed mock test stores start and end timestamps on the server. Refreshing the browser or temporarily disconnecting never resets remaining time.',
  },
  {
    icon: CheckSquare,
    title: 'Full CBT Palette & Controls',
    description:
      'Navigate seamlessly with Save & Next, Mark for Review & Next, Clear Response, Previous, and a five-state colour-coded question palette.',
  },
  {
    icon: Sigma,
    title: 'KaTeX Equation Rendering',
    description:
      'Mathematical expressions, fractions, exponents, and physics units render sharply across desktop, tablet, and phone viewports.',
  },
  {
    icon: Smartphone,
    title: 'Mobile-First Exam Workspace',
    description:
      'On phones, the timer stays pinned while the question palette opens cleanly in a slide-out drawer with large touch-friendly option cards.',
  },
  {
    icon: BarChart3,
    title: 'Server-Graded Analytics',
    description:
      'Automatic calculation of positive, negative, and unattempted marks alongside subject-wise performance charts and weak-topic identification.',
  },
  {
    icon: Bookmark,
    title: 'Bookmarks & Daily Challenge',
    description:
      'Save challenging questions for revision and sharpen daily habits with Grade 6 and Grade 9 Question of the Day drills.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Verified Paper Imports',
    description:
      'Administrators can upload CSV or Excel question sheets and archive PDF papers with mandatory review before publication.',
  },
  {
    icon: Lock,
    title: 'Protected Answer Keys',
    description:
      'Correct answers and explanations live in a separate database table and stay strictly inaccessible during an active examination attempt.',
  },
];

export const FeaturesPage: React.FC = () => {
  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-2xl mb-12">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
            Platform Features
          </h1>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Built to mirror professional computer-based testing workflows while giving students, teachers, and administrators complete clarity and reliability.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white p-6 rounded-xl border border-slate-200 space-y-3"
              >
                <Icon className="w-5 h-5 text-[#2563EB]" />
                <h2 className="font-display text-base font-bold text-[#102A43]">
                  {f.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {f.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 p-8 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#102A43]">
              Experience the computer-based exam workspace
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Create an account to attempt Grade 6 and Grade 9 practice mocks with instant server-side evaluation.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Start Practising
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
};
