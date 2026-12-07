import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, Unlink, ArrowRight, Users } from 'lucide-react';
import api from '../../api/axios';
import { formatDateDisplay } from '../../utils/formatters';

export function CaregiverPatientsPage() {
  const [patients, setPatients] = useState([]);
  const [linkingId, setLinkingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/caregiver/patients');
      setPatients(res.data.data.patients || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load linked patients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const handleLink = async (e) => {
    e.preventDefault();
    if (!linkingId.trim()) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/caregiver/patients/link', {
        patientLinkingId: linkingId.trim(),
      });
      setMessage(res.data.message);
      setLinkingId('');
      await loadPatients();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not link patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlink = async (patientId, patientName) => {
    if (!window.confirm(`Unlink ${patientName} from your caregiver dashboard?`)) return;
    setError('');
    try {
      await api.delete(`/caregiver/patients/${patientId}`);
      await loadPatients();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to unlink patient.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Linked Patients</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Connect multiple patients instantly using their secure Patient Linking ID.
        </p>
      </div>

      {/* Link Patient Card */}
      <form
        onSubmit={handleLink}
        className="bg-white rounded-3xl border border-emerald-200 p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center shadow-xs"
      >
        <input
          type="text"
          required
          placeholder="Enter Patient Linking ID (e.g. TT-8A3F1C9B)"
          value={linkingId}
          onChange={(e) => setLinkingId(e.target.value.toUpperCase())}
          className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-mono uppercase focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {submitting ? 'Connecting...' : 'Connect Patient'}
        </button>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : patients.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center">
          <Users className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-base font-bold text-slate-900">No linked patients yet</p>
          <p className="text-sm text-slate-500 mt-1">
            Ask a patient for their Patient Linking ID from their Patient Portal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {patients.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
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
                  <div>
                    <h3 className="font-bold text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-500">{p.fullPhone || p.email}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                  {p.todayStats.progressPercent}% today
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${p.todayStats.progressPercent}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-emerald-50 py-2 text-emerald-800">
                  <span className="block font-bold text-sm">{p.todayStats.taken}</span>
                  Taken
                </div>
                <div className="rounded-xl bg-sky-50 py-2 text-sky-800">
                  <span className="block font-bold text-sm">{p.todayStats.pending}</span>
                  Pending
                </div>
                <div className="rounded-xl bg-rose-50 py-2 text-rose-800">
                  <span className="block font-bold text-sm">{p.todayStats.missed}</span>
                  Missed
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Next appointment:{' '}
                <strong className="text-slate-800">
                  {p.nextAppointment
                    ? `${p.nextAppointment.doctorName} (${formatDateDisplay(p.nextAppointment.date)})`
                    : 'None scheduled'}
                </strong>
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Link
                  to={`/caregiver/patients/${p.id}`}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                >
                  View Full Profile <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleUnlink(p.id, p.name)}
                  className="h-8 px-3 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-50"
                >
                  <Unlink className="h-3.5 w-3.5" /> Unlink
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
