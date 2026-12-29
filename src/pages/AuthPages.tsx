import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Authentication failed.';
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/password sign-in is not yet enabled in the authentication console. Please use Google Sign-In below or enable Email/Password in Firebase Console.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email address or password. Please verify and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  return raw.replace(/^Firebase:\s*/i, '');
}

const AuthFrame: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}> = ({ title, subtitle, children, footer }) => (
  <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center px-4 py-10">
    <div className="w-full max-w-md mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#102A43]">
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </Link>
        <Link to="/">
          <BrandLogo tone="dark" />
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[#102A43]">{title}</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        {children}
      </div>

      <div className="text-center text-sm text-slate-600">{footer}</div>
    </div>
  </div>
);

const GoogleButton: React.FC<{ label: string; onClick: () => void; disabled: boolean }> = ({
  label,
  onClick,
  disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-[#102A43] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors disabled:opacity-60"
  >
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.58-5.17 3.58-8.83z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.6H1.27A12 12 0 0 0 0 12c0 1.93.46 3.76 1.27 5.4l4-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4 3.11c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
    <span>{label}</span>
  </button>
);

export const LoginPage: React.FC = () => {
  const { handleGoogleSignIn, handleEmailSignIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const nextPath = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await handleGoogleSignIn();
      navigate(p?.role === 'admin' && nextPath === '/dashboard' ? '/admin' : nextPath);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const p = await handleEmailSignIn(email.trim(), password);
      navigate(p?.role === 'admin' && nextPath === '/dashboard' ? '/admin' : nextPath);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title="Sign in to EXAM ARENA"
      subtitle="Access your mock examinations, saved progress, and performance history."
      footer={
        <>
          New to EXAM ARENA?{' '}
          <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
            Create a student account
          </Link>
        </>
      }
    >
      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GoogleButton label="Continue with Google" onClick={onGoogle} disabled={busy} />

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="shrink-0 mx-3 text-xs text-slate-400">or sign in with email</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-sm font-medium text-[#172B4D]">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@example.com"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#172B4D]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#2563EB] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </AuthFrame>
  );
};

export const RegisterPage: React.FC = () => {
  const { handleGoogleSignIn, handleEmailRegister } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await handleGoogleSignIn();
      navigate(p?.grade ? '/dashboard' : '/exams/select-grade');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await handleEmailRegister(email.trim(), password, fullName.trim());
      navigate('/exams/select-grade');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title="Create Student Account"
      subtitle="Start practising Grade 6 and Grade 9 competitive examinations."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GoogleButton label="Register with Google" onClick={onGoogle} disabled={busy} />

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="shrink-0 mx-3 text-xs text-slate-400">or register with email</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="block text-sm font-medium text-[#172B4D]">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Student full name"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#172B4D]">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@example.com"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="block text-sm font-medium text-[#172B4D]">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-60"
        >
          {busy ? 'Creating account...' : 'Create Account'}
        </button>
      </form>
    </AuthFrame>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { handlePasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await handlePasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title="Password recovery"
      subtitle="Enter your registered email address to receive a password reset link."
      footer={
        <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-2.5 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-[#16A34A]">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span>
            If an account exists for <strong>{email}</strong>, a password reset link has been dispatched.
          </span>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-sm font-medium text-[#172B4D]">
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#163A5C] rounded-lg transition-colors disabled:opacity-60"
          >
            {busy ? 'Sending reset link...' : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthFrame>
  );
};
