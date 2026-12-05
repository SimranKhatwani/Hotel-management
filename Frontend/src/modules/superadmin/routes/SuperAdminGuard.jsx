import React from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, Loader2, LogOut } from 'lucide-react';
import { useSuperAdminAuth } from '../context/SuperAdminAuthContext';

export default function SuperAdminGuard() {
  const { status, user, error, logout } = useSuperAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#181512] text-[#F8F5EF] flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#C4A46A]" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#C4A46A] font-semibold">
          Verifying Super Admin Session
        </p>
      </div>
    );
  }

  if (status === 'forbidden') {
    return (
      <div className="min-h-screen bg-[#181512] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#221E1A] border border-red-500/30 rounded-2xl p-8 space-y-5 shadow-2xl text-center">
          <div className="w-12 h-12 rounded-xl bg-red-500/15 text-red-400 border border-red-500/30 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-red-400">
              403 · Access Denied
            </div>
            <h1 className="font-serif text-2xl font-medium text-white">
              Super Admin Privileges Required
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              {error ||
                'Your active account does not hold Super Admin authorization for this control plane.'}
            </p>
            {user?.accountType && (
              <div className="inline-block mt-2 px-3 py-1 rounded bg-[#181512] border border-white/10 text-xs font-mono text-stone-300">
                Signed in as {user.email} ({user.accountType})
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/sd', { replace: true });
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C4A46A] hover:bg-[#d5b57b] text-[#181512] text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out &amp; Return to Super Admin Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status !== 'authenticated' || user?.accountType !== 'SUPER_ADMIN') {
    return <Navigate to="/sd" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
