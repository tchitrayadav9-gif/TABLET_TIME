import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../api/axios';

const TYPE_BADGES = {
  dose_taken: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dose_skipped: 'bg-slate-100 text-slate-700 border-slate-200',
  dose_overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  low_stock: 'bg-amber-50 text-amber-800 border-amber-200',
  appointment_approaching: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function CaregiverNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/caregiver/notifications');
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
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/caregiver/notifications/${id}/read`);
      loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleMarkAll = async () => {
    try {
      await api.patch('/caregiver/notifications/read-all');
      loadNotifications();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Caregiver Notifications</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Alerts for taken, skipped, or overdue doses, low stock, and approaching appointments.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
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
                n.isRead ? 'bg-white border-slate-200/80' : 'bg-sky-50/40 border-sky-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      TYPE_BADGES[n.type] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {n.type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                <p className="text-xs text-slate-600">{n.message}</p>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n._id)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
