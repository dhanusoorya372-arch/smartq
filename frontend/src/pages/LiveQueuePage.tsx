import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Radio,
  Search,
  Users,
  Clock,
  Stethoscope,
  RefreshCw,
  MapPin,
  ArrowRight,
  Hash,
  CheckCircle2,
  BellRing,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { getSocket } from '../lib/socket';
import { formatDate, formatRelativeTime, formatTime12h, getTodayISO } from '../lib/format';
import {
  isAlertSoundEnabled,
  playTokenAlertChime,
  setAlertSoundEnabled,
  shouldFireTokenAlert,
  showBrowserNotification,
} from '../lib/alertSound';
import { subscribeToPushNotifications } from '../lib/pushNotifications';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import type { QueueSnapshot, TrackedTokenData } from '../types';

export const LiveQueuePage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const initialAptId = params.get('appointmentId') || '';
  const initialDoctorId = params.get('doctor') || '';

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isAlertSoundEnabled());

  const [lookupMode, setLookupMode] = useState<'id' | 'token'>('id');
  const [appointmentIdInput, setAppointmentIdInput] = useState(initialAptId);
  const [tokenDoctorId, setTokenDoctorId] = useState(initialDoctorId);
  const [tokenNumberInput, setTokenNumberInput] = useState('');

  const [tracked, setTracked] = useState<TrackedTokenData | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');

  const [liveQueues, setLiveQueues] = useState<QueueSnapshot[]>([]);
  const [queuesLoading, setQueuesLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);

  const loadAllQueues = useCallback(async () => {
    try {
      const res = await api.get('/queues/live');
      setLiveQueues(res.data.data || []);
    } catch {
      // keep previous state
    } finally {
      setQueuesLoading(false);
    }
  }, []);

  const trackById = useCallback(async (id: string) => {
    if (!id.trim()) return;
    setTrackingLoading(true);
    setTrackingError('');
    try {
      const res = await api.get(`/queues/track/${encodeURIComponent(id.trim())}`);
      setTracked(res.data.data);
    } catch (err) {
      setTracked(null);
      setTrackingError(getApiErrorMessage(err));
    } finally {
      setTrackingLoading(false);
    }
  }, []);

  const trackByToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenDoctorId || !tokenNumberInput.trim()) return;
    setTrackingLoading(true);
    setTrackingError('');
    try {
      const res = await api.get('/queues/track', {
        params: {
          doctorId: tokenDoctorId,
          tokenNumber: tokenNumberInput.trim(),
          date: getTodayISO(),
        },
      });
      const data: TrackedTokenData = res.data.data;
      setTracked(data);
      setAppointmentIdInput(data.appointmentId);
      setParams({ appointmentId: data.appointmentId });
    } catch (err) {
      setTracked(null);
      setTrackingError(getApiErrorMessage(err));
    } finally {
      setTrackingLoading(false);
    }
  };

  useEffect(() => {
    loadAllQueues();
  }, [loadAllQueues]);

  useEffect(() => {
    if (initialAptId) {
      trackById(initialAptId);
    }
  }, [initialAptId, trackById]);

  // Real-time Socket.IO connection
  useEffect(() => {
    const socket = getSocket();
    setSocketConnected(socket.connected);

    const onConnect = () => {
      setSocketConnected(true);
      socket.emit('join:adminQueues');
      if (tracked) {
        socket.emit('join:appointment', { appointmentId: tracked.appointmentId });
        socket.emit('join:doctorQueue', { doctorId: tracked.doctor.doctorId, date: tracked.appointmentDate });
      }
    };
    const onDisconnect = () => setSocketConnected(false);

    const onQueueUpdated = (snapshot: QueueSnapshot) => {
      setLiveQueues((prev) => {
        const idx = prev.findIndex((q) => q.doctor.doctorId === snapshot.doctor.doctorId);
        if (idx === -1) return [...prev, snapshot];
        const copy = [...prev];
        copy[idx] = snapshot;
        return copy;
      });
    };

    const onAppointmentUpdated = (payload: Partial<TrackedTokenData> & { appointmentId: string }) => {
      setTracked((prev) => {
        if (!prev || prev.appointmentId !== payload.appointmentId) return prev;
        return {
          ...prev,
          queueStatus: payload.queueStatus || prev.queueStatus,
          currentToken: payload.currentToken ?? prev.currentToken,
          currentTokenLabel: payload.currentTokenLabel || prev.currentTokenLabel,
          nextToken: payload.nextToken ?? prev.nextToken,
          nextTokenLabel: payload.nextTokenLabel || prev.nextTokenLabel,
          waitingPatients: payload.waitingPatients ?? prev.waitingPatients,
          activeStatus: payload.activeStatus || prev.activeStatus,
          patientsAhead: payload.patientsAhead ?? prev.patientsAhead,
          estimatedWaitMinutes: payload.estimatedWaitMinutes ?? prev.estimatedWaitMinutes,
          lastUpdatedAt: payload.lastUpdatedAt || new Date().toISOString(),
        };
      });
    };

    const onTokenAlert = (alert: {
      appointmentId: string;
      stage: 'one_away' | 'your_turn';
      title: string;
      message: string;
    }) => {
      if (tracked && alert.appointmentId !== tracked.appointmentId) return;
      if (!shouldFireTokenAlert(alert.appointmentId, alert.stage)) return;
      playTokenAlertChime(alert.stage);
      showBrowserNotification(alert.title, alert.message);
      if (alert.stage === 'your_turn') {
        toast.success(alert.title, alert.message, 8000);
      } else {
        toast.warning(alert.title, alert.message, 8000);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('queue:updated', onQueueUpdated);
    socket.on('appointment:updated', onAppointmentUpdated);
    socket.on('token:alert', onTokenAlert);
    socket.emit('join:adminQueues');

    if (tracked) {
      socket.emit('join:appointment', { appointmentId: tracked.appointmentId });
      socket.emit('join:doctorQueue', { doctorId: tracked.doctor.doctorId, date: tracked.appointmentDate });
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('queue:updated', onQueueUpdated);
      socket.off('appointment:updated', onAppointmentUpdated);
      socket.off('token:alert', onTokenAlert);
    };
  }, [tracked?.appointmentId, tracked?.doctor?.doctorId, tracked?.appointmentDate, toast]);

  const toggleSoundAlerts = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setAlertSoundEnabled(next);
    if (next) {
      playTokenAlertChime('one_away');
      const result = await subscribeToPushNotifications(tracked?.appointmentId);
      if (result.ok) {
        toast.success('Token Alerts Enabled', result.message);
      } else {
        toast.warning('Sound Alerts Enabled', result.message);
      }
    }
  };

  const handleIdSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointmentIdInput.trim()) return;
    setParams({ appointmentId: appointmentIdInput.trim().toUpperCase() });
    trackById(appointmentIdInput.trim());
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-care-50 px-3 py-1 text-xs font-bold text-care-700">
            <span className={`h-2 w-2 rounded-full ${socketConnected ? 'bg-care-500 animate-pulse' : 'bg-amber-400'}`} />
            {socketConnected ? 'Live Real-Time Updates Active' : 'Connecting to Live Stream...'}
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Live Queue Tracking</h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor real-time token progression without refreshing the page.
          </p>
        </div>
        <button onClick={() => { loadAllQueues(); if (tracked) trackById(tracked.appointmentId); }} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Sync Now
        </button>
      </div>

      {/* Token Lookup Panel */}
      <div className="card mt-6 p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Track Your Token</h2>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              onClick={() => setLookupMode('id')}
              className={`rounded-lg px-3 py-1.5 transition ${lookupMode === 'id' ? 'bg-white text-medical-700 shadow-sm' : 'text-slate-500'}`}
            >
              By Appointment ID
            </button>
            <button
              onClick={() => setLookupMode('token')}
              className={`rounded-lg px-3 py-1.5 transition ${lookupMode === 'token' ? 'bg-white text-medical-700 shadow-sm' : 'text-slate-500'}`}
            >
              By Doctor & Token #
            </button>
          </div>
        </div>

        {lookupMode === 'id' ? (
          <form onSubmit={handleIdSearch} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={appointmentIdInput}
                onChange={(e) => setAppointmentIdInput(e.target.value)}
                placeholder="Enter Appointment ID (e.g. APT-XXXX)"
                className="input-field pl-10 uppercase"
              />
            </div>
            <button type="submit" disabled={trackingLoading} className="btn-primary px-7">
              <Radio className="h-4 w-4" /> {trackingLoading ? 'Tracking...' : 'Track Token'}
            </button>
          </form>
        ) : (
          <form onSubmit={trackByToken} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <select
              value={tokenDoctorId}
              onChange={(e) => setTokenDoctorId(e.target.value)}
              className="input-field sm:col-span-6"
              required
            >
              <option value="">Select Doctor</option>
              {liveQueues.map((q) => (
                <option key={q.doctor.doctorId} value={q.doctor.doctorId}>
                  {q.doctor.name} ({q.doctor.departmentName})
                </option>
              ))}
            </select>
            <div className="relative sm:col-span-3">
              <Hash className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={tokenNumberInput}
                onChange={(e) => setTokenNumberInput(e.target.value)}
                placeholder="Token # (e.g. 1)"
                className="input-field pl-10"
                required
              />
            </div>
            <button type="submit" disabled={trackingLoading} className="btn-primary sm:col-span-3">
              Track Token
            </button>
          </form>
        )}

        {trackingError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {trackingError}
          </div>
        )}
      </div>

      {/* TRACKED TOKEN HERO DASHBOARD */}
      {tracked && (
        <div className="mt-8 overflow-hidden rounded-3xl border border-medical-200 bg-white shadow-soft animate-slide-up">
          <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-medical-700 to-medical-600 px-6 py-5 text-white sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <img src={tracked.doctor.avatar} alt={tracked.doctor.name} className="h-14 w-14 rounded-2xl border-2 border-white/30 bg-white object-cover" />
              <div>
                <h3 className="text-xl font-extrabold">{tracked.doctor.name}</h3>
                <p className="text-xs text-medical-100">
                  {tracked.doctor.specialization} • {tracked.doctor.departmentName} • {tracked.doctor.roomNumber}
                </p>
                <p className="mt-0.5 text-xs text-medical-200">
                  {formatDate(tracked.appointmentDate)} • Slot: {formatTime12h(tracked.timeSlot)} • ID: {tracked.appointmentId}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1.5">
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSoundAlerts}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
                  title={soundEnabled ? 'Mute token alerts' : 'Enable token alerts'}
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-care-300" /> : <VolumeX className="h-3.5 w-3.5 text-white/70" />}
                  {soundEnabled ? 'Alerts On' : 'Muted'}
                </button>
                <StatusBadge status={tracked.queueStatus} size="md" />
              </div>
              <span className="text-[11px] text-medical-100">
                Updated {formatRelativeTime(tracked.lastUpdatedAt)}
              </span>
            </div>
          </div>

          {tracked.queueStatus === 'Waiting' && tracked.patientsAhead === 1 && tracked.currentToken > 0 && (
            <div className="flex items-center justify-center gap-2 bg-amber-500 px-6 py-3 text-center text-sm font-bold text-white animate-pulse">
              <BellRing className="h-4 w-4 shrink-0" />
              Heads Up! Only 1 Token Ahead — Please be ready near {tracked.doctor.roomNumber}. Your token will be called next!
            </div>
          )}

          {tracked.queueStatus === 'Your Turn' && (
            <div className="bg-care-500 px-6 py-3 text-center text-sm font-bold text-white animate-pulse">
              🎉 It's Your Turn! Please proceed immediately to {tracked.doctor.roomNumber}.
            </div>
          )}

          {tracked.queueStatus === 'In Consultation' && (
            <div className="bg-indigo-600 px-6 py-3 text-center text-sm font-bold text-white">
              🩺 Your consultation is currently in progress with {tracked.doctor.name}.
            </div>
          )}

          {tracked.queueStatus === 'Skipped' && (
            <div className="bg-amber-100 px-6 py-3 text-center text-sm font-semibold text-amber-900">
              Your token was skipped. Reason: {tracked.skipReason || 'Not present'}. Please contact reception.
            </div>
          )}

          <div className="p-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Currently Consulting</p>
                <p className="mt-1.5 text-3xl font-extrabold text-slate-900">{tracked.currentTokenLabel}</p>
                <p className="mt-1 text-[11px] text-slate-500">{tracked.activeStatus}</p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Next Patient</p>
                <p className="mt-1.5 text-3xl font-extrabold text-slate-700">{tracked.nextTokenLabel}</p>
                <p className="mt-1 text-[11px] text-slate-500">Upcoming turn</p>
              </div>

              <div className="rounded-2xl border-2 border-medical-400 bg-medical-50 p-4 text-center shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-medical-700">Your Token</p>
                <p className="mt-1.5 text-4xl font-extrabold text-medical-700">{tracked.tokenLabel}</p>
                <p className="mt-1 text-[11px] font-semibold text-medical-600">{tracked.queueStatus}</p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Patients Ahead</p>
                <p className="mt-1.5 text-3xl font-extrabold text-slate-900">{tracked.patientsAhead}</p>
                <p className="mt-1 text-[11px] text-slate-500">{tracked.waitingPatients} total waiting</p>
              </div>

              <div className="col-span-2 rounded-2xl border border-care-200 bg-care-50 p-4 text-center lg:col-span-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-care-700">Est. Wait Time</p>
                <p className="mt-1.5 text-3xl font-extrabold text-care-700">
                  {tracked.estimatedWaitMinutes} <span className="text-base font-bold">min</span>
                </p>
                <p className="mt-1 text-[11px] text-care-600">~{tracked.doctor.consultationDuration}m / patient</p>
              </div>
            </div>

            {tracked.queueStatus === 'Completed' && (
              <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-5 w-5" /> Your consultation has been completed. Wishing you good health!
              </div>
            )}
          </div>
        </div>
      )}

      {/* ALL DOCTORS LIVE QUEUE BOARD */}
      <div className="mt-10">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Today's Live Hospital Queues</h2>
            <p className="text-sm text-slate-500">{formatDate(getTodayISO())} • Separate real-time queue per doctor</p>
          </div>
          <Link to="/book" className="btn-primary hidden sm:inline-flex">
            Book Appointment <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {queuesLoading ? (
          <LoadingSpinner label="Loading live doctor queues..." />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {liveQueues.map((q) => (
              <div key={q.doctor.doctorId} className="card flex flex-col justify-between p-5 hover:border-medical-200 hover:shadow-soft">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img src={q.doctor.avatar} alt={q.doctor.name} className="h-12 w-12 rounded-xl object-cover" />
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{q.doctor.name}</h3>
                        <p className="text-xs font-semibold text-medical-600">{q.doctor.departmentName}</p>
                      </div>
                    </div>
                    <StatusBadge status={q.queueStatus} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Current</p>
                      <p className="mt-0.5 text-xl font-extrabold text-medical-700">{q.currentTokenLabel}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Next</p>
                      <p className="mt-0.5 text-xl font-extrabold text-slate-700">{q.nextTokenLabel}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Waiting</p>
                      <p className="mt-0.5 text-xl font-extrabold text-care-700">{q.waitingPatients}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {q.doctor.roomNumber}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> Est. wait: {q.estimatedWaitForNewPatient}m
                    </span>
                  </div>

                  {q.waitingTokens.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {q.waitingTokens.slice(0, 6).map((wt) => (
                        <span
                          key={wt.tokenNumber}
                          className="rounded-md bg-medical-50 px-2 py-0.5 text-[11px] font-bold text-medical-700"
                        >
                          {wt.tokenLabel}
                        </span>
                      ))}
                      {q.waitingTokens.length > 6 && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          +{q.waitingTokens.length - 6} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Stethoscope className="h-3.5 w-3.5 text-care-600" /> {q.completedPatients} completed today
                  </span>
                  <Link
                    to={`/book?doctor=${q.doctor.doctorId}`}
                    className="text-xs font-bold text-medical-600 hover:underline"
                  >
                    Book Token →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
