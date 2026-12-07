import { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Pill,
  Bell,
  AlertCircle,
  Stethoscope,
  HeartPulse,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../../api/axios';

const ROLE_COLORS = ['#10b981', '#0ea5e9', '#6366f1'];

export function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setStats(res.data.data.stats))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load admin metrics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <div key={n} className="h-24 rounded-2xl bg-white border border-slate-200" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const roleData = [
    { name: 'Patients', value: stats?.totalPatients || 0 },
    { name: 'Caregivers', value: stats?.totalCaregivers || 0 },
    { name: 'Admins', value: stats?.totalAdmins || 0 },
  ].filter((d) => d.value > 0);

  const notifChartData = (stats?.notifications?.byType || []).map((item) => ({
    type: item.type.replace(/_/g, ' '),
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Platform-wide user statistics, medicine records, and notification delivery health.
        </p>
      </div>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-sky-600" /> Registered Users
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats?.totalUsers ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-200/70 p-4">
          <p className="text-xs text-emerald-700 flex items-center gap-1.5">
            <HeartPulse className="h-3.5 w-3.5" /> Total Patients
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats?.totalPatients ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-sky-200/70 p-4">
          <p className="text-xs text-sky-700 flex items-center gap-1.5">
            <Stethoscope className="h-3.5 w-3.5" /> Total Caregivers
          </p>
          <p className="text-2xl font-bold text-sky-600 mt-1">{stats?.totalCaregivers ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Pill className="h-3.5 w-3.5 text-emerald-600" /> Medicine Records
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats?.totalMedicines ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-200/70 p-4">
          <p className="text-xs text-emerald-700 flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" /> Active Accounts
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats?.activeAccounts ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-rose-200/70 p-4">
          <p className="text-xs text-rose-700 flex items-center gap-1.5">
            <UserX className="h-3.5 w-3.5" /> Disabled Accounts
          </p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{stats?.disabledAccounts ?? 0}</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5 text-sky-600" /> Notifications Sent
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {stats?.notifications?.total ?? 0}
          </p>
          <p className="text-[11px] text-slate-400">
            {stats?.notifications?.delivered ?? 0} delivered / {stats?.notifications?.failed ?? 0}{' '}
            failed
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-amber-200/80 p-4">
          <p className="text-xs text-amber-700 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5" /> Open Problems
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats?.openProblems ?? 0}</p>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Notifications by Type</h2>
          {notifChartData.length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">
              No notifications dispatched yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={notifChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="type" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Count" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">User Role Distribution</h2>
          {roleData.length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">No users found.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                  >
                    {roleData.map((entry, idx) => (
                      <Cell key={entry.name} fill={ROLE_COLORS[idx % ROLE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
