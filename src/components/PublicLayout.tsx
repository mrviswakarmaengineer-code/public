import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { profile } = useAuth();
  const location = useLocation();

  const navLinks = [
    { label: 'Categories', to: '/categories' },
    { label: 'Features', to: '/features' },
    { label: 'About', to: '/about' },
    { label: 'Sign In', to: profile ? '/dashboard' : '/login' },
  ];

  const primaryCta = profile
    ? { label: profile.role === 'admin' ? 'Admin Console' : 'Dashboard', to: profile.role === 'admin' ? '/admin' : '/dashboard' }
    : { label: 'Start Practising', to: '/register' };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-[#172B4D]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]">
            <BrandLogo tone="dark" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#102A43] ${
                    active ? 'text-[#102A43] underline underline-offset-8 decoration-2 decoration-[#2563EB]' : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <Link
              to={primaryCta.to}
              className="whitespace-nowrap shrink-0 px-4 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors"
            >
              {primaryCta.label}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#102A43] hover:bg-slate-100 transition-colors"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="block py-2.5 px-3 text-sm font-medium text-[#172B4D] hover:bg-[#F4F7FB] rounded-lg"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={primaryCta.to}
              onClick={() => setMenuOpen(false)}
              className="block text-center mt-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg"
            >
              {primaryCta.label}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#102A43] text-slate-300 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-2 space-y-3">
              <BrandLogo tone="light" />
              <p className="text-sm text-slate-300 max-w-md leading-relaxed">
                Practice. Challenge. Improve. Achieve. Realistic computer-based mock examinations and topic-wise practice designed for Grade 6 and Grade 9 learners.
              </p>
              <p className="text-xs text-slate-400 max-w-md">
                EXAM ARENA is an independent practice platform inspired by JEE Main, JEE Advanced, and Olympiads. It is not affiliated with or an official examination of NTA, IITs, or Olympiad foundations.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white mb-3">Platform</h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li><Link to="/categories" className="hover:text-white transition-colors">Examination Categories</Link></li>
                <li><Link to="/features" className="hover:text-white transition-colors">Features</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About Exam Arena</Link></li>
                <li><Link to="/exams" className="hover:text-white transition-colors">Browse Mock Tests</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white mb-3">Accounts</h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li><Link to="/login" className="hover:text-white transition-colors">Student Login</Link></li>
                <li><Link to="/register" className="hover:text-white transition-colors">Create Student Account</Link></li>
                <li><Link to="/forgot-password" className="hover:text-white transition-colors">Password Recovery</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Administrator Console</Link></li>
              </ul>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} EXAM ARENA. All rights reserved.</span>
            <span>Grade 6 &amp; Grade 9 Competitive Practice Portal</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
