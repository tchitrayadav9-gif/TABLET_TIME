import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CalendarDays,
  PackageOpen,
  BellRing,
  ArrowRight,
  SkipForward,
  AlarmClock,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  FOOD_TIMING_LABELS,
  MEAL_LABELS,
  STATUS_STYLES,
  formatDateDisplay,
  formatTime12h,
} from '../utils/formatters';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/patient/dashboard');
      setDashboard(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDoseAction = async (doseId, action) => {
    setActionBusy(doseId);
    try {
      await api.patch(`/patient/doses/${doseId}/action`, {
        action,
        snoozeMinutes: action === 'snooze' ? 15 : undefined,
      });
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update dose status.');
    } finally {
      setActionBusy('');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-3xl bg-white border border-slate-200/70" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-white border border-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  const stats = dashboard?.todayStats || {
    totalScheduled: 0,
    taken: 0,
    pending: 0,
    missed: 0,
  };
  const nextReminder = dashboard?.nextReminder;
  const upcomingAppointments = dashboard?.upcomingAppointments || [];
  const lowStockAlerts = dashboard?.lowStockAlerts || [];
  const todaySchedule = dashboard?.todaySchedule || [];

  return (
    <div className="space-y-5">
      {/* Welcome Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-emerald-600 to-sky-600 text-white p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              {formatDateDisplay(dashboard?.todayDate)} • {dashboard?.timezone}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold mt-1">
              {getGreeting()}, {user?.name?.split(' ')[0]}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
              Stay on track with your daily medications and doctor visits.
            </p>
          </div>
          <Link
            to="/medicines/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-700 text-xs sm:text-sm font-semibold shadow-sm hover:bg-emerald-50 transition"
          >
            <Pill className="h-4 w-4" />
            Add Medicine
          </Link>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary Metric Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Medicines</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{dashboard?.totalMedicines ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {dashboard?.activeMedicines ?? 0} active
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Doses</p>
          <p className="text-2xl font-bold text-sky-700 mt-1">{stats.totalScheduled}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Scheduled today</p>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-200/70 p-4 shadow-xs">
          <p className="text-xs font-medium text-emerald-700">Taken</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.taken}</p>
          <p className="text-[11px] text-emerald-700/70 mt-0.5">Confirmed</p>
        </div>

        <div className="rounded-2xl bg-white border border-sky-200/70 p-4 shadow-xs">
          <p className="text-xs font-medium text-sky-700">Pending</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">{stats.pending}</p>
          <p className="text-[11px] text-sky-700/70 mt-0.5">Remaining</p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white border border-rose-200/70 p-4 shadow-xs">
          <p className="text-xs font-medium text-rose-700">Missed</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{stats.missed}</p>
          <p className="text-[11px] text-rose-700/70 mt-0.5">Overdue</p>
        </div>
      </section>

      {/* Next Medicine Reminder + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Next Reminder Card */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <BellRing className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Next Medicine Reminder</h2>
            </div>
            <Link
              to="/schedule"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
            >
              Full Schedule <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {nextReminder ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {nextReminder.medicineImage ? (
                    <img
                      src={nextReminder.medicineImage}
                      alt={nextReminder.medicineName}
                      className="h-12 w-12 rounded-xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Pill className="h-6 w-6" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900">{nextReminder.medicineName}</h3>
                    <p className="text-xs text-slate-600">
                      {nextReminder.dosage} • {nextReminder.quantityPerDose} {nextReminder.unit}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-slate-200 text-slate-700">
                        {MEAL_LABELS[nextReminder.mealCategory] || nextReminder.mealCategory}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 border border-sky-100 text-sky-700">
                        {FOOD_TIMING_LABELS[nextReminder.foodTiming] || nextReminder.foodTiming}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-emerald-700">
                    {formatTime12h(nextReminder.scheduledTime)}
                  </p>
                  <span
                    className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                      STATUS_STYLES[nextReminder.status]
                    }`}
                  >
                    {nextReminder.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={actionBusy === nextReminder._id}
                  onClick={() => handleDoseAction(nextReminder._id, 'taken')}
                  className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Taken
                </button>
                <button
                  type="button"
                  disabled={actionBusy === nextReminder._id}
                  onClick={() => handleDoseAction(nextReminder._id, 'snooze')}
                  className="h-10 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                >
                  <AlarmClock className="h-4 w-4" />
                  Snooze 15m
                </button>
                <button
                  type="button"
                  disabled={actionBusy === nextReminder._id}
                  onClick={() => handleDoseAction(nextReminder._id, 'skip')}
                  className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                >
                  <SkipForward className="h-4 w-4" />
                  Skip
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">All caught up for now!</p>
              <p className="text-xs text-slate-500 mt-1">
                No pending reminders remaining for today.
              </p>
            </div>
          )}
        </section>

        {/* Low Stock Alerts */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Low-Stock Alerts</h2>
            </div>
            <Link
              to="/stock"
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1"
            >
              Manage Stock <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {lowStockAlerts.length > 0 ? (
            <div className="space-y-2.5">
              {lowStockAlerts.slice(0, 4).map((med) => (
                <div
                  key={med._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-amber-200 bg-amber-50/50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{med.name}</p>
                    <p className="text-xs text-amber-800">
                      {med.remainingStock} {med.unit}(s) left (alert at {med.lowStockThreshold})
                    </p>
                  </div>
                  <Link
                    to="/stock"
                    className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs font-semibold text-amber-800 hover:bg-amber-100 shrink-0"
                  >
                    Refill
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center">
              <PackageOpen className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">Stock levels healthy</p>
              <p className="text-xs text-slate-500 mt-1">
                None of your medicines are running low.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Upcoming Appointments & Today's Timeline Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                <Clock className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Today&apos;s Doses</h2>
            </div>
            <Link to="/schedule" className="text-xs font-semibold text-emerald-700">
              View All
            </Link>
          </div>

          {todaySchedule.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {todaySchedule.slice(0, 5).map((dose) => (
                <div key={dose._id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {dose.medicineName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatTime12h(dose.scheduledTime)} • {MEAL_LABELS[dose.mealCategory]} (
                      {FOOD_TIMING_LABELS[dose.foodTiming]})
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                      STATUS_STYLES[dose.status]
                    }`}
                  >
                    {dose.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-4 text-center">
              No medicines scheduled for today yet.
            </p>
          )}
        </section>

        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                <CalendarDays className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Upcoming Appointments</h2>
            </div>
            <Link to="/appointments" className="text-xs font-semibold text-sky-700">
              Manage
            </Link>
          </div>

          {upcomingAppointments.length > 0 ? (
            <div className="space-y-2.5">
              {upcomingAppointments.map((appt) => (
                <div
                  key={appt._id}
                  className="p-3 rounded-2xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {appt.doctorName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{appt.hospital}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-sky-700">{formatDateDisplay(appt.date)}</p>
                    <p className="text-xs text-slate-500">{formatTime12h(appt.time)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center">
              <p className="text-sm text-slate-500">No upcoming doctor appointments.</p>
              <Link
                to="/appointments"
                className="inline-block mt-2 text-xs font-semibold text-sky-700 hover:underline"
              >
                + Schedule an Appointment
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
