import { Shield, LogOut, ShieldCheck, Smartphone, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AdminDashboardPlaceholder() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50/60 via-white to-emerald-50/60">
      <header className="bg-white/90 backdrop-blur border-b border-slate-200/80 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight block leading-none">
                TABLET TIME
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                Admin Control Center
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-100 mb-3">
                <ShieldCheck className="h-3.5 w-3.5" />
                Administrator Session Verified
              </span>
              <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
              <p className="mt-1 text-sm text-slate-600">
                Seeded administrator authentication is verified. Full admin management and audit
                tools will be built in Phase 5.
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-right">
              <p className="text-xs font-medium text-emerald-700">Role</p>
              <p className="text-sm font-bold text-slate-900 uppercase">{user?.role}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <Smartphone className="h-4 w-4 text-emerald-600" />
                Admin Mobile
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {user?.fullPhone || 'Not provided'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <Mail className="h-4 w-4 text-sky-600" />
                Admin Email
              </div>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {user?.email || 'Not provided'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <ShieldCheck className="h-4 w-4 text-sky-600" />
                Route Guard
              </div>
              <p className="text-sm font-semibold text-slate-900">Admin-Only Protected Route</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
