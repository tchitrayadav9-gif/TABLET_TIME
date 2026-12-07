import { useCallback, useEffect, useState } from 'react';
import { PhoneCall, Plus, Trash2, Star, X } from 'lucide-react';
import api from '../api/axios';

export function EmergencyContactsPage() {
  const [contacts, setContacts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadContacts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/patient/emergency-contacts');
      setContacts(res.data.data.contacts || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load emergency contacts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/patient/emergency-contacts', { name, relationship, phone, isPrimary });
      setName('');
      setRelationship('');
      setPhone('');
      setIsPrimary(false);
      setShowForm(false);
      await loadContacts();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save contact.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetPrimary = async (id) => {
    try {
      await api.put(`/patient/emergency-contacts/${id}`, { isPrimary: true });
      loadContacts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update primary contact.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this emergency contact?')) return;
    try {
      await api.delete(`/patient/emergency-contacts/${id}`);
      loadContacts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete contact.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Emergency Contacts</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Save trusted contacts for quick access during emergencies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close' : 'Add Contact'}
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
          className="bg-white rounded-3xl border border-emerald-200 p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">New Emergency Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Rohan Verma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Relationship *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Son, Spouse, Doctor"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                placeholder="+91 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Mark as primary emergency contact
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              {submitting ? 'Saving...' : 'Save Contact'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-40 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : contacts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <PhoneCall className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No emergency contacts saved yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contacts.map((c) => (
            <div
              key={c._id}
              className={`bg-white rounded-3xl border p-5 space-y-3 ${
                c.isPrimary ? 'border-emerald-300' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{c.name}</h3>
                    {c.isPrimary && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Primary
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{c.relationship}</p>
                  <p className="text-sm font-semibold text-sky-700 mt-2">{c.phone}</p>
                </div>

                <a
                  href={`tel:${c.phone}`}
                  className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 shrink-0"
                  aria-label={`Call ${c.name}`}
                >
                  <PhoneCall className="h-4 w-4" />
                </a>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                {!c.isPrimary && (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(c._id)}
                    className="h-8 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 hover:bg-slate-100"
                  >
                    <Star className="h-3.5 w-3.5 text-amber-500" /> Set Primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(c._id)}
                  className="h-8 px-3 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-50 ml-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
