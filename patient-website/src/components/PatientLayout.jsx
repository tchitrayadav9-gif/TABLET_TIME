import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  Pill,
  CalendarDays,
  History,
  Package,
  PhoneCall,
  Users,
  UserCircle,
  Bell,
  Plus,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { getSocket } from '../utils/socketClient';

const PRIMARY_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/schedule', label: 'Schedule', icon: Clock },
  { to: '/medicines', label: 'Medicines', icon: Pill },
  { to: '/appointments', label: 'Visits', icon: CalendarDays },
];

const SECONDARY_NAV = [
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/history', label: 'Medicine History', icon: History },
  { to: '/stock', label: 'Medicine Stock', icon: Package },
  { to: '/emergency-contacts', label: 'Emergency Contacts', icon: PhoneCall },
  { to: '/caregivers', label: 'Caregiver Linking', icon: Users },
  { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
];

export function PatientLayout() {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    const fetchUnread = () => {
      api
        .get('/patient/notifications')
        .then((res) => {
          if (active) setUnreadCount(res.data.data.unreadCount || 0);
        })
        .catch(() => {});
    };
    fetchUnread();

    const socket = getSocket();
    if (socket) {
      socket.on('notification:new', fetchUnread);
      return () => {
        active = false;
        socket.off('notification:new', fetchUnread);
      };
    }
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen bg-slate-50/70 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200/80 z-20">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-100">
          <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Pill className="h-5 w-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 tracking-tight block leading-none">
              TABLET TIME
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
              Patient Portal
            </span>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-6">
          <Link
            to="/medicines/new"
            className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20 transition"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </Link>

          <nav className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={navLinkClass}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label === 'Visits' ? 'Appointments' : item.label}
                </NavLink>
              );
            })}
            <div className="pt-3 pb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Health & Account
            </div>
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={navLinkClass}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.to === '/notifications' && unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500 text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="h-9 w-9 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center text-sm shrink-0">
              {user?.name?.[0]?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
              <p className="text-xs text-slate-500 truncate">{user?.fullPhone || user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 h-9 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 h-14 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Pill className="h-4 w-4" />
          </div>
          <span className="font-bold text-slate-900 text-sm tracking-tight">TABLET TIME</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/notifications"
            className="relative p-2 rounded-xl border border-slate-200 text-slate-700"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </Link>
          <Link
            to="/medicines/new"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Link>
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
            className="p-2 rounded-xl border border-slate-200 text-slate-700"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer for secondary routes */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
          <div className="w-72 bg-white h-full shadow-2xl flex flex-col p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <p className="font-bold text-slate-900 text-sm">{user?.name}</p>
                <p className="text-xs text-slate-500">{user?.fullPhone || user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={navLinkClass}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label === 'Visits' ? 'Appointments' : item.label}
                  </NavLink>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={logout}
              className="w-full h-10 rounded-xl border border-slate-200 text-sm font-semibold text-rose-600 flex items-center justify-center gap-2 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200/90 px-2 py-1.5 flex items-center justify-around">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium ${
                active ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium ${
            SECONDARY_NAV.some((s) => location.pathname.startsWith(s.to))
              ? 'text-emerald-700'
              : 'text-slate-500'
          }`}
        >
          <UserCircle className="h-5 w-5" />
          More
        </button>
      </nav>
    </div>
  );
}
