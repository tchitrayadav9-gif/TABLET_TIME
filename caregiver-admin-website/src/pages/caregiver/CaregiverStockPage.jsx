import { useCallback, useEffect, useState } from 'react';
import { Package, AlertTriangle } from 'lucide-react';
import api from '../../api/axios';

export function CaregiverStockPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [medicines, setMedicines] = useState([]);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/caregiver/patients')
      .then((res) => setPatients(res.data.data.patients || []))
      .catch(() => {});
  }, []);

  const loadStock = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/caregiver/stock', {
        params: { patientId: selectedPatient },
      });
      setMedicines(res.data.data.medicines || []);
      setLowStockAlerts(res.data.data.lowStockAlerts || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load stock monitoring.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient]);

  useEffect(() => {
    loadStock();
  }, [loadStock]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Medicine Stock Monitoring
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track remaining quantities and receive low-stock alerts across linked patients.
          </p>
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

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {lowStockAlerts.length > 0 && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-900">
              {lowStockAlerts.length} low-stock alert(s) require attention
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              {lowStockAlerts
                .map((m) => `${m.patientName}: ${m.name} (${m.remainingStock} left)`)
                .join(' • ')}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : medicines.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <Package className="h-9 w-9 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No medicine stock records found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {medicines.map((med) => {
            const pct =
              med.totalStock > 0
                ? Math.min(100, Math.round((med.remainingStock / med.totalStock) * 100))
                : 0;
            return (
              <div
                key={med._id}
                className={`bg-white rounded-2xl border p-4 space-y-2.5 ${
                  med.isLowStock ? 'border-amber-300' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-sky-700">{med.patientName}</span>
                    <h3 className="font-bold text-slate-900">{med.name}</h3>
                    <p className="text-xs text-slate-500">{med.dosage}</p>
                  </div>
                  {med.isLowStock && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                      Low Stock
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">
                      {med.remainingStock} / {med.totalStock} {med.unit}
                    </span>
                    <span className="font-semibold text-slate-800">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        med.isLowStock ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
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
