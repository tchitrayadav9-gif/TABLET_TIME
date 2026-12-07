import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pill,
  Pencil,
  PauseCircle,
  PlayCircle,
  Trash2,
  Calendar,
  Clock,
  Package,
} from 'lucide-react';
import api from '../api/axios';
import {
  FOOD_TIMING_LABELS,
  FREQUENCY_LABELS,
  MEAL_LABELS,
  formatTime12h,
} from '../utils/formatters';

export function MedicineDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [medicine, setMedicine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/patient/medicines/${id}`)
      .then((res) => setMedicine(res.data.data.medicine))
      .catch((err) => setError(err.response?.data?.message || 'Could not load medicine details.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleTogglePause = async () => {
    try {
      const res = await api.patch(`/patient/medicines/${id}/toggle-pause`);
      setMedicine(res.data.data.medicine);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update schedule state.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${medicine.name}"?`)) return;
    try {
      await api.delete(`/patient/medicines/${id}`);
      navigate('/medicines');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete medicine.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !medicine) {
    return (
      <div className="rounded-3xl bg-white border border-rose-200 p-6 text-center space-y-3">
        <p className="text-sm text-rose-700">{error || 'Medicine not found'}</p>
        <Link to="/medicines" className="text-sm font-semibold text-emerald-700 hover:underline">
          Back to Medicines
        </Link>
      </div>
    );
  }

  const pct =
    medicine.totalStock > 0
      ? Math.min(100, Math.round((medicine.remainingStock / medicine.totalStock) * 100))
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/medicines')}
            className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{medicine.name}</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {medicine.dosage} • {medicine.quantityPerDose} {medicine.unit} per dose
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold ${
            medicine.isPaused ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {medicine.isPaused ? 'Paused' : 'Active'}
        </span>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-5">
          {medicine.imageUrl ? (
            <img
              src={medicine.imageUrl}
              alt={medicine.name}
              className="h-32 w-32 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="h-32 w-32 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Pill className="h-12 w-12" />
            </div>
          )}

          <div className="flex-1 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" /> Duration
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {new Date(medicine.startDate).toLocaleDateString()} —{' '}
                  {medicine.endDate ? new Date(medicine.endDate).toLocaleDateString() : 'Ongoing'}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-sky-600" /> Frequency
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {FREQUENCY_LABELS[medicine.frequency]}
                </p>
              </div>
            </div>

            {medicine.description && (
              <p className="text-sm text-slate-600 bg-sky-50/60 border border-sky-100 rounded-2xl p-3">
                {medicine.description}
              </p>
            )}
          </div>
        </div>

        {/* Schedules */}
        <div>
          <h2 className="text-sm font-bold text-slate-900 mb-2.5">Reminder Schedule</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(medicine.schedules || []).map((slot, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {MEAL_LABELS[slot.mealCategory] || slot.mealCategory}
                  </p>
                  <p className="text-xs text-slate-500">
                    {FOOD_TIMING_LABELS[slot.foodTiming] || slot.foodTiming}
                  </p>
                </div>
                <span className="text-base font-bold text-emerald-700">
                  {formatTime12h(slot.time)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Stock */}
        <div className="p-4 rounded-2xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-800 flex items-center gap-2">
              <Package className="h-4 w-4 text-emerald-600" /> Medicine Stock
            </span>
            <span className="font-bold text-slate-900">
              {medicine.remainingStock} / {medicine.totalStock} {medicine.unit}(s)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                medicine.remainingStock <= medicine.lowStockThreshold
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500">
            Low-stock alert triggers at {medicine.lowStockThreshold} {medicine.unit}(s) or fewer.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-100">
          <Link
            to={`/medicines/${medicine._id}/edit`}
            className="px-4 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Pencil className="h-4 w-4" /> Edit Medicine
          </Link>
          <button
            type="button"
            onClick={handleTogglePause}
            className="px-4 h-10 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-sm font-semibold inline-flex items-center gap-2"
          >
            {medicine.isPaused ? (
              <>
                <PlayCircle className="h-4 w-4" /> Resume Schedule
              </>
            ) : (
              <>
                <PauseCircle className="h-4 w-4" /> Pause Schedule
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="px-4 h-10 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold inline-flex items-center gap-2 ml-auto"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}
