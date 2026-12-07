import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../../api/axios';

const PIE_COLORS = ['#10b981', '#ef4444', '#64748b', '#0ea5e9'];

export function ReportsPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [period, setPeriod] = useState('weekly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/caregiver/patients')
      .then((res) => setPatients(res.data.data.patients || []))
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/caregiver/reports', {
        params: { patientId: selectedPatient, period },
      });
      setReport(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate adherence report.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient, period]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const summary = report?.summary || {
    scheduled: 0,
    taken: 0,
    missed: 0,
    skipped: 0,
    pending: 0,
    adherencePercentage: 0,
  };
  const chartSeries = report?.chartSeries || [];
  const perPatient = report?.perPatient || [];

  const pieData = [
    { name: 'Taken', value: summary.taken },
    { name: 'Missed', value: summary.missed },
    { name: 'Skipped', value: summary.skipped },
    { name: 'Pending', value: summary.pending },
  ].filter((item) => item.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Adherence Reports</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Daily, weekly, and monthly medication adherence metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  period === p ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <select
            value={selectedPatient}
            onChange={(e) => setSelectedPatient(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Linked Patients</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Scheduled Doses</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.scheduled}</p>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200/80 p-4">
          <p className="text-xs text-emerald-700">Taken Doses</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.taken}</p>
        </div>
        <div className="rounded-2xl bg-white border border-rose-200/80 p-4">
          <p className="text-xs text-rose-700">Missed Doses</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{summary.missed}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Skipped Doses</p>
          <p className="text-2xl font-bold text-slate-700 mt-1">{summary.skipped}</p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white p-4">
          <p className="text-xs text-emerald-100">Adherence</p>
          <p className="text-2xl font-bold mt-1">{summary.adherencePercentage}%</p>
        </div>
      </section>

      {loading ? (
        <div className="h-72 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Bar Chart */}
          <section className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-5">
            <h2 className="text-base font-bold text-slate-900 mb-4">Dose Adherence Trend</h2>
            {chartSeries.length === 0 ? (
              <p className="text-sm text-slate-500 py-16 text-center">
                No dose data recorded in this period.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="taken" name="Taken" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="missed" name="Missed" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="skipped" name="Skipped" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Pie Chart */}
          <section className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-5">
            <h2 className="text-base font-bold text-slate-900 mb-4">Status Breakdown</h2>
            {pieData.length === 0 ? (
              <p className="text-sm text-slate-500 py-16 text-center">No doses to chart.</p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Per-Patient Breakdown */}
      {perPatient.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Patient Adherence Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Taken</th>
                  <th className="px-4 py-3">Missed</th>
                  <th className="px-4 py-3">Skipped</th>
                  <th className="px-4 py-3">Adherence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {perPatient.map((row) => (
                  <tr key={row.patientId}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.patientName}</td>
                    <td className="px-4 py-3">{row.scheduled}</td>
                    <td className="px-4 py-3 text-emerald-700 font-semibold">{row.taken}</td>
                    <td className="px-4 py-3 text-rose-600 font-semibold">{row.missed}</td>
                    <td className="px-4 py-3 text-slate-600">{row.skipped}</td>
                    <td className="px-4 py-3 font-bold text-sky-700">
                      {row.adherencePercentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
