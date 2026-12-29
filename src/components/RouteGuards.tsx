import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PublicLayout } from './PublicLayout';

const FullSpinner: React.FC = () => (
  <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-[#102A43]/20 border-t-[#2563EB] rounded-full animate-spin" />
  </div>
);

export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullSpinner />;
  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  return <>{children}</>;
};

export const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, adminExists, loading, claimAdmin } = useAuth();
  const location = useLocation();
  const [setupCode, setSetupCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (loading) return <FullSpinner />;
  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  if (profile?.role === 'admin') {
    return <>{children}</>;
  }

  const onClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await claimAdmin(setupCode);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to claim administrator role.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#102A43]">
            <ShieldAlert className="w-6 h-6 text-[#2563EB]" />
            <h1 className="font-display text-xl font-bold">
              {adminExists ? 'Administrator access required' : 'Initial administrator setup'}
            </h1>
          </div>

          {!adminExists ? (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                You are signed in as <strong>{profile?.email}</strong>. Click the button below to activate this account as the platform administrator.
              </p>
              {err && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{err}</span>
                </div>
              )}
              <form onSubmit={onClaim} className="space-y-4">
                <details className="text-xs text-slate-500">
                  <summary className="cursor-pointer hover:text-[#102A43] select-none">
                    Have an optional setup code?
                  </summary>
                  <div className="pt-2 space-y-1.5">
                    <label htmlFor="setup-code" className="block text-xs font-medium text-[#172B4D]">
                      Setup code (leave blank if you did not set ADMIN_SETUP_CODE)
                    </label>
                    <input
                      id="setup-code"
                      type="password"
                      value={setupCode}
                      onChange={(e) => setSetupCode(e.target.value)}
                      placeholder="Leave blank if not configured"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                </details>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors disabled:opacity-60"
                >
                  {busy ? 'Activating...' : 'Activate Administrator Account'}
                </button>
              </form>
            </>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              Your account does not have administrator permissions. Student accounts cannot access question banks, examination management, or other students’ results.
            </p>
          )}
        </div>
      </div>
    </PublicLayout>
  );
};
