import { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing, CheckCheck, Send, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import { enableBrowserPushNotifications, isPushSupported } from '../utils/pushClient';
import { getSocket } from '../utils/socketClient';

export function PatientNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushStatus, setPushStatus] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [pushBusy, setPushBusy] = useState(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('bug');
  const [description, setDescription] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/patient/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const socket = getSocket();
    if (!socket) return undefined;

    const onNew = () => loadNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [loadNotifications]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    setError('');
    setMessage('');
    try {
      await enableBrowserPushNotifications();
      setPushStatus('granted');
      setMessage('Browser push notifications enabled for this device.');
    } catch (err) {
      setError(err.message || 'Could not enable push notifications.');
      if (typeof Notification !== 'undefined') setPushStatus(Notification.permission);
    } finally {
      setPushBusy(false);
    }
  };

  const handleMarkRead = async (id) => {
    await api.patch(`/patient/notifications/${id}/read`);
    loadNotifications();
  };

  const handleMarkAll = async () => {
    await api.patch('/patient/notifications/read-all');
    loadNotifications();
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setReportBusy(true);
    setError('');
    setMessage('');
    try {
      await api.post('/notifications/support/report', { subject, category, description });
      setSubject('');
      setDescription('');
      setMessage('Your issue has been submitted to the admin support team.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit report.');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Notifications & Alerts</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time reminders for medicines, low stock, and doctor visits.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isPushSupported() && pushStatus !== 'granted' && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleEnablePush}
              className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <BellRing className="h-4 w-4" />
              {pushBusy ? 'Enabling...' : 'Enable Push Alerts'}
            </button>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCheck className="h-4 w-4" /> Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {pushStatus === 'granted' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Browser push notifications are active on this device.
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="h-40 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Bell className="h-9 w-9 text-sky-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                n.isRead ? 'bg-white border-slate-200/80' : 'bg-emerald-50/40 border-emerald-200'
              }`}
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                  {n.type.replace(/_/g, ' ')} • {new Date(n.createdAt).toLocaleString()}
                </p>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">{n.title}</h3>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n._id)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Support / Report Issue */}
      <form
        onSubmit={handleReportSubmit}
        className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3"
      >
        <h2 className="text-base font-bold text-slate-900">Report a Problem</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="sm:col-span-2 h-10 rounded-xl border border-slate-200 px-3.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="bug">App Bug</option>
            <option value="notification">Notification Issue</option>
            <option value="account">Account Help</option>
            <option value="other">Other</option>
          </select>
        </div>
        <textarea
          rows={2}
          required
          placeholder="Describe the issue..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-slate-200 p-3 text-sm"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={reportBusy}
            className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            {reportBusy ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
