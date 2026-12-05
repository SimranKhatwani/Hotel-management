import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, KeyRound, ArrowRight } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

export default function AdminLoginPage() {
  const { state, loginHotelAdmin, showToast } = useHotelSaaS();
  const navigate = useNavigate();
  const primaryHotel = state.hotels[0];

  const [email, setEmail] = useState(primaryHotel?.ownerEmail || 'admin@royalpalace.demo');
  const [password, setPassword] = useState('Demo@123');
  const [roleLabel, setRoleLabel] = useState('Hotel Owner');
  const [forgotMode, setForgotMode] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = loginHotelAdmin({ email, roleLabel });
    if (res.ok) navigate('/admin');
  };

  const quickRoleLogin = (role) => {
    const targetEmail = primaryHotel?.ownerEmail || 'admin@royalpalace.demo';
    setEmail(targetEmail);
    setPassword('Demo@123');
    setRoleLabel(role);
    const res = loginHotelAdmin({ email: targetEmail, roleLabel: role });
    if (res.ok) navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 bg-white border border-[#E6E0D4] rounded-2xl overflow-hidden shadow-xl">
        {/* Left Form */}
        <div className="md:col-span-7 p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 text-[#1C1917]">
            <div className="w-9 h-9 rounded-lg bg-[#542B32] text-[#E7CFA0] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="font-serif text-lg font-semibold leading-none">
                {primaryHotel?.name || 'Royal Palace Jaipur'}
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">Property Operations Console</div>
            </div>
          </div>

          {forgotMode ? (
            <div className="space-y-4">
              <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Reset Admin Password</h1>
              <p className="text-xs text-[#6B655C]">
                Enter your registered property administrator email address.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('Simulated password reset instructions sent.');
                  setForgotMode(false);
                }}
                className="space-y-4"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-lg"
                />
                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#542B32] text-white text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Send Reset Link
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
            </div>
          ) : (
            <>
              <div>
                <h1 className="font-serif text-2xl font-medium text-[#1C1917]">
                  Sign in to Property Console
                </h1>
                <p className="text-xs text-[#6B655C] mt-1">
                  Manage reservations, front desk arrivals, housekeeping, billing, and website CMS.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">Work Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#542B32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">Active Role</label>
                  <select
                    value={roleLabel}
                    onChange={(e) => setRoleLabel(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#542B32]"
                  >
                    <option value="Hotel Owner">Hotel Owner (Full Access)</option>
                    <option value="Receptionist">Receptionist (Front Desk &amp; Reservations)</option>
                    <option value="Housekeeping">Housekeeping Supervisor</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Sign In to Hotel Admin
                </button>
              </form>
            </>
          )}

          <div className="pt-4 border-t border-[#E6E0D4] flex items-center justify-between text-xs text-[#6B655C]">
            <Link to="/" className="hover:text-[#1C1917]">
              ← Public Hotel Website
            </Link>
            <Link to="/sa/login" className="text-[#542B32] font-medium hover:underline">
              Platform Super Admin →
            </Link>
          </div>
        </div>

        {/* Right Demo Role Access */}
        <div className="md:col-span-5 bg-[#181512] text-white p-8 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C4A46A]">
              <KeyRound className="w-4 h-4" />
              Instant Staff Sign In
            </div>
            <p className="text-xs text-[#D6CFC2] leading-relaxed">
              One-click sign in for <strong>{primaryHotel?.name}</strong>. Password for demo accounts is{' '}
              <code className="font-mono text-[#E7CFA0]">Demo@123</code>.
            </p>

            <div className="space-y-2.5 pt-2">
              {[
                { role: 'Hotel Owner', desc: 'Full PMS, Finance, Reports & Website CMS' },
                { role: 'Receptionist', desc: 'Reservations, Check-in / Out & Guest Folios' },
                { role: 'Housekeeping', desc: 'Room Turnover, Deep Cleaning & Inspection' },
              ].map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => quickRoleLogin(item.role)}
                  className="w-full text-left p-3.5 rounded-xl bg-[#241F1B] hover:bg-[#2E2722] border border-[#3A322C] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{item.role}</span>
                    <ArrowRight className="w-4 h-4 text-[#C4A46A] opacity-80 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="text-xs text-[#A89F91] mt-0.5">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="text-[11px] text-[#A89F91] border-t border-[#2E2924] pt-4 font-mono">
            {primaryHotel?.ownerEmail}
          </div>
        </div>
      </div>
    </div>
  );
}
