import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Radio,
  QrCode,
  XCircle,
  Clock,
  Calendar,
  MapPin,
  History,
  CheckCircle2,
  Users,
  BellRing,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { getSocket } from '../lib/socket';
import { subscribeToPushNotifications } from '../lib/pushNotifications';
import { formatCurrency, formatDate, formatTime12h, getDepartmentName } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { ConfirmModal } from '../components/ConfirmModal';
import type { Appointment, Doctor } from '../types';

export const PatientDashboard: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<'upcoming' | 'history' | 'all'>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);

  const handleEnableMobileAlerts = async () => {
    setEnablingPush(true);
    try {
      const result = await subscribeToPushNotifications();
      if (result.ok) {
        toast.success('Mobile Alerts Ready', result.message);
      } else {
        toast.warning('Could Not Enable Push', result.message);
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/appointments/my', { params: { scope: tab } });
      setAppointments(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load appointments', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  // Subscribe to live updates for active appointments
  useEffect(() => {
    const socket = getSocket();
    const activeApts = appointments.filter((a) => ['Waiting', 'Your Turn', 'In Consultation'].includes(a.queueStatus));
    activeApts.forEach((a) => socket.emit('join:appointment', { appointmentId: a.appointmentId }));

    const handler = (payload: {
      appointmentId: string;
      queueStatus: Appointment['queueStatus'];
      currentToken: number;
      currentTokenLabel: string;
      patientsAhead: number;
      estimatedWaitMinutes: number;
    }) => {
      setAppointments((prev) =>
        prev.map((a) =>
          a.appointmentId === payload.appointmentId
            ? {
                ...a,
                queueStatus: payload.queueStatus,
                currentToken: payload.currentToken,
                currentTokenLabel: payload.currentTokenLabel,
                patientsAhead: payload.patientsAhead,
                estimatedWaitMinutes: payload.estimatedWaitMinutes,
              }
            : a
        )
      );
    };

    socket.on('appointment:updated', handler);
    return () => {
      socket.off('appointment:updated', handler);
    };
  }, [appointments.map((a) => a.appointmentId).join(',')]);

  const handleConfirmCancel = async (reason?: string) => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.patch(`/appointments/${cancelTarget.appointmentId}/cancel`, { reason });
      toast.success('Appointment Cancelled', `Token ${cancelTarget.tokenLabel} cancelled and slot released.`);
      setCancelTarget(null);
      loadAppointments();
    } catch (err) {
      toast.error('Cannot Cancel Appointment', getApiErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const activeCount = appointments.filter((a) => ['Waiting', 'Your Turn', 'In Consultation'].includes(a.queueStatus)).length;
  const completedCount = appointments.filter((a) => a.queueStatus === 'Completed').length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-care-600">Patient Portal</span>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Welcome, {user?.fullName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your appointments, view QR tokens, and track your live hospital queue.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleEnableMobileAlerts}
            disabled={enablingPush}
            className="btn-secondary"
          >
            <BellRing className="h-4 w-4 text-amber-500" />
            {enablingPush ? 'Enabling...' : 'Enable Mobile Alerts'}
          </button>
          <Link to="/live-queue" className="btn-secondary">
            <Radio className="h-4 w-4 text-care-600" /> Track Queue
          </Link>
          <Link to="/book" className="btn-primary">
            <CalendarPlus className="h-4 w-4" /> Book Appointment
          </Link>
        </div>
      </div>

      {/* Quick KPI cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-medical-50 text-medical-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Patient ID</p>
            <p className="text-lg font-extrabold text-slate-900">{user?.userId}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-care-50 text-care-600">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Shown Active Bookings</p>
            <p className="text-2xl font-extrabold text-slate-900">{activeCount}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Shown Completed Visits</p>
            <p className="text-2xl font-extrabold text-slate-900">{completedCount}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-slate-200">
        {[
          { id: 'upcoming', label: 'Upcoming & Active', icon: Radio },
          { id: 'history', label: 'Appointment History', icon: History },
          { id: 'all', label: 'All Bookings', icon: Calendar },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as 'upcoming' | 'history' | 'all')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
              tab === t.id
                ? 'border-medical-600 text-medical-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your appointments..." />
      ) : appointments.length === 0 ? (
        <div className="card mt-6 p-12 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-lg font-bold text-slate-800">No appointments found</h3>
          <p className="mt-1 text-sm text-slate-500">
            {tab === 'upcoming'
              ? 'Book your next hospital visit online and receive an instant digital token.'
              : 'You have no appointments in this category yet.'}
          </p>
          {tab === 'upcoming' && (
            <Link to="/book" className="btn-primary mt-5">
              <CalendarPlus className="h-4 w-4" /> Book Appointment
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5">
          {appointments.map((apt) => {
            const doc = (typeof apt.doctorId === 'object' ? apt.doctorId : null) as Doctor | null;
            const isActive = ['Waiting', 'Your Turn', 'In Consultation'].includes(apt.queueStatus);
            const isOneAway = apt.queueStatus === 'Waiting' && apt.patientsAhead === 1 && (apt.currentToken ?? 0) > 0;
            const canCancel = apt.queueStatus === 'Waiting';
            return (
              <div
                key={apt.appointmentId}
                className={`card overflow-hidden p-5 sm:p-6 ${
                  apt.queueStatus === 'Your Turn'
                    ? 'ring-2 ring-care-400 border-care-300'
                    : isOneAway
                      ? 'ring-2 ring-amber-400 border-amber-300'
                      : ''
                }`}
              >
                {apt.queueStatus === 'Your Turn' && (
                  <div className="mb-4 flex items-center gap-2 rounded-xl bg-care-50 px-3.5 py-2 text-xs font-bold text-care-700">
                    <BellRing className="h-4 w-4 animate-pulse" />
                    It&apos;s Your Turn! Please proceed to {doc?.roomNumber || 'the consultation room'}.
                  </div>
                )}
                {isOneAway && (
                  <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800">
                    <BellRing className="h-4 w-4 animate-pulse" />
                    Almost Your Turn! Only 1 token ahead (serving {apt.currentTokenLabel}). Please be ready near {doc?.roomNumber || 'the consultation room'}.
                  </div>
                )}
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  {/* Left: Token + Info */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-20 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border border-medical-200 bg-medical-50">
                      <span className="text-[10px] font-bold uppercase text-medical-600">Token</span>
                      <span className="text-2xl font-extrabold text-medical-700">{apt.tokenLabel}</span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-slate-900">{doc?.name || 'Doctor'}</h3>
                        <StatusBadge status={apt.queueStatus} />
                      </div>
                      <p className="text-xs font-semibold text-medical-600">
                        {getDepartmentName(apt.departmentId)} • {doc?.specialization}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" /> {formatDate(apt.appointmentDate)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" /> {formatTime12h(apt.timeSlot)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" /> {doc?.roomNumber || 'Reception'}
                        </span>
                        <span className="font-semibold text-slate-800">{formatCurrency(apt.consultationFee)}</span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-slate-400">Appointment ID: {apt.appointmentId}</p>
                    </div>
                  </div>

                  {/* Middle: Live Queue Mini-Stats */}
                  {isActive && (
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center lg:min-w-[260px]">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Current</p>
                        <p className="text-base font-extrabold text-slate-800">{apt.currentTokenLabel || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Ahead</p>
                        <p className="text-base font-extrabold text-medical-700">{apt.patientsAhead ?? 0}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Est. Wait</p>
                        <p className="text-base font-extrabold text-care-700">{apt.estimatedWaitMinutes ?? 0}m</p>
                      </div>
                    </div>
                  )}

                  {/* Right: Actions */}
                  <div className="flex flex-wrap gap-2">
                    {isActive && (
                      <Link to={`/live-queue?appointmentId=${apt.appointmentId}`} className="btn-accent !px-3.5 !py-2 !text-xs">
                        <Radio className="h-3.5 w-3.5" /> Track Live
                      </Link>
                    )}
                    <button onClick={() => setSelectedReceipt(apt)} className="btn-secondary !px-3.5 !py-2 !text-xs">
                      <QrCode className="h-3.5 w-3.5" /> Receipt / QR
                    </button>
                    {canCancel && (
                      <button
                        onClick={() => setCancelTarget(apt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </div>
                </div>
                {apt.skipReason && apt.queueStatus === 'Skipped' && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <strong>Skipped Reason:</strong> {apt.skipReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TokenReceiptModal
        appointment={selectedReceipt}
        patientName={user?.fullName}
        patientEmail={user?.email}
        onClose={() => setSelectedReceipt(null)}
      />

      <ConfirmModal
        open={!!cancelTarget}
        title={`Cancel Appointment ${cancelTarget?.tokenLabel || ''}?`}
        description="Cancelling will immediately release your time slot and update the doctor's queue for other waiting patients."
        confirmLabel="Yes, Cancel Appointment"
        danger
        requireReason={false}
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
};
