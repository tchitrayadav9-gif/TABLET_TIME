import { useEffect, useState } from 'react';
import { Save, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '../../api/axios';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    globalNotificationsEnabled: true,
    pushNotificationsEnabled: true,
    defaultReminderGraceMinutes: 60,
    supportEmail: '',
    supportPhone: '',
    maintenanceMode: false,
    maintenanceMessage: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setSettings(res.data.data.settings))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await api.put('/admin/settings', {
        globalNotificationsEnabled: settings.globalNotificationsEnabled,
        pushNotificationsEnabled: settings.pushNotificationsEnabled,
        defaultReminderGraceMinutes: Number(settings.defaultReminderGraceMinutes),
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        maintenanceMode: settings.maintenanceMode,
        maintenanceMessage: settings.maintenanceMessage,
      });
      setSettings(res.data.data.settings);
      setMessage('Platform settings saved and recorded in audit logs.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Platform Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Configure global notification policies, reminder grace period, support contact, and
          maintenance mode.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{message}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-6"
      >
        {/* Notification Settings */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">Global Notification Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 cursor-pointer">
              <span className="text-sm font-medium text-slate-700">
                Enable Global Notifications
              </span>
              <input
                type="checkbox"
                checked={Boolean(settings.globalNotificationsEnabled)}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, globalNotificationsEnabled: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 cursor-pointer">
              <span className="text-sm font-medium text-slate-700">
                Enable Web Push Delivery
              </span>
              <input
                type="checkbox"
                checked={Boolean(settings.pushNotificationsEnabled)}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, pushNotificationsEnabled: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
            </label>
          </div>

          <div className="max-w-xs">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Default Reminder Grace Period (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={240}
              required
              value={settings.defaultReminderGraceMinutes}
              onChange={(e) =>
                setSettings((s) => ({ ...s, defaultReminderGraceMinutes: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
        </section>

        {/* Support Info */}
        <section className="pt-4 border-t border-slate-100 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Support Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Support Email
              </label>
              <input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => setSettings((s) => ({ ...s, supportEmail: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Support Phone
              </label>
              <input
                type="text"
                value={settings.supportPhone}
                onChange={(e) => setSettings((s) => ({ ...s, supportPhone: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Maintenance Mode */}
        <section className="pt-4 border-t border-slate-100 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Maintenance Mode
          </h2>
          <label className="flex items-center justify-between p-3.5 rounded-2xl border border-amber-200 bg-amber-50/50 cursor-pointer">
            <div>
              <span className="text-sm font-bold text-amber-900 block">
                Activate Maintenance Mode
              </span>
              <span className="text-xs text-amber-800">
                Temporarily returns 503 on patient/caregiver APIs while keeping admin access live.
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.maintenanceMode)}
              onChange={(e) => setSettings((s) => ({ ...s, maintenanceMode: e.target.checked }))}
              className="h-4 w-4 rounded border-amber-400 text-amber-600"
            />
          </label>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Maintenance Message
            </label>
            <input
              type="text"
              value={settings.maintenanceMessage}
              onChange={(e) => setSettings((s) => ({ ...s, maintenanceMessage: e.target.value }))}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
