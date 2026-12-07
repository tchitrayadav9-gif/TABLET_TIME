import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Smartphone,
  Mail,
  ArrowRight,
  RotateCw,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import api from '../api/axios';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';
import { AuthLayout } from '../components/AuthLayout';
import { CountryCodeSelect } from '../components/CountryCodeSelect';
import { OtpInput } from '../components/OtpInput';

export function RegisterPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, setAuthenticatedSession } = useAuth();

  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [channel, setChannel] = useState('phone');

  const [step, setStep] = useState('form'); // form | verify
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [devOtp, setDevOtp] = useState('');
  const [identifierLabel, setIdentifierLabel] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getHomeRouteForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      const res = await api.post('/auth/register', {
        name,
        role: 'caregiver',
        portal: 'caregiver-admin',
        channel,
        countryCode,
        phone,
        email: email.trim() || undefined,
      });

      const data = res.data.data;
      setIdentifierLabel(data.identifier);
      setCooldown(data.resendCooldownSeconds || 45);
      setDevOtp(data.devOtp || '');
      setOtp('');
      setStep('verify');
      setInfo(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      const payload =
        channel === 'phone'
          ? { channel: 'phone', countryCode, phone, portal: 'caregiver-admin', purpose: 'register' }
          : { channel: 'email', email, portal: 'caregiver-admin', purpose: 'register' };

      const res = await api.post('/auth/send-otp', payload);
      const data = res.data.data;
      setCooldown(data.resendCooldownSeconds || 45);
      setDevOtp(data.devOtp || '');
      setInfo(res.data.message);
    } catch (err) {
      const apiErr = err.response?.data;
      if (apiErr?.details?.retryAfterSeconds && apiErr.code === 'OTP_RESEND_COOLDOWN') {
        setCooldown(apiErr.details.retryAfterSeconds);
      }
      setError(apiErr?.message || 'Could not resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Please enter the complete 6-digit OTP.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const payload =
        channel === 'phone'
          ? { channel: 'phone', countryCode, phone, otp, portal: 'caregiver-admin' }
          : { channel: 'email', email, otp, portal: 'caregiver-admin' };

      const res = await api.post('/auth/verify-otp', payload);
      const { accessToken, user: loggedUser, redirectTo } = res.data.data;
      setAuthenticatedSession({ accessToken, user: loggedUser });
      navigate(redirectTo || getHomeRouteForRole(loggedUser.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Caregiver Registration"
      subtitle="Create your Caregiver account to connect with patients and monitor adherence."
      badge="Caregiver Onboarding"
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{info}</span>
        </div>
      )}

      {step === 'form' ? (
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Full Name</label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                minLength={2}
                placeholder="e.g. Dr. Meera Nair"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Mobile Number <span className="text-emerald-700 text-xs">(Primary)</span>
            </label>
            <div className="flex gap-2">
              <CountryCodeSelect value={countryCode} onChange={setCountryCode} />
              <input
                type="tel"
                required
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Email Address{' '}
              <span className="text-slate-400 text-xs font-normal">
                ({channel === 'email' ? 'Required for Email OTP' : 'Optional — enables Email OTP login'})
              </span>
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required={channel === 'email'}
                placeholder="caregiver@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Verify Account Via
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setChannel('phone')}
                className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  channel === 'phone'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile SMS OTP
              </button>
              <button
                type="button"
                onClick={() => setChannel('email')}
                className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  channel === 'email'
                    ? 'border-sky-500 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Email OTP
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20 transition disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Register as Caregiver'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="rounded-2xl bg-sky-50/70 border border-sky-100 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-sky-700">Verification code sent to</p>
              <p className="text-sm font-semibold text-slate-900">{identifierLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('form');
                setOtp('');
                setError('');
                setInfo('');
              }}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 underline"
            >
              Edit
            </button>
          </div>

          {devOtp && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-900">
                <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Dev Test OTP:</strong>{' '}
                  <code className="font-mono text-sm font-bold">{devOtp}</code>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOtp(devOtp)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Auto-fill
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Enter 6-Digit Verification Code
            </label>
            <OtpInput value={otp} onChange={setOtp} disabled={submitting} />
          </div>

          <button
            type="submit"
            disabled={submitting || otp.length !== 6}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20 transition disabled:opacity-60"
          >
            {submitting ? 'Verifying...' : 'Complete Caregiver Registration'}
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="text-slate-500">OTP expires in 5 minutes</span>
            <button
              type="button"
              disabled={cooldown > 0 || submitting}
              onClick={handleResendOtp}
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800 disabled:text-slate-400"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
          Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
