import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { authApi } from '../../services/hotelBackendApi';
import { extractErrorMessage } from '../../services/apiClients';
import PasswordInput from '../../components/common/PasswordInput';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';

export function CustomerLoginPage() {
  const { loginCustomer } = useHotelSaaS();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [autofillUnlocked, setAutofillUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const unlockAutofill = () => {
    if (!autofillUnlocked) setAutofillUnlocked(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginCustomer(email.trim(), password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
      return;
    }
    navigate(redirectTarget, { replace: true });
  };

  return (
    <div className="bg-[#FBF9F5] min-h-[80vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#E6DEC8] rounded-xl p-8 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Guest Portal
          </div>
          <h1 className="font-serif text-3xl text-[#1C1917]">Sign In</h1>
          <p className="text-xs text-[#57534E]">Manage stays, invoices, and guest privileges</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Email Address</label>
            <input
              type="email"
              name="guest-login-email"
              autoComplete="off"
              readOnly={!autofillUnlocked}
              onFocus={unlockAutofill}
              onPointerDown={unlockAutofill}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-[#262522]/75">Password</label>
              <Link to="/auth/forgot-password" className="text-[#542B32] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <PasswordInput
                name="guest-login-password"
                autoComplete="new-password"
                readOnly={!autofillUnlocked}
                onFocus={unlockAutofill}
                onPointerDown={unlockAutofill}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3 pr-10 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-[#57534E]">
          New guest?{' '}
          <Link to="/auth/signup" className="text-[#542B32] font-semibold hover:underline">
            Create Guest Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CustomerSignupPage() {
  const { signupCustomer } = useHotelSaaS();
  const { hotel } = useOutletContext() || {};
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [autofillUnlocked, setAutofillUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const unlockAutofill = () => {
    if (!autofillUnlocked) setAutofillUnlocked(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await signupCustomer({
      name: name.trim(),
      email: email.trim(),
      password,
      phone: phone.trim(),
      propertyId: hotel?.id,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }
    navigate('/account', { replace: true });
  };

  return (
    <div className="bg-[#FBF9F5] min-h-[80vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#E6DEC8] rounded-xl p-8 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Guest Circle
          </div>
          <h1 className="font-serif text-3xl text-[#1C1917]">Create Guest Account</h1>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Full Name *</label>
            <input
              type="text"
              name="guest-signup-name"
              autoComplete="off"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Email *</label>
            <input
              type="email"
              name="guest-signup-email"
              autoComplete="off"
              readOnly={!autofillUnlocked}
              onFocus={unlockAutofill}
              onPointerDown={unlockAutofill}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Mobile Phone</label>
            <input
              type="tel"
              name="guest-signup-phone"
              autoComplete="off"
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              title="Enter exactly 10 digits"
              value={phone}
              onChange={(e) => setPhone(sanitizeMobileNumber(e.target.value))}
              placeholder="10-digit mobile number"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">
              Password * (min 8 characters)
            </label>
            <PasswordInput
              name="guest-signup-password"
              autoComplete="new-password"
              readOnly={!autofillUnlocked}
              onFocus={unlockAutofill}
              onPointerDown={unlockAutofill}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
        <p className="text-center text-xs text-[#262522]/70">
          Already registered?{' '}
          <Link to="/auth/login" className="text-[#542B32] font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CustomerForgotPasswordPage() {
  const { showToast } = useHotelSaaS();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
      showToast(`Password reset request processed for ${email}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to process request.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8F5EF] min-h-[75vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#EAE3D7] rounded-lg p-8 space-y-5">
        <h1 className="font-serif text-3xl text-[#262522]">Forgot Password</h1>
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
        {sent ? (
          <div className="space-y-4 text-sm text-[#262522]/80">
            <p>
              If an active account exists for <strong>{email}</strong>, password reset instructions have been processed.
            </p>
            <Link
              to="/auth/reset-password"
              className="inline-block px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md"
            >
              Enter Reset Token
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#262522]/70">
              Enter your registered email address to request a password reset token.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function CustomerResetPasswordPage() {
  const { showToast } = useHotelSaaS();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [pw, setPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (pw !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token: token.trim(), password: pw });
      showToast('Password updated. You may now sign in.');
      navigate('/auth/login');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to reset password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8F5EF] min-h-[75vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#EAE3D7] rounded-lg p-8 space-y-5">
        <h1 className="font-serif text-3xl text-[#262522]">Reset Password</h1>
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Reset Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste reset token"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">
              New Password (min 8 chars)
            </label>
            <PasswordInput
              required
              minLength={8}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Confirm Password</label>
            <PasswordInput
              required
              minLength={8}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
