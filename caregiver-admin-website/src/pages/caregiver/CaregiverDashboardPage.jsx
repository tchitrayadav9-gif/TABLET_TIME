import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CalendarDays,
  Package,
  RefreshCw,
  UserPlus,
  Activity,
  ArrowRight,
} from 'lucide-react';
import api from '../../api/axios';
import { getSocket } from '../../utils/socketClient';
import { STATUS_STYLES, formatConfirmTime, formatDateDisplay, formatTime12h } from '../../utils/formatters';

export function CaregiverDashboardPage() {
  const [data, setData] = useState(null);
  const [linkingId, setLinkingId] = useState('');
  const [linkingBusy, setLinkingBusy] = useState(false);
  const [linkMessage, setLinkMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/caregiver/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load caregiver dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 15000);
    const socket = getSocket();
    if (socket) {
      socket.on('dose:updated', loadDashboard);
      socket.on('notification:new', loadDashboard);
    }
    return () => {
      clearInterval(timer);
      if (socket) {
        socket.off('dose:updated', loadDashboard);
        socket.off('notification:new', loadDashboard);
      }
    };
  }, [loadDashboard]);

  const handleQuickLink = async (e) => {
    e.preventDefault();
    if (!linkingId.trim()) return;
    setLinkingBusy(true);
    setError('');
    setLinkMessage('');
    try {
      const res = await api.post('/caregiver/patients/link', {
        patientLinkingId: linkingId.trim(),
      });
      setLinkMessage(res.data.message);
      setLinkingId('');
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not link patient.');
    } finally {
      setLinkingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-3xl bg-white border border-slate-200" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const patients = data?.patients || [];
  const upcomingAppointments = data?.upcomingAppointments || [];
  const lowStockAlerts = data?.lowStockAlerts || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      {/* Header + Quick Link */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Caregiver Overview</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitor linked patients&apos; medication adherence, appointments, and stock alerts.
          </p>
        </div>

        <form onSubmit={handleQuickLink} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="text"
            placeholder="Enter Patient ID (e.g. TT-A1B2C3D4)"
            value={linkingId}
            onChange={(e) => setLinkingId(e.target.value.toUpperCase())}
            className="h-10 w-full sm:w-56 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-mono uppercase focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={linkingBusy}
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {linkingBusy ? 'Linking...' : 'Link Patient'}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            className="h-10 w-10 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0"
            title="Refresh now"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {linkMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {linkMessage}
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-sky-600" /> Linked Patients
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.totalLinkedPatients ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-200/70 p-4">
          <p className="text-xs text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> Taken Today
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.takenCount ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-sky-200/70 p-4">
          <p className="text-xs text-sky-700 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> Pending
          </p>
          <p className="text-2xl font-bold text-sky-600 mt-1">{summary.pendingCount ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-rose-200/70 p-4">
          <p className="text-xs text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" /> Missed
          </p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{summary.missedCount ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-sky-600" /> Appointments
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {summary.upcomingAppointmentCount ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-amber-200/80 p-4">
          <p className="text-xs text-amber-700 flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" /> Low Stock
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{summary.lowStockCount ?? 0}</p>
        </div>
      </section>

      {/* Linked Patient Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Your Linked Patients</h2>
          <Link
            to="/caregiver/patients"
            className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 hover:underline"
          >
            Manage Patients <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {patients.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center">
            <Users className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">No patients linked yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Enter a patient&apos;s secure Linking ID above to connect instantly.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {patients.map((p) => (
              <Link
                key={p.id}
                to={`/caregiver/patients/${p.id}`}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 hover:border-emerald-300 hover:shadow-md transition space-y-4"
              >
                <div className="flex items-center gap-3">
                  {p.profileImage ? (
                    <img
                      src={p.profileImage}
                      alt={p.name}
                      className="h-12 w-12 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center text-base">
                      {p.name?.[0]?.toUpperCase() || 'P'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 truncate">{p.name}</h3>
                    <p className="text-xs text-slate-500 truncate">{p.fullPhone || p.email}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Today&apos;s Progress</span>
                    <span className="font-bold text-emerald-700">
                      {p.todayStats.taken} / {p.todayStats.totalScheduled} ({p.todayStats.progressPercent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${p.todayStats.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-sky-50 px-3 py-2 text-sky-800">
                    Pending: <strong>{p.todayStats.pending}</strong>
                  </div>
                  <div className="rounded-xl bg-rose-50 px-3 py-2 text-rose-800">
                    Missed: <strong>{p.todayStats.missed}</strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  {p.nextAppointment ? (
                    <span>
                      Next Visit:{' '}
                      <strong className="text-slate-800">
                        {p.nextAppointment.doctorName} ({formatDateDisplay(p.nextAppointment.date)})
                      </strong>
                    </span>
                  ) : (
                    <span>No upcoming appointments</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity, Appointments, Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600" /> Recent Activity
            </h2>
            <Link to="/caregiver/monitoring" className="text-xs font-semibold text-emerald-700">
              Monitor All
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No recent dose activity yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.slice(0, 6).map((act) => (
                <div key={act._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {act.patientId?.name || 'Patient'} — {act.medicineName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Scheduled {formatTime12h(act.scheduledTime)} • Confirmed{' '}
                      {formatConfirmTime(act.confirmedAt)}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                      STATUS_STYLES[act.status]
                    }`}
                  >
                    {act.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-sky-600" /> Upcoming Visits
            </h2>
            <Link to="/caregiver/appointments" className="text-xs font-semibold text-sky-700">
              View All
            </Link>
          </div>
          {upcomingAppointments.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No upcoming appointments.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingAppointments.map((appt) => (
                <div
                  key={appt._id}
                  className="p-3 rounded-2xl bg-slate-50/70 border border-slate-100"
                >
                  <p className="text-xs font-bold text-sky-700">{appt.patientName}</p>
                  <p className="text-sm font-semibold text-slate-900">{appt.doctorName}</p>
                  <p className="text-xs text-slate-500">
                    {appt.hospital} • {formatDateDisplay(appt.date)} at {formatTime12h(appt.time)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-3 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="h-4 w-4 text-amber-600" /> Low Stock
            </h2>
            <Link to="/caregiver/stock" className="text-xs font-semibold text-amber-700">
              All Stock
            </Link>
          </div>
          {lowStockAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No low-stock alerts.</p>
          ) : (
            <div className="space-y-2">
              {lowStockAlerts.map((item) => (
                <div
                  key={item.medicineId}
                  className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200"
                >
                  <p className="text-xs font-bold text-amber-900">{item.patientName}</p>
                  <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                  <p className="text-xs text-amber-800">
                    {item.remainingStock} {item.unit}(s) left
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
