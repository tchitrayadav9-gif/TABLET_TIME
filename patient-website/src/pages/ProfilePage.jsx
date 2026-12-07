import { useCallback, useEffect, useState } from 'react';
import { Save, Shield, Trash2, CheckCircle2, KeyRound } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
];

export function ProfilePage() {
  const { updateUser } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [prefs, setPrefs] = useState({
    pushEnabled: true,
    smsEnabled: true,
    emailEnabled: false,
    reminderLeadMinutes: 10,
    appointmentDayBefore: true,
    appointmentSameDay: true,
  });
  const [hasPassword, setHasPassword] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, sessionsRes] = await Promise.all([
        api.get('/patient/profile'),
        api.get('/auth/sessions'),
      ]);
      const u = profileRes.data.data.user;
      setName(u.name || '');
      setEmail(u.email || '');
      setDateOfBirth(u.dateOfBirth ? new Date(u.dateOfBirth).toISOString().slice(0, 10) : '');
      setGender(u.gender || '');
      setBloodGroup(u.bloodGroup || '');
      setTimezone(u.timezone || 'Asia/Kolkata');
      setHasPassword(Boolean(u.hasPassword));
      if (u.notificationPreferences) {
        setPrefs(u.notificationPreferences);
      }

      setSessions(sessionsRes.data.data.sessions || []);
      setCurrentSessionId(sessionsRes.data.data.currentSessionId || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    setMessage('');
    try {
      const res = await api.put('/patient/profile', {
        name,
        email,
        dateOfBirth: dateOfBirth || null,
        gender,
        bloodGroup,
        timezone,
        notificationPreferences: prefs,
      });
      updateUser(res.data.data.user);
      setMessage('Profile & notification preferences saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    setError('');
    setMessage('');
    try {
      await api.put('/patient/profile/password', {
        currentPassword: hasPassword ? currentPassword : undefined,
        newPassword,
      });
      setHasPassword(true);
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Backup password updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((s) => s._id !== sessionId));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke session.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Profile & Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Update personal info, timezone, notification preferences, and active sessions.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Profile + Timezone + Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-slate-900">Personal Details & Timezone</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="patient@example.com"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm"
            >
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Blood Group</label>
            <input
              type="text"
              placeholder="e.g. O+"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Notification Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              { key: 'pushEnabled', label: 'Browser Push Reminders' },
              { key: 'smsEnabled', label: 'SMS Alerts' },
              { key: 'emailEnabled', label: 'Email Alerts' },
              { key: 'appointmentDayBefore', label: 'Appointment Day-Before Reminder' },
              { key: 'appointmentSameDay', label: 'Appointment Same-Day Reminder' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 bg-slate-50/50 cursor-pointer"
              >
                <span className="text-slate-700 font-medium">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Password Settings */}
      <form
        onSubmit={handleSavePassword}
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">
            {hasPassword ? 'Update Backup Password' : 'Set Backup Password'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {hasPassword && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="h-10 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
          >
            {savingPassword ? 'Updating...' : 'Save Password'}
          </button>
        </div>
      </form>

      {/* Active Sessions */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Active Sessions</h2>
        </div>

        <div className="space-y-2.5">
          {sessions.map((sess) => {
            const isCurrent = sess._id === currentSessionId;
            return (
              <div
                key={sess._id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {sess.userAgent || 'Browser Session'}{' '}
                    {isCurrent && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Last used: {new Date(sess.lastUsedAt).toLocaleString()}
                  </p>
                </div>

                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(sess._id)}
                    className="h-8 px-3 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-50 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
