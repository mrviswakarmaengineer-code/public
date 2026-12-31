import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  ClipboardList,
  FileUp,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Users,
  X,
  BarChart3,
  Database,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
}

const STUDENT_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Examinations', to: '/exams', icon: ClipboardList },
  { label: 'Practice', to: '/practice', icon: BookOpen },
  { label: 'Results', to: '/history', icon: History },
  { label: 'Bookmarks', to: '/bookmarks', icon: Bookmark },
  { label: 'Profile', to: '/profile', icon: User },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Students', to: '/admin/students', icon: Users },
  { label: 'Syllabus', to: '/admin/syllabus', icon: BookOpen },
  { label: 'Learning & Shortcuts', to: '/admin/content', icon: Sparkles },
  { label: 'Examinations', to: '/admin/exams', icon: ClipboardList },
  { label: 'Question Bank', to: '/admin/questions', icon: Database },
  { label: 'Question Paper Import', to: '/admin/import', icon: FileUp },
  { label: 'Results', to: '/admin/results', icon: BarChart3 },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

interface AppShellProps {
  mode: 'student' | 'admin';
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  mode,
  title,
  subtitle,
  actions,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, handleLogout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const items = mode === 'admin' ? ADMIN_NAV : STUDENT_NAV;

  const onSignOut = async () => {
    await handleLogout();
    navigate('/');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.to === '/admin' || item.to === '/dashboard'
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#172B4D] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#102A43] text-white z-30">
        <div className="h-16 px-5 flex items-center border-b border-white/10">
          <Link to="/" className="whitespace-nowrap">
            <BrandLogo tone="light" />
          </Link>
        </div>

        <div className="px-5 py-3 text-xs text-slate-400">
          {mode === 'admin' ? 'Administrator Workspace' : 'Student Portal'}
        </div>

        <div className="flex-1 overflow-y-auto py-1">{renderNavLinks()}</div>

        <div className="p-4 border-t border-white/10 space-y-2">
          {profile?.role === 'admin' && (
            <Link
              to={mode === 'admin' ? '/dashboard' : '/admin'}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-blue-200 hover:bg-white/10 transition-colors"
            >
              {mode === 'admin' ? (
                <>
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>Switch to Student View</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Open Admin Console</span>
                </>
              )}
            </Link>
          )}
          <div className="px-3 py-1">
            <p className="text-sm font-medium text-white truncate">{profile?.fullName || 'Account'}</p>
            <p className="text-xs text-slate-400 truncate">
              {profile?.role === 'admin'
                ? 'Administrator'
                : profile?.grade
                  ? `Grade ${profile.grade} · Student`
                  : 'Student'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile/Tablet Slide-Out Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#102A43]/60 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#102A43] text-white flex flex-col h-full shadow-xl">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <Link to="/" onClick={() => setSidebarOpen(false)}>
                <BrandLogo tone="light" />
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-3 text-xs text-slate-400">
              {mode === 'admin' ? 'Administrator Workspace' : 'Student Portal'}
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {renderNavLinks(() => setSidebarOpen(false))}
            </div>
            <div className="p-4 border-t border-white/10 space-y-2">
              {profile?.role === 'admin' && (
                <Link
                  to={mode === 'admin' ? '/dashboard' : '/admin'}
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-blue-200 hover:bg-white/10"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{mode === 'admin' ? 'Student View' : 'Admin Console'}</span>
                </Link>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#102A43] hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#102A43] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {actions}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation for Student Portal */}
        {mode === 'student' && (
          <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16">
            {STUDENT_NAV.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const active =
                item.to === '/dashboard'
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    active ? 'text-[#2563EB]' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-full px-1">{item.label.split(' ')[0]}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
};
