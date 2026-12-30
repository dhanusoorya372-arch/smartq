import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Activity, Menu, X, LogOut, LayoutDashboard, CalendarPlus, Radio } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NotificationBell } from './NotificationBell';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'doctor'
        ? '/doctor/dashboard'
        : '/patient/dashboard';

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkCls = (path: string) =>
    `text-sm font-semibold transition-colors ${
      location.pathname === path ? 'text-medical-600' : 'text-slate-600 hover:text-medical-600'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-medical-600 to-medical-700 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Smart<span className="text-medical-600">Q</span>
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-care-600 sm:block">
              Hospital Queue
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 md:flex">
          <Link to="/" className={navLinkCls('/')}>Home</Link>
          <Link to="/doctors" className={navLinkCls('/doctors')}>Doctors</Link>
          <Link to="/live-queue" className={`inline-flex items-center gap-1.5 ${navLinkCls('/live-queue')}`}>
            <Radio className="h-3.5 w-3.5 text-care-600" />
            Live Queue
          </Link>
          {(!user || user.role === 'patient') && (
            <Link to="/book" className={navLinkCls('/book')}>Book Appointment</Link>
          )}
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <NotificationBell />
              <Link to={dashboardPath} className="btn-secondary !py-2">
                <LayoutDashboard className="h-4 w-4" />
                {user.role === 'admin' ? 'Admin Panel' : user.role === 'doctor' ? 'Doctor Panel' : 'Dashboard'}
              </Link>
              <button
                onClick={handleLogout}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary !py-2">Sign In</Link>
              <Link to="/register" className="btn-primary !py-2">
                <CalendarPlus className="h-4 w-4" /> Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 md:hidden animate-fade-in">
          <div className="flex flex-col gap-2">
            <Link to="/" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-medical-50">
              Home
            </Link>
            <Link to="/doctors" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-medical-50">
              Doctors
            </Link>
            <Link to="/live-queue" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-medical-50">
              Live Queue Tracker
            </Link>
            {(!user || user.role === 'patient') && (
              <Link to="/book" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-medical-50">
                Book Appointment
              </Link>
            )}
            <div className="my-2 border-t border-slate-100" />
            {user ? (
              <>
                <Link to={dashboardPath} onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                  <LayoutDashboard className="h-4 w-4" /> Open Dashboard ({user.fullName})
                </Link>
                <button onClick={handleLogout} className="btn-secondary w-full text-red-600">
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">Sign In</Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
