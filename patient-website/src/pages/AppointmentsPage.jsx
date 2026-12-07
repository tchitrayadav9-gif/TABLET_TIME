import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, MapPin, Trash2, CheckCircle2, X } from 'lucide-react';
import api from '../api/axios';
import { formatDateDisplay, formatTime12h } from '../utils/formatters';

export function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [doctorName, setDoctorName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [hospital, setHospital] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/patient/appointments');
      setAppointments(res.data.data.appointments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/patient/appointments', {
        doctorName,
        specialty,
        hospital,
        date,
        time,
        location,
        notes,
      });
      setDoctorName('');
      setSpecialty('');
      setHospital('');
      setDate('');
      setTime('10:00');
      setLocation('');
      setNotes('');
      setShowForm(false);
      await loadAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not schedule appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.put(`/patient/appointments/${id}`, { status });
      loadAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update appointment.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this appointment?')) return;
    try {
      await api.delete(`/patient/appointments/${id}`);
      loadAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete appointment.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Doctor Appointments</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track upcoming consultations, hospital locations, and visit notes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close Form' : 'Add Appointment'}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-3xl border border-emerald-200 p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">Schedule New Appointment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Doctor Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dr. Priya Menon"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Specialty (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Cardiologist"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Hospital / Clinic *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. City Care Hospital"
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
              <input
                type="text"
                placeholder="e.g. Block B, Room 204"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Time *</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              placeholder="Bring fasting blood sugar lab report..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Appointment'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-44 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : appointments.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <CalendarDays className="h-10 w-10 text-sky-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No appointments added yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {appointments.map((appt) => (
            <div
              key={appt._id}
              className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{appt.doctorName}</h3>
                  <p className="text-xs text-slate-500">
                    {appt.specialty ? `${appt.specialty} • ` : ''}
                    {appt.hospital}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                    appt.status === 'completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : appt.status === 'cancelled'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {appt.status}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">
                  {formatDateDisplay(appt.date)} at {formatTime12h(appt.time)}
                </p>
                {appt.location && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-sky-600" /> {appt.location}
                  </p>
                )}
                {appt.notes && (
                  <p className="bg-slate-50 rounded-xl p-2.5 text-slate-600 mt-1">{appt.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                {appt.status === 'upcoming' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(appt._id, 'completed')}
                    className="h-8 px-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(appt._id)}
                  className="h-8 px-3 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-50 ml-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
