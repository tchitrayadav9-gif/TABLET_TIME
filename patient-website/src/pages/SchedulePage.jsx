import { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  SkipForward,
  AlarmClock,
  Pill,
  Calendar,
} from 'lucide-react';
import api from '../api/axios';
import {
  FOOD_TIMING_LABELS,
  MEAL_LABELS,
  STATUS_STYLES,
  formatDateDisplay,
  formatTime12h,
} from '../utils/formatters';

export function SchedulePage() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [doses, setDoses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/patient/schedule', { params: { date } });
      setDoses(res.data.data.doses || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load daily schedule.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleAction = async (doseId, action, snoozeMinutes = 15) => {
    setBusyId(doseId);
    setError('');
    try {
      await api.patch(`/patient/doses/${doseId}/action`, { action, snoozeMinutes });
      await loadSchedule();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update dose.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Daily Medicine Schedule</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Chronological doses for {formatDateDisplay(date)}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 h-10">
          <Calendar className="h-4 w-4 text-emerald-600" />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="text-sm font-medium text-slate-700 focus:outline-none bg-transparent"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : doses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Clock className="h-10 w-10 text-sky-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">No medicines scheduled</h2>
          <p className="text-sm text-slate-500 mt-1">
            Add an active medicine schedule covering this date to see reminders here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {doses.map((dose) => {
            const isFinalized = dose.status === 'taken' || dose.status === 'skipped';
            const remaining = dose.medicineId?.remainingStock;

            return (
              <div
                key={dose._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {dose.medicineImage ? (
                      <img
                        src={dose.medicineImage}
                        alt={dose.medicineName}
                        className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <Pill className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 truncate">{dose.medicineName}</h3>
                      <p className="text-xs text-slate-600">
                        {dose.dosage} • {dose.quantityPerDose} {dose.unit}
                        {remaining !== undefined ? ` • ${remaining} left in stock` : ''}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                          {MEAL_LABELS[dose.mealCategory] || dose.mealCategory}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700">
                          {FOOD_TIMING_LABELS[dose.foodTiming] || dose.foodTiming}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-slate-900">
                      {formatTime12h(dose.scheduledTime)}
                    </p>
                    <span
                      className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                        STATUS_STYLES[dose.status]
                      }`}
                    >
                      {dose.status}
                    </span>
                  </div>
                </div>

                {!isFinalized ? (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === dose._id}
                      onClick={() => handleAction(dose._id, 'taken')}
                      className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Taken
                    </button>
                    <button
                      type="button"
                      disabled={busyId === dose._id}
                      onClick={() => handleAction(dose._id, 'snooze', 15)}
                      className="h-10 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                    >
                      <AlarmClock className="h-4 w-4" />
                      Snooze
                    </button>
                    <button
                      type="button"
                      disabled={busyId === dose._id}
                      onClick={() => handleAction(dose._id, 'skip')}
                      className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                    >
                      <SkipForward className="h-4 w-4" />
                      Skip
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 pt-1">
                    Confirmed at{' '}
                    {dose.confirmedAt
                      ? new Date(dose.confirmedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
