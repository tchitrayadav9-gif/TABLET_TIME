import { useCallback, useEffect, useState } from 'react';
import { Activity, Bell, AlertTriangle } from 'lucide-react';
import api from '../../api/axios';

export function AdminMonitoringPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMonitoring = useCallback(async () => {
    try {
      const res = await api.get('/admin/monitoring');
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load monitoring data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  const handleProblemStatus = async (id, status) => {
    try {
      await api.patch(`/admin/problems/${id}`, { status });
      loadMonitoring();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update problem status.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  const deliveryStats = data?.deliveryStats || { delivered: 0, failed: 0, pending: 0 };
  const recentActivity = data?.recentActivity || [];
  const problems = data?.problems || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Platform Monitoring</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Recent sign-in activity, notification delivery telemetry, and reported problems.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Delivery stats */}
      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-emerald-200 p-4">
          <p className="text-xs text-emerald-700 flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5" /> Delivered
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{deliveryStats.delivered}</p>
        </div>
        <div className="rounded-2xl bg-white border border-rose-200 p-4">
          <p className="text-xs text-rose-700">Failed Attempts</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{deliveryStats.failed}</p>
        </div>
        <div className="rounded-2xl bg-white border border-sky-200 p-4">
          <p className="text-xs text-sky-700">Pending</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">{deliveryStats.pending}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Activity */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-4 w-4 text-sky-600" /> Recent Account Activity
          </h2>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No recent activity.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((u) => (
                <div key={u._id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-slate-500 capitalize">{u.role}</p>
                  </div>
                  <span className="text-slate-500">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reported Problems */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Reported Problems
          </h2>
          {problems.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No problems reported by users.
            </p>
          ) : (
            <div className="space-y-3">
              {problems.map((p) => (
                <div
                  key={p._id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.subject}</p>
                      <p className="text-xs text-slate-500">
                        {p.reporterName} ({p.reporterRole}) • {p.category} •{' '}
                        {new Date(p.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <select
                      value={p.status}
                      onChange={(e) => handleProblemStatus(p._id, e.target.value)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold capitalize"
                    >
                      <option value="open">Open</option>
                      <option value="investigating">Investigating</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <p className="text-xs text-slate-700">{p.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
