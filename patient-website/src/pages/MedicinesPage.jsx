import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  Plus,
  Search,
  PauseCircle,
  PlayCircle,
  Pencil,
  Trash2,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import api from '../api/axios';
import {
  FOOD_TIMING_LABELS,
  FREQUENCY_LABELS,
  MEAL_LABELS,
  formatTime12h,
} from '../utils/formatters';

export function MedicinesPage() {
  const [medicines, setMedicines] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filter !== 'all') params.filter = filter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/patient/medicines', { params });
      setMedicines(res.data.data.medicines || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medicines.');
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const handleTogglePause = async (id) => {
    try {
      await api.patch(`/patient/medicines/${id}/toggle-pause`);
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update schedule state.');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? Pending reminders for it will be removed.`)) return;
    try {
      await api.delete(`/patient/medicines/${id}`);
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete medicine.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">My Medicines</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage prescriptions, schedules, and pause/resume status.
          </p>
        </div>
        <Link
          to="/medicines/new"
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
        >
          <Plus className="h-4 w-4" />
          Add Medicine
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search medicines by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { key: 'all', label: 'All' },
            { key: 'active', label: 'Active' },
            { key: 'paused', label: 'Paused' },
            { key: 'low-stock', label: 'Low Stock' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 h-10 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                filter === tab.key
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-3xl bg-white border border-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : medicines.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Pill className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">No medicines found</h2>
          <p className="text-sm text-slate-500 mt-1">
            Start by adding your first prescribed medicine and schedule.
          </p>
          <Link
            to="/medicines/new"
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {medicines.map((med) => {
            const isLow = med.remainingStock <= med.lowStockThreshold;
            return (
              <div
                key={med._id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {med.imageUrl ? (
                        <img
                          src={med.imageUrl}
                          alt={med.name}
                          className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <Pill className="h-7 w-7" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 truncate">{med.name}</h3>
                        <p className="text-xs text-slate-600">
                          {med.dosage} • {med.quantityPerDose} {med.unit} •{' '}
                          {FREQUENCY_LABELS[med.frequency]}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        med.isPaused
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {med.isPaused ? 'Paused' : 'Active'}
                    </span>
                  </div>

                  {/* Schedule Timings */}
                  <div className="flex flex-wrap gap-1.5">
                    {(med.schedules || []).map((slot, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-sky-50/80 border border-sky-100 text-xs font-medium text-sky-800"
                      >
                        {formatTime12h(slot.time)} • {MEAL_LABELS[slot.mealCategory]} (
                        {FOOD_TIMING_LABELS[slot.foodTiming]})
                      </span>
                    ))}
                  </div>

                  {/* Stock summary */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-500">
                      Remaining Stock:{' '}
                      <strong className={isLow ? 'text-amber-700' : 'text-slate-900'}>
                        {med.remainingStock} / {med.totalStock} {med.unit}(s)
                      </strong>
                    </span>
                    {isLow && (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Low Stock
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                  <Link
                    to={`/medicines/${med._id}`}
                    className="h-9 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </Link>
                  <Link
                    to={`/medicines/${med._id}/edit`}
                    className="h-9 rounded-xl border border-slate-200 text-xs font-semibold text-sky-700 hover:bg-sky-50 flex items-center justify-center gap-1"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTogglePause(med._id)}
                    className="h-9 rounded-xl border border-slate-200 text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center justify-center gap-1"
                  >
                    {med.isPaused ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pause
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(med._id, med.name)}
                    className="h-9 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center justify-center gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
