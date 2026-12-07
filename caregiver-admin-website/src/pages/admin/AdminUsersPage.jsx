import { useCallback, useEffect, useState } from 'react';
import { Search, Eye, UserCheck, UserX, X } from 'lucide-react';
import api from '../../api/axios';

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (role !== 'all') params.role = role;
      if (status !== 'all') params.status = status;
      const res = await api.get('/admin/users', { params });
      setUsers(res.data.data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [search, role, status]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleViewProfile = async (userId) => {
    try {
      const res = await api.get(`/admin/users/${userId}`);
      setSelectedProfile(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load user profile.');
    }
  };

  const handleToggleStatus = async (user) => {
    const nextActive = !user.isActive;
    const label = nextActive ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${label} ${user.name}?`)) return;

    try {
      await api.patch(`/admin/users/${user._id}/status`, { isActive: nextActive });
      await loadUsers();
      if (selectedProfile?.user?._id === user._id) {
        handleViewProfile(user._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update account status.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">User Management</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Search accounts, filter by role, inspect safe profiles, and activate or deactivate users.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm"
          />
        </div>

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Roles</option>
          <option value="patient">Patients</option>
          <option value="caregiver">Caregivers</option>
          <option value="admin">Admins</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {selectedProfile && (
        <div className="bg-white rounded-3xl border border-sky-200 p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Account Profile: {selectedProfile.user.name}
            </h2>
            <button
              type="button"
              onClick={() => setSelectedProfile(null)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50">
              <span className="text-slate-500 block">Role</span>
              <strong className="uppercase text-slate-900">{selectedProfile.user.role}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <span className="text-slate-500 block">Phone / Email</span>
              <strong className="text-slate-900">
                {selectedProfile.user.fullPhone || selectedProfile.user.email}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <span className="text-slate-500 block">Active Sessions</span>
              <strong className="text-slate-900">{selectedProfile.meta.activeSessions}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <span className="text-slate-500 block">Medicine Records</span>
              <strong className="text-slate-900">{selectedProfile.meta.medicineCount}</strong>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-400">
                        Joined {new Date(u.createdAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-sky-50 text-sky-700 border border-sky-100">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{u.fullPhone || '—'}</div>
                      <div className="text-slate-400">{u.email || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleViewProfile(u._id)}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 ${
                          u.isActive
                            ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Activate
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
