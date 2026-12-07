import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import api from '../../api/axios';
import { formatDateDisplay, formatTime12h } from '../../utils/formatters';

export function CaregiverAppointmentsPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [upcoming, setUpcoming] = useState([]);
  const [completed, setCompleted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/caregiver/patients')
      .then((res) => setPatients(res.data.data.patients || []))
      .catch(() => {});
  }, []);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/caregiver/appointments', {
        params: { patientId: selectedPatient },
      });
      setUpcoming(res.data.data.upcoming || []);
      setCompleted(res.data.data.completed || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const renderCard = (appt) => (
    <div
      key={appt._id}
      className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 shadow-xs"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-emerald-700">{appt.patientName}</span>
          <h3 className="font-bold text-slate-900">{appt.doctorName}</h3>
          <p className="text-xs text-slate-500">{appt.hospital}</p>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
            appt.status === 'completed'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-sky-50 text-sky-700'
          }`}
        >
          {appt.status}
        </span>
      </div>
      <p className="text-xs font-semibold text-slate-800">
        {formatDateDisplay(appt.date)} at {formatTime12h(appt.time)}
      </p>
      {appt.location && (
        <p className="text-xs text-slate-500 flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-sky-600" /> {appt.location}
        </p>
      )}
      {appt.notes && <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2">{appt.notes}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Appointment Monitoring</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track upcoming and completed doctor visits for all connected patients.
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

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-sky-600" /> Upcoming Appointments (
              {upcoming.length})
            </h2>
            {upcoming.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                No upcoming appointments.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcoming.map(renderCard)}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Completed Appointments ({completed.length})
            </h2>
            {completed.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                No completed appointments yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {completed.map(renderCard)}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
