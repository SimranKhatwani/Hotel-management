import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, KeyRound } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import PasswordInput from '../../components/common/PasswordInput';

export default function SuperAdminLoginPage() {
  const { loginSuperAdmin } = useHotelSaaS();
  const navigate = useNavigate();
  const [email, setEmail] = useState('superadmin@hotelpro.demo');
  const [password, setPassword] = useState('Demo@123');

  const handleSubmit = (e) => {
    e.preventDefault();
    loginSuperAdmin(email);
    navigate('/sa');
  };

  return (
    <div className="min-h-screen bg-[#181512] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#221E1A] border border-white/10 rounded-xl p-8 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#C4A46A] text-[#181512] flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C4A46A]">
              Platform Control Plane
            </div>
            <h1 className="font-serif text-2xl font-medium">Super Admin Sign In</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-300 mb-1">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#181512] border border-white/15 rounded-lg text-white focus:border-[#C4A46A] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-300 mb-1">Password</label>
            <PasswordInput
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#181512] border border-white/15 rounded-lg text-white focus:border-[#C4A46A] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#C4A46A] hover:bg-[#d5b57b] text-[#181512] text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Enter Control Plane
          </button>
        </form>

        <div className="p-4 rounded-lg bg-[#181512] border border-white/10 text-xs space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#C4A46A]">
            <KeyRound className="w-3.5 h-3.5" /> Demo Super Admin
          </div>
          <div className="text-stone-400">
            Email: <code className="font-mono text-stone-200">superadmin@hotelpro.demo</code>
            <br />
            Password: <code className="font-mono text-stone-200">Demo@123</code>
          </div>
          <button
            type="button"
            onClick={() => {
              loginSuperAdmin('superadmin@hotelpro.demo');
              navigate('/sa');
            }}
            className="text-[#E7CFA0] font-semibold hover:underline cursor-pointer"
          >
            One-Click Super Admin Login →
          </button>
        </div>

        <div className="flex justify-between text-xs text-stone-400 pt-2 border-t border-white/10">
          <Link to="/" className="hover:text-white">← Public Website</Link>
          <Link to="/admin/login" className="hover:text-white">Hotel Admin →</Link>
        </div>
      </div>
    </div>
  );
}
