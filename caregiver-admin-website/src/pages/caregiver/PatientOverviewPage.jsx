import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pill, CalendarDays, PhoneCall, Package } from 'lucide-react';
import api from '../../api/axios';
import {
  STATUS_STYLES,
  formatConfirmTime,
  formatDateDisplay,
  formatTime12h,
} from '../../utils/formatters';

export function PatientOverviewPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get(`/caregiver/patients/${patientId}/overview`);
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load patient overview.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 10000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl bg-white border border-rose-200 p-6 text-center space-y-3">
        <p className="text-sm text-rose-700">{error || 'Patient unavailable'}</p>
        <button
          type="button"
          onClick={() => navigate('/caregiver/patients')}
          className="text-sm font-semibold text-emerald-700 hover:underline"
        >
          Back to Linked Patients
        </button>
      </div>
    );
  }

  const { patient, todayDoses, medicines, appointments, emergencyContacts } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/caregiver/patients')}
          className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{patient.name}</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {patient.fullPhone || patient.email} • Timezone: {patient.timezone}
            {patient.bloodGroup ? ` • Blood Group: ${patient.bloodGroup}` : ''}
          </p>
        </div>
      </div>

      {/* Today's Medicine Monitoring */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Pill className="h-4 w-4 text-emerald-600" /> Today&apos;s Medicine Schedule
        </h2>
        {todayDoses.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">No doses scheduled today.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5">Scheduled</th>
                  <th className="px-4 py-2.5">Confirmed At</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {todayDoses.map((d) => (
                  <tr key={d._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {d.medicineName}{' '}
                      <span className="text-xs font-normal text-slate-500">({d.dosage})</span>
                    </td>
                    <td className="px-4 py-3 text-xs">{formatTime12h(d.scheduledTime)}</td>
                    <td className="px-4 py-3 text-xs">{formatConfirmTime(d.confirmedAt)}</td>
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
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Stock */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-4 w-4 text-amber-600" /> Medicine Stock
          </h2>
          {medicines.length === 0 ? (
            <p className="text-xs text-slate-500">No medicines recorded.</p>
          ) : (
            <div className="space-y-2">
              {medicines.map((m) => (
                <div
                  key={m._id}
                  className="p-3 rounded-2xl border border-slate-100 bg-slate-50/70 flex justify-between items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.dosage}</p>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      m.remainingStock <= m.lowStockThreshold ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {m.remainingStock} / {m.totalStock} {m.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Appointments */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-sky-600" /> Appointments
          </h2>
          {appointments.length === 0 ? (
            <p className="text-xs text-slate-500">No appointments recorded.</p>
          ) : (
            <div className="space-y-2">
              {appointments.map((a) => (
                <div key={a._id} className="p-3 rounded-2xl border border-slate-100 bg-slate-50/70">
                  <p className="text-sm font-semibold text-slate-900">{a.doctorName}</p>
                  <p className="text-xs text-slate-500">{a.hospital}</p>
                  <p className="text-xs font-semibold text-sky-700 mt-1">
                    {formatDateDisplay(a.date)} at {formatTime12h(a.time)} ({a.status})
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Emergency Contacts */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-rose-600" /> Emergency Contacts
          </h2>
          {emergencyContacts.length === 0 ? (
            <p className="text-xs text-slate-500">No emergency contacts saved.</p>
          ) : (
            <div className="space-y-2">
              {emergencyContacts.map((c) => (
                <div key={c._id} className="p-3 rounded-2xl border border-slate-100 bg-slate-50/70">
                  <p className="text-sm font-semibold text-slate-900">
                    {c.name} {c.isPrimary ? '★' : ''}
                  </p>
                  <p className="text-xs text-slate-500">{c.relationship}</p>
                  <a href={`tel:${c.phone}`} className="text-xs font-bold text-emerald-700">
                    {c.phone}
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
