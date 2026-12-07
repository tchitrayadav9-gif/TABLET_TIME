import { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import api from '../api/axios';
import { STATUS_STYLES, formatDateDisplay, formatTime12h } from '../utils/formatters';

export function HistoryPage() {
  const [period, setPeriod] = useState('weekly');
  const [status, setStatus] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/patient/history', { params: { period, status } });
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medicine history.');
    } finally {
      setLoading(false);
    }
  }, [period, status]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const summary = data?.summary || { total: 0, taken: 0, skipped: 0, missed: 0, pending: 0 };
  const logs = data?.logs || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Medicine History</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Review scheduled times, confirmation times, and adherence status.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 bg-white p-1 rounded-2xl border border-slate-200">
          {[
            { key: 'daily', label: 'Daily' },
            { key: 'weekly', label: 'Weekly' },
            { key: 'monthly', label: 'Monthly' },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                period === p.key
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="taken">Taken</option>
          <option value="skipped">Skipped</option>
          <option value="missed">Missed</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5">
          <p className="text-xs text-slate-500">Total Doses</p>
          <p className="text-xl font-bold text-slate-900">{summary.total}</p>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200/70 p-3.5">
          <p className="text-xs text-emerald-700">Taken</p>
          <p className="text-xl font-bold text-emerald-600">{summary.taken}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5">
          <p className="text-xs text-slate-500">Skipped</p>
          <p className="text-xl font-bold text-slate-700">{summary.skipped}</p>
        </div>
        <div className="rounded-2xl bg-white border border-rose-200/70 p-3.5">
          <p className="text-xs text-rose-700">Missed</p>
          <p className="text-xl font-bold text-rose-600">{summary.missed}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <History className="h-9 w-9 text-sky-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No history records for this period</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Confirmed At</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {formatDateDisplay(log.scheduledDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{log.medicineName}</p>
                      <p className="text-xs text-slate-500">{log.dosage}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {formatTime12h(log.scheduledTime)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {log.confirmedAt
                        ? new Date(log.confirmedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                          STATUS_STYLES[log.status]
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
