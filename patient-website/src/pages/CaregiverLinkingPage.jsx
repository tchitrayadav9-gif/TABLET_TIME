import { useCallback, useEffect, useState } from 'react';
import { Copy, RefreshCw, ShieldOff, Users, Check } from 'lucide-react';
import api from '../api/axios';

export function CaregiverLinkingPage() {
  const [linkingId, setLinkingId] = useState('');
  const [caregivers, setCaregivers] = useState([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLinks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/patient/caregivers');
      setLinkingId(res.data.data.patientLinkingId || '');
      setCaregivers(res.data.data.caregivers || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load caregiver linking data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLinks();
  }, [loadLinks]);

  const handleCopy = async () => {
    if (!linkingId) return;
    await navigator.clipboard.writeText(linkingId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = async () => {
    if (
      !window.confirm(
        'Generate a new Patient Linking ID? New caregivers will need the new ID to connect.'
      )
    ) {
      return;
    }
    try {
      const res = await api.post('/patient/caregivers/regenerate-id');
      setLinkingId(res.data.data.patientLinkingId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to regenerate linking ID.');
    }
  };

  const handleRevoke = async (linkId, caregiverName) => {
    if (!window.confirm(`Revoke access for ${caregiverName || 'this caregiver'}?`)) return;
    try {
      await api.delete(`/patient/caregivers/${linkId}`);
      await loadLinks();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke caregiver access.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Caregiver Linking</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Share your secure Patient Linking ID with trusted caregivers and manage their access.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Linking ID Card */}
      <section className="bg-white rounded-3xl border border-emerald-200 p-5 sm:p-6 space-y-4 shadow-xs">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
            Secure Linking Code
          </span>
          <h2 className="text-base font-bold text-slate-900 mt-1.5">Your Patient Linking ID</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            A caregiver can enter this ID in their Caregiver Portal to monitor your schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-lg sm:text-xl font-bold tracking-wider text-slate-900">
            {loading ? 'Loading...' : linkingId}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy ID'}
          </button>

          <button
            type="button"
            onClick={handleRegenerate}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Regenerate ID
          </button>
        </div>
      </section>

      {/* Connected Caregivers */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Connected Caregivers</h2>
        </div>

        {loading ? (
          <div className="h-24 rounded-2xl bg-slate-50 animate-pulse" />
        ) : caregivers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center">
            <p className="text-sm font-semibold text-slate-800">No caregivers connected yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Connected caregivers will appear here once they link using your ID.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {caregivers.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/50"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {item.caregiver?.name || 'Caregiver'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.caregiver?.fullPhone || item.caregiver?.email} • Linked{' '}
                    {new Date(item.linkedAt).toLocaleDateString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRevoke(item.id, item.caregiver?.name)}
                  className="h-9 px-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Revoke Access
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
