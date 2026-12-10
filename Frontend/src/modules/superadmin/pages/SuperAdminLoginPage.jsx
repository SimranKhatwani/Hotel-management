import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Shield,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import { useSuperAdminAuth } from '../context/SuperAdminAuthContext';
import { extractApiErrorMessage } from '../services/apiClient';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SuperAdminLoginPage() {
  const { status, user, error: contextError, login, logout } = useSuperAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (status === 'authenticated') {
      const target = location.state?.from?.pathname?.startsWith('/sd/')
        ? location.state.from.pathname
        : '/sd/dashboard';
      navigate(target, { replace: true });
    }
  }, [status, navigate, location.state]);

  useEffect(() => {
    if (contextError) {
      setApiError(contextError);
    }
  }, [contextError]);

  const validateForm = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await login({ email, password, rememberMe });
      if (result.ok) {
        navigate('/sd/dashboard', { replace: true });
      } else {
        setApiError(result.message || 'Authentication failed.');
      }
    } catch (err) {
      setApiError(extractApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#542B32]" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#542B32] font-semibold">
          Checking Session
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl p-8 sm:p-10 space-y-6 shadow-xl">
        <div className="flex items-center gap-3 text-[#1C1917]">
          <div className="w-9 h-9 rounded-lg bg-[#542B32] text-[#E7CFA0] flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="font-serif text-lg font-semibold leading-none">
              Platform Control Plane
            </div>
            <div className="text-[11px] text-[#78716C] mt-1">Super Admin Console</div>
          </div>
        </div>

        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">{apiError}</div>
          </div>
        )}

        {status === 'forbidden' && user && (
          <div className="p-3 rounded-lg bg-[#FAF8F4] border border-[#E6E0D4] text-xs text-[#44403C] flex items-center justify-between gap-3">
            <span className="truncate">
              Active non-admin session: <strong>{user.email}</strong> ({user.accountType})
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 text-[#542B32] font-semibold hover:underline shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        )}

        <div>
          <h1 className="font-serif text-4xl font-medium text-[#1C1917] text-center">
            Sign in
          </h1>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="sd-email" className="block text-xs font-medium text-[#44403C] mb-1">
              Email Address
            </label>
            <input
              id="sd-email"
              name="superadmin-email"
              type="email"
              autoComplete="username"
              placeholder="Enter Super Admin email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              className={`w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border rounded-lg text-[#1C1917] focus:outline-none transition-colors ${
                fieldErrors.email
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-[#DED8CE] focus:border-[#542B32]'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="sd-password" className="block text-xs font-medium text-[#44403C] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="sd-password"
                name="superadmin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                className={`w-full px-3 pr-10 py-2.5 text-sm bg-[#FAF8F4] border rounded-lg text-[#1C1917] focus:outline-none transition-colors ${
                  fieldErrors.password
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-[#DED8CE] focus:border-[#542B32]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655C] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-[#DED8CE] accent-[#542B32] cursor-pointer"
            />
            <span>Remember me on this browser</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing In...
              </>
            ) : (
              'Sign In'
            )}
          </button>

          <p className="text-center text-sm text-[#6B655C]">
            Designed &amp; Developed by ❤️{' '}
            <a
              href="https://www.requingroup.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 transition-colors hover:text-[#542B32]"
            >
              Requin Solutions Pvt. Ltd
            </a>
          </p>
        </form>

        <div className="pt-4 border-t border-[#E6E0D4] flex items-center justify-between text-xs text-[#6B655C]">
          <Link to="/" className="hover:text-[#1C1917]">
            ← Platform Landing
          </Link>
          <span className="font-mono text-[#78716C]">/sd</span>
        </div>
      </div>
    </div>
  );
}
