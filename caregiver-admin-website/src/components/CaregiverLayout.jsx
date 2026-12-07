import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Activity,
  BarChart3,
  CalendarDays,
  Package,
  PhoneCall,
  Bell,
  Stethoscope,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { getSocket } from '../utils/socketClient';

const NAV_ITEMS = [
  { to: '/caregiver/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/caregiver/patients', label: 'Linked Patients', icon: Users },
  { to: '/caregiver/monitoring', label: 'Medicine Monitoring', icon: Activity },
  { to: '/caregiver/reports', label: 'Adherence Reports', icon: BarChart3 },
  { to: '/caregiver/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/caregiver/stock', label: 'Medicine Stock', icon: Package },
  { to: '/caregiver/emergency', label: 'Emergency Info', icon: PhoneCall },
  { to: '/caregiver/notifications', label: 'Notifications', icon: Bell, hasBadge: true },
];

export function CaregiverLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchUnread = () => {
      api
        .get('/caregiver/notifications')
        .then((res) => {
          if (active) setUnreadCount(res.data.data.unreadCount || 0);
        })
        .catch(() => {});
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    const socket = getSocket();
    if (socket) {
      socket.on('notification:new', fetchUnread);
      socket.on('dose:updated', fetchUnread);
    }
    return () => {
      active = false;
      clearInterval(interval);
      if (socket) {
        socket.off('notification:new', fetchUnread);
        socket.off('dose:updated', fetchUnread);
      }
    };
  }, []);

  const navClass = ({ isActive }) =>
    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`;

  const renderLinks = (onSelect) =>
    NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink key={item.to} to={item.to} onClick={onSelect} className={navClass}>
          <span className="flex items-center gap-3">
            <Icon className="h-4 w-4 shrink-0" />
            {item.label}
          </span>
          {item.hasBadge && unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500 text-white">
              {unreadCount}
            </span>
          )}
        </NavLink>
      );
    });

  return (
    <div className="min-h-screen bg-slate-50/70 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-20">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-100">
          <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 tracking-tight block leading-none">
              TABLET TIME
            </span>
            <span className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider">
              Caregiver Portal
            </span>
          </div>
        </div>

        <nav className="p-4 flex-1 space-y-1 overflow-y-auto">{renderLinks()}</nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="h-9 w-9 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center text-sm shrink-0">
              {user?.name?.[0]?.toUpperCase() || 'C'}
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

      {/* Mobile/Tablet Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Stethoscope className="h-4 w-4" />
          </div>
          <span className="font-bold text-slate-900 text-sm">TABLET TIME • Caregiver</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-xl border border-slate-200 text-slate-700"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-slate-900/35">
          <div className="w-72 bg-white h-full shadow-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <p className="font-bold text-slate-900 text-sm">{user?.name}</p>
                <p className="text-xs text-slate-500">{user?.fullPhone || user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-xl text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {renderLinks(() => setMobileOpen(false))}
            </nav>
            <button
              type="button"
              onClick={logout}
              className="w-full h-10 rounded-xl border border-slate-200 text-sm font-semibold text-rose-600 flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 lg:pl-64">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
