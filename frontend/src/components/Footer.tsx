import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, Phone, Mail, MapPin, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-medical-600 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <span className="text-xl font-extrabold text-white">
                Smart<span className="text-medical-400">Q</span>
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Smart Hospital Queue Management System designed to minimize patient wait times with online booking, digital tokens, and real-time queue tracking.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Quick Links</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-white transition">Home</Link></li>
              <li><Link to="/doctors" className="hover:text-white transition">Find a Doctor</Link></li>
              <li><Link to="/book" className="hover:text-white transition">Book Appointment</Link></li>
              <li><Link to="/live-queue" className="hover:text-white transition">Track My Token</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Portals</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/login" className="hover:text-white transition">Patient Login</Link></li>
              <li><Link to="/register" className="hover:text-white transition">New Patient Registration</Link></li>
              <li><Link to="/login" className="hover:text-white transition">Doctor Portal</Link></li>
              <li><Link to="/login" className="hover:text-white transition">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Contact Hospital</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-care-400" /> 9042433799
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-medical-400" /> smartqmanag@gmail.com
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-care-400" /> Erode, Thindal
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} SmartQ Hospital Queue Management System. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="h-4 w-4 text-care-400" /> Secured with JWT & Role-Based Access Control
          </p>
        </div>
      </div>
    </footer>
  );
};
