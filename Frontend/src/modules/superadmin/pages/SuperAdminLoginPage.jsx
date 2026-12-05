import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Shield,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Lock,
  Mail,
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
      <div className="min-h-screen bg-[#181512] text-white flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#C4A46A]" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#C4A46A] font-semibold">
          Checking Session
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#181512] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#221E1A] border border-white/10 rounded-2xl p-8 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#C4A46A] text-[#181512] flex items-center justify-center shrink-0 shadow-sm">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C4A46A]">
              Platform Control Plane
            </div>
            <h1 className="font-serif text-2xl font-medium text-white">Super Admin Sign In</h1>
          </div>
        </div>

        <p className="text-xs text-stone-400 leading-relaxed">
          Restricted governance portal for platform administrators. Sign in with your authorized
          Super Admin credentials.
        </p>

        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1">{apiError}</div>
          </div>
        )}

        {status === 'forbidden' && user && (
          <div className="p-3.5 rounded-xl bg-[#181512] border border-white/10 text-xs text-stone-300 flex items-center justify-between gap-3">
            <span className="truncate">
              Active non-admin session: <strong>{user.email}</strong> ({user.accountType})
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 text-[#C4A46A] font-semibold hover:underline shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="sd-email" className="block text-xs font-medium text-stone-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sd-email"
                type="email"
                autoComplete="email"
                placeholder="Enter Super Admin email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                className={`w-full pl-9 pr-3 py-2.5 text-sm bg-[#181512] border rounded-lg text-white placeholder:text-stone-500 focus:outline-none transition-colors ${
                  fieldErrors.email
                    ? 'border-red-500 focus:border-red-400'
                    : 'border-white/15 focus:border-[#C4A46A]'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-400">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="sd-password" className="block text-xs font-medium text-stone-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sd-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                className={`w-full pl-9 pr-10 py-2.5 text-sm bg-[#181512] border rounded-lg text-white placeholder:text-stone-500 focus:outline-none transition-colors ${
                  fieldErrors.password
                    ? 'border-red-500 focus:border-red-400'
                    : 'border-white/15 focus:border-[#C4A46A]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-400">{fieldErrors.password}</p>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-white/20 bg-[#181512] accent-[#C4A46A] cursor-pointer"
            />
            <span>Remember me on this browser</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C4A46A] hover:bg-[#d5b57b] disabled:opacity-60 disabled:cursor-not-allowed text-[#181512] text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing In...
              </>
            ) : (
              'Sign In to Control Plane'
            )}
          </button>
        </form>

        <div className="pt-3 border-t border-white/10 text-[11px] text-stone-500 flex items-center justify-between">
          <span>Protected by Role-Based JWT Auth</span>
          <span className="font-mono text-stone-400">/sd</span>
        </div>
      </div>
    </div>
  );
}
