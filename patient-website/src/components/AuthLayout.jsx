import { Pill, ShieldCheck, Clock, HeartHandshake } from 'lucide-react';

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/80 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left healthcare brand panel */}
        <div className="lg:col-span-5 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white border border-emerald-100 shadow-sm">
            <div className="h-9 w-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
              <Pill className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                TABLET TIME
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Patient Portal
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Your daily medication companion, simplified.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Sign in securely with a 6-digit one-time verification code sent to your mobile number
              or email address.
            </p>
          </div>

          <div className="hidden lg:grid gap-3 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 border border-slate-100 shadow-sm">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Passwordless OTP Security</p>
                <p className="text-xs text-slate-500">
                  Hashed 6-digit verification codes with 5-minute expiration.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 border border-slate-100 shadow-sm">
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Built for Every Dose</p>
                <p className="text-xs text-slate-500">
                  Mobile-first scheduling, stock tracking, and appointment reminders.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 border border-slate-100 shadow-sm">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Caregiver Ready</p>
                <p className="text-xs text-slate-500">
                  Share your medication progress safely with trusted family caregivers.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right card */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-6 sm:p-8">
            <div className="mb-6">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-100 mb-2">
                Patient Account Access
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h2>
              {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
