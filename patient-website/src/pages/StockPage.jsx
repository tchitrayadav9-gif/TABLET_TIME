import { useCallback, useEffect, useState } from 'react';
import { Package, AlertTriangle, RefreshCw } from 'lucide-react';
import api from '../api/axios';

export function StockPage() {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingMed, setEditingMed] = useState(null);
  const [remainingInput, setRemainingInput] = useState('');
  const [totalInput, setTotalInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/patient/medicines');
      setMedicines(res.data.data.medicines || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load stock.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const openRefill = (med) => {
    setEditingMed(med);
    setRemainingInput(String(med.remainingStock));
    setTotalInput(String(med.totalStock));
  };

  const handleSaveStock = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.patch(`/patient/medicines/${editingMed._id}/stock`, {
        remainingStock: Number(remainingInput),
        totalStock: Number(totalInput),
      });
      setEditingMed(null);
      await loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update stock.');
    } finally {
      setSaving(false);
    }
  };

  const lowStock = medicines.filter((m) => m.remainingStock <= m.lowStockThreshold);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Medicine Stock</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Remaining tablets are automatically deducted when you mark a dose as taken.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-900">
              {lowStock.length} medicine(s) running low
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              {lowStock.map((m) => `${m.name} (${m.remainingStock} left)`).join(', ')}
            </p>
          </div>
        </div>
      )}

      {editingMed && (
        <form
          onSubmit={handleSaveStock}
          className="bg-white rounded-3xl border border-emerald-200 p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">
            Update Stock: {editingMed.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Remaining Stock
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={remainingInput}
                onChange={(e) => setRemainingInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Total Stock</label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={totalInput}
                onChange={(e) => setTotalInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingMed(null)}
              className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
            >
              {saving ? 'Updating...' : 'Save Stock'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-44 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : medicines.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Package className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No medicine stock tracked yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {medicines.map((med) => {
            const isLow = med.remainingStock <= med.lowStockThreshold;
            const pct =
              med.totalStock > 0
                ? Math.min(100, Math.round((med.remainingStock / med.totalStock) * 100))
                : 0;
            return (
              <div
                key={med._id}
                className={`bg-white rounded-3xl border p-5 space-y-3 ${
                  isLow ? 'border-amber-300' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{med.name}</h3>
                    <p className="text-xs text-slate-500">
                      {med.dosage} • {med.quantityPerDose} {med.unit} per dose
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRefill(med)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold hover:bg-sky-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refill
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">
                      Remaining: <strong>{med.remainingStock}</strong> / {med.totalStock}{' '}
                      {med.unit}(s)
                    </span>
                    <span className={isLow ? 'text-amber-700 font-bold' : 'text-emerald-700 font-semibold'}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isLow ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
