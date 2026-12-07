import { useCallback, useEffect, useState } from 'react';
import { PhoneCall } from 'lucide-react';
import api from '../../api/axios';

export function CaregiverEmergencyPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/caregiver/patients')
      .then((res) => setPatients(res.data.data.patients || []))
      .catch(() => {});
  }, []);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/caregiver/emergency-contacts', {
        params: { patientId: selectedPatient },
      });
      setContacts(res.data.data.contacts || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load emergency contacts.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Emergency Information</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Authorized emergency contacts for your connected patients.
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
        <div className="h-44 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : contacts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <PhoneCall className="h-9 w-9 text-rose-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No emergency contacts found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts.map((c) => (
            <div
              key={c._id}
              className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                c.isPrimary ? 'border-emerald-300' : 'border-slate-200/80'
              }`}
            >
              <div>
                <span className="text-xs font-bold text-sky-700">{c.patientName}</span>
                <h3 className="font-bold text-slate-900">
                  {c.name}{' '}
                  {c.isPrimary && (
                    <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Primary
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500">{c.relationship}</p>
                <p className="text-sm font-semibold text-emerald-700 mt-1">{c.phone}</p>
              </div>
              <a
                href={`tel:${c.phone}`}
                className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 shrink-0"
              >
                <PhoneCall className="h-4 w-4" />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
