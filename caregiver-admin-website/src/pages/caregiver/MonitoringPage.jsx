import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import api from '../../api/axios';
import { getSocket } from '../../utils/socketClient';
import { STATUS_STYLES, formatConfirmTime, formatTime12h } from '../../utils/formatters';

export function MonitoringPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [doses, setDoses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/caregiver/patients')
      .then((res) => setPatients(res.data.data.patients || []))
      .catch(() => {});
  }, []);

  const loadMonitoring = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/caregiver/monitoring', {
        params: { patientId: selectedPatient, date },
      });
      setDoses(res.data.data.doses || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medicine monitoring.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient, date]);

  useEffect(() => {
    setLoading(true);
    loadMonitoring();
    const timer = setInterval(loadMonitoring, 15000);
    const socket = getSocket();
    if (socket) {
      socket.on('dose:updated', loadMonitoring);
    }
    return () => {
      clearInterval(timer);
      if (socket) {
        socket.off('dose:updated', loadMonitoring);
      }
    };
  }, [loadMonitoring]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Medicine Monitoring</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Live tracking of scheduled doses, confirmation times, and status updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
          />

          <button
            type="button"
            onClick={loadMonitoring}
            className="h-10 w-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : doses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Activity className="h-9 w-9 text-sky-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No scheduled doses found</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Scheduled Time</th>
                  <th className="px-4 py-3">Confirmation Time</th>
                  <th className="px-4 py-3">Current Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doses.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-semibold text-slate-900">{d.patientName}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{d.medicineName}</p>
                      <p className="text-xs text-slate-500">
                        {d.dosage} • {d.quantityPerDose} {d.unit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {formatTime12h(d.scheduledTime)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatConfirmTime(d.confirmedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                          STATUS_STYLES[d.status]
                        }`}
                      >
                        {d.status}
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
