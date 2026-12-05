import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

export function CustomerLoginPage() {
  const { loginCustomer } = useHotelSaaS();
  const navigate = useNavigate();
  const [email, setEmail] = useState('guest@demo.com');
  const [password, setPassword] = useState('Demo@123');

  const handleSubmit = (e) => {
    e.preventDefault();
    loginCustomer(email);
    navigate('/account');
  };

  return (
    <div className="bg-[#FBF9F5] min-h-[80vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#E6DEC8] rounded-xl p-8 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Guest Portal
          </div>
          <h1 className="font-serif text-3xl text-[#1C1917]">Sign In to Royal Palace</h1>
          <p className="text-xs text-[#57534E]">Manage stays, invoices, and guest privileges</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Sign In
          </button>
        </form>

        <div className="p-3.5 rounded-md bg-[#F8F5EF] border border-[#EAE3D7] text-xs space-y-1.5">
          <div className="font-semibold text-[#542B32]">Demo Customer Credentials</div>
          <div className="text-[#262522]/75">
            Email: <code className="font-mono">guest@demo.com</code> · Password:{' '}
            <code className="font-mono">Demo@123</code>
          </div>
          <button
            type="button"
            onClick={() => {
              setEmail('guest@demo.com');
              setPassword('Demo@123');
              loginCustomer('guest@demo.com');
              navigate('/account');
            }}
            className="text-xs font-semibold text-[#173F35] hover:underline cursor-pointer"
          >
            One-Click Demo Sign In →
          </button>
        </div>

        <p className="text-center text-xs text-[#57534E]">
          New to Royal Palace Jaipur?{' '}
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
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    signupCustomer({ name, email, phone, city });
    navigate('/account');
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
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Mobile Phone</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Create Account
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    showToast(`Password reset instructions sent to ${email}`);
  };

  return (
    <div className="bg-[#F8F5EF] min-h-[75vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#EAE3D7] rounded-lg p-8 space-y-5">
        <h1 className="font-serif text-3xl text-[#262522]">Forgot Password</h1>
        {sent ? (
          <div className="space-y-4 text-sm text-[#262522]/80">
            <p>
              We have prepared a simulated reset link for <strong>{email}</strong>.
            </p>
            <Link
              to="/auth/reset-password"
              className="inline-block px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md"
            >
              Proceed to Reset Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#262522]/70">
              Enter your registered email address to reset your password.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="guest@demo.com"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer"
            >
              Send Reset Link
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
  const [pw, setPw] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    showToast('Password updated. You may now sign in.');
    navigate('/auth/login');
  };

  return (
    <div className="bg-[#F8F5EF] min-h-[75vh] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white border border-[#EAE3D7] rounded-lg p-8 space-y-5">
        <h1 className="font-serif text-3xl text-[#262522]">Reset Password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#262522]/75 mb-1">Confirm Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#542B32] text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
