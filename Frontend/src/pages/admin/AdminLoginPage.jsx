import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { authApi } from '../../services/hotelBackendApi';
import { extractErrorMessage } from '../../services/apiClients';

export default function AdminLoginPage() {
  const { auth, state, loginHotelAdmin, showToast } = useHotelSaaS();
  const navigate = useNavigate();
  const primaryHotel = state.hotels[0];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  useEffect(() => {
    if (auth.adminUser) {
      navigate('/admin', { replace: true });
    }
  }, [auth.adminUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await loginHotelAdmin({ email: email.trim(), password });
    setSubmitting(false);
    if (res.ok) {
      navigate('/admin', { replace: true });
    } else {
      setError(res.error || 'Invalid credentials or insufficient privileges.');
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await authApi.forgotPassword(email.trim());
      setForgotSent(true);
      showToast('If an account exists for that email, reset instructions were processed.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to process password reset request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl p-8 sm:p-10 space-y-6 shadow-xl">
        <div className="flex items-center gap-3 text-[#1C1917]">
          <div className="w-9 h-9 rounded-lg bg-[#542B32] text-[#E7CFA0] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-serif text-lg font-semibold leading-none">
              {primaryHotel?.name || 'Hotel Operations Console'}
            </div>
            <div className="text-[11px] text-[#78716C] mt-1">Property Management System</div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        {forgotMode ? (
          <div className="space-y-4">
            <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Reset Admin Password</h1>
            {forgotSent ? (
              <div className="space-y-4 text-xs text-[#44403C]">
                <p>
                  Password reset instructions for <strong>{email}</strong> have been processed.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setForgotSent(false);
                  }}
                  className="px-4 py-2 bg-[#542B32] text-white font-semibold rounded-lg cursor-pointer"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-[#6B655C]">
                  Enter your registered property administrator email address.
                </p>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@hotelgroup.com"
                  className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-lg"
                />
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-[#542B32] text-white text-sm font-medium rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Sending...' : 'Send Reset Instructions'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForgotMode(false)}
                    className="px-4 py-2.5 text-sm text-[#6B655C] hover:underline cursor-pointer"
                  >
                    Back to Login
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <>
            <div>
              <h1 className="font-serif text-4xl font-medium text-[#1C1917] text-center">
                Sign in
              </h1>

            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@hotelgroup.com"
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#542B32]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label className="font-medium text-[#44403C]">Password</label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-[#542B32] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3 pr-10 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#542B32]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655C] cursor-pointer"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Signing In...' : 'Sign In'}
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
          </>
        )}

        <div className="pt-4 border-t border-[#E6E0D4] flex items-center justify-between text-xs text-[#6B655C]">
          <Link to={primaryHotel?.slug ? `/${primaryHotel.slug}` : '/grand-heritage-jaipur'} className="hover:text-[#1C1917]">
            ← Public Hotel Website
          </Link>
        </div>
      </div>
    </div>
  );
}
