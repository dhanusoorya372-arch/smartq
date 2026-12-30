import React, { useEffect, useState, useCallback } from 'react';
import {
  PhoneCall,
  Play,
  CheckCircle2,
  SkipForward,
  RotateCcw,
  Users,
  Clock,
  Settings,
  Calendar,
  User,
  Phone,
  Mail,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { getSocket } from '../lib/socket';
import { formatDate, formatTime12h, getTodayISO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ConfirmModal } from '../components/ConfirmModal';
import type { QueueAppointmentItem, QueueSnapshot } from '../types';

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const DoctorDashboard: React.FC = () => {
  const { doctor } = useAuth();
  const toast = useToast();

  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [tab, setTab] = useState<'queue' | 'completed' | 'availability'>('queue');
  const [skipTarget, setSkipTarget] = useState<QueueAppointmentItem | null>(null);

  const [availForm, setAvailForm] = useState({
    days: ALL_DAYS.slice(0, 6),
    startTime: '09:00',
    endTime: '17:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    consultationDuration: 10,
    isAvailableToday: true,
    status: 'active' as 'active' | 'on-leave',
  });

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/doctors/me/dashboard', { params: { date: selectedDate } });
      const data: QueueSnapshot = res.data.data;
      setSnapshot(data);
    } catch (err) {
      toast.error('Failed to load dashboard', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedDate, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (doctor) {
      setAvailForm({
        days: doctor.availability?.days || ALL_DAYS.slice(0, 6),
        startTime: doctor.availability?.startTime || '09:00',
        endTime: doctor.availability?.endTime || '17:00',
        breakStart: doctor.availability?.breakStart || '13:00',
        breakEnd: doctor.availability?.breakEnd || '14:00',
        consultationDuration: doctor.consultationDuration || 10,
        isAvailableToday: doctor.availability?.isAvailableToday !== false,
        status: doctor.status === 'on-leave' ? 'on-leave' : 'active',
      });
    }
  }, [doctor]);

  useEffect(() => {
    if (!doctor?.doctorId) return;
    const socket = getSocket();
    socket.emit('join:doctorQueue', { doctorId: doctor.doctorId, date: selectedDate });
    const handler = (updated: QueueSnapshot) => {
      if (updated.doctor.doctorId === doctor.doctorId && updated.queueDate === selectedDate) {
        loadDashboard();
      }
    };
    socket.on('queue:updated', handler);
    return () => {
      socket.emit('leave:doctorQueue', { doctorId: doctor.doctorId, date: selectedDate });
      socket.off('queue:updated', handler);
    };
  }, [doctor?.doctorId, selectedDate, loadDashboard]);

  const runQueueAction = async (endpoint: string, payload: Record<string, unknown>, successTitle: string) => {
    setActionLoading(true);
    try {
      const res = await api.post(endpoint, { ...payload, date: selectedDate });
      if (res.data.data?.queue) {
        setSnapshot(res.data.data.queue);
      } else {
        await loadDashboard();
      }
      toast.success(successTitle, res.data.message);
    } catch (err) {
      toast.error('Action Failed', getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.patch('/doctors/me/availability', {
        ...availForm,
        consultationDuration: Number(availForm.consultationDuration),
      });
      toast.success('Availability Updated', 'Your consulting schedule has been saved.');
      await loadDashboard();
    } catch (err) {
      toast.error('Update Failed', getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleDay = (day: string) => {
    setAvailForm((prev) => ({
      ...prev,
      days: prev.days.includes(day) ? prev.days.filter((d) => d !== day) : [...prev.days, day],
    }));
  };

  const quickToggleToday = async () => {
    const nextVal = !snapshot?.doctor.isAvailableToday;
    setActionLoading(true);
    try {
      await api.patch('/doctors/me/availability', { isAvailableToday: nextVal });
      setAvailForm((prev) => ({ ...prev, isAvailableToday: nextVal }));
      toast.success('Status Updated', nextVal ? 'You are now accepting patients today.' : 'Marked unavailable for today.');
      await loadDashboard();
    } catch (err) {
      toast.error('Update Failed', getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading doctor queue dashboard..." />;

  const appointments = snapshot?.appointments || [];
  const activePatient = appointments.find((a) => a.queueStatus === 'In Consultation' || a.queueStatus === 'Your Turn') || null;
  const waitingList = appointments.filter((a) => a.queueStatus === 'Waiting');
  const skippedList = appointments.filter((a) => a.queueStatus === 'Skipped');
  const completedList = appointments.filter((a) => a.queueStatus === 'Completed');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          {snapshot?.doctor.avatar && (
            <img src={snapshot.doctor.avatar} alt={snapshot.doctor.name} className="h-16 w-16 rounded-2xl border border-slate-200 object-cover shadow-sm" />
          )}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Doctor Queue Console</span>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{snapshot?.doctor.name || doctor?.name}</h1>
            <p className="text-sm text-slate-600">
              {snapshot?.doctor.specialization} • {snapshot?.doctor.departmentName} • {snapshot?.doctor.roomNumber}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="input-field !w-auto font-semibold"
          />
          <button
            onClick={quickToggleToday}
            disabled={actionLoading}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              snapshot?.doctor.isAvailableToday
                ? 'border-care-300 bg-care-50 text-care-700 hover:bg-care-100'
                : 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
            }`}
          >
            {snapshot?.doctor.isAvailableToday ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
            {snapshot?.doctor.isAvailableToday ? 'Available Today' : 'Unavailable'}
          </button>
          <button onClick={loadDashboard} className="btn-secondary !px-3.5">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-xs font-bold uppercase text-slate-500">Current Token</p>
          <p className="mt-1 text-3xl font-extrabold text-medical-700">{snapshot?.currentTokenLabel || '—'}</p>
          <p className="mt-1 text-xs text-slate-500">{snapshot?.activeStatus}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-bold uppercase text-slate-500">Waiting Patients</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{snapshot?.waitingPatients || 0}</p>
          <p className="mt-1 text-xs text-slate-500">Next: {snapshot?.nextTokenLabel || '—'}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-bold uppercase text-slate-500">Completed Today</p>
          <p className="mt-1 text-3xl font-extrabold text-care-600">{snapshot?.completedPatients || 0}</p>
          <p className="mt-1 text-xs text-slate-500">of {snapshot?.totalAppointments || 0} scheduled</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-bold uppercase text-slate-500">Skipped / Cancelled</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-600">
            {(snapshot?.skippedPatients || 0)} <span className="text-lg text-slate-400">/</span>{' '}
            <span className="text-red-500">{snapshot?.cancelledPatients || 0}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatDate(selectedDate)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'queue', label: `Active Queue (${waitingList.length + (activePatient ? 1 : 0)})`, icon: Users },
          { id: 'completed', label: `Completed (${completedList.length})`, icon: CheckCircle2 },
          { id: 'availability', label: 'Manage Availability', icon: Settings },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as 'queue' | 'completed' | 'availability')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
              tab === t.id ? 'border-medical-600 text-medical-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* ACTIVE QUEUE TAB */}
      {tab === 'queue' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Current Active Patient Control Card */}
          <div className="lg:col-span-5">
            <div className="card overflow-hidden border-medical-200 shadow-soft">
              <div className="bg-gradient-to-r from-medical-700 to-medical-600 px-6 py-4 text-white">
                <span className="text-[11px] font-bold uppercase tracking-wider text-medical-100">Current Consultation Panel</span>
                <h2 className="mt-0.5 text-lg font-extrabold">
                  {activePatient ? `Token ${activePatient.tokenLabel}` : 'No Active Patient'}
                </h2>
              </div>

              <div className="p-6">
                {activePatient ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xl font-extrabold text-slate-900">{activePatient.patient?.fullName}</h3>
                        <p className="text-xs text-slate-500">ID: {activePatient.appointmentId} • Slot: {formatTime12h(activePatient.timeSlot)}</p>
                      </div>
                      <StatusBadge status={activePatient.queueStatus} size="md" />
                    </div>

                    <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                      <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-medical-600" /> {activePatient.patient?.phone || '—'}</p>
                      <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-medical-600" /> {activePatient.patient?.email || '—'}</p>
                      {activePatient.reason && (
                        <p className="pt-1 text-slate-600"><strong>Reason:</strong> {activePatient.reason}</p>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-2.5">
                      {activePatient.queueStatus === 'Your Turn' && (
                        <button
                          onClick={() =>
                            runQueueAction('/queues/start', { appointmentId: activePatient.appointmentId }, 'Consultation Started')
                          }
                          disabled={actionLoading}
                          className="btn-primary w-full py-3"
                        >
                          <Play className="h-4 w-4" /> Start Consultation
                        </button>
                      )}

                      <button
                        onClick={() =>
                          runQueueAction('/queues/complete', { appointmentId: activePatient.appointmentId }, 'Consultation Completed')
                        }
                        disabled={actionLoading}
                        className="btn-accent w-full py-3"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Complete Consultation & Call Next
                      </button>

                      <button
                        onClick={() => setSkipTarget(activePatient)}
                        disabled={actionLoading}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
                      >
                        <SkipForward className="h-4 w-4" /> Skip Patient (With Reason)
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center">
                    <Users className="mx-auto h-12 w-12 text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-700">Ready for the next patient</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {waitingList.length > 0
                        ? `${waitingList.length} patient(s) waiting in queue. Next is ${waitingList[0].tokenLabel}.`
                        : 'No patients are currently waiting.'}
                    </p>
                    <button
                      onClick={() => runQueueAction('/queues/call-next', {}, 'Next Patient Called')}
                      disabled={actionLoading || waitingList.length === 0}
                      className="btn-primary mt-5 w-full py-3"
                    >
                      <PhoneCall className="h-4 w-4" /> Call Next Patient
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Waiting Sequence + Skipped */}
          <div className="space-y-6 lg:col-span-7">
            <div className="card p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Waiting Queue Sequence</h3>
                <span className="rounded-full bg-medical-50 px-3 py-1 text-xs font-bold text-medical-700">
                  {waitingList.length} Waiting
                </span>
              </div>

              {waitingList.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No waiting patients for {formatDate(selectedDate)}.
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {waitingList.map((apt, idx) => (
                    <div
                      key={apt.appointmentId}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white border border-medical-200 font-extrabold text-medical-700">
                          <span className="text-[9px] uppercase text-slate-400">#{idx + 1}</span>
                          <span className="text-sm leading-tight">{apt.tokenLabel}</span>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{apt.patient?.fullName || 'Patient'}</p>
                          <p className="text-xs text-slate-500">
                            <Clock className="mr-1 inline h-3 w-3" /> Slot {formatTime12h(apt.timeSlot)} • {apt.patient?.phone}
                          </p>
                          {apt.reason && <p className="mt-0.5 text-xs text-slate-600">{apt.reason}</p>}
                        </div>
                      </div>
                      <button
                        onClick={() => setSkipTarget(apt)}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                      >
                        <SkipForward className="h-3.5 w-3.5" /> Skip
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {skippedList.length > 0 && (
              <div className="card p-6">
                <h3 className="text-base font-bold text-amber-800">Skipped Patients ({skippedList.length})</h3>
                <div className="mt-3 space-y-2.5">
                  {skippedList.map((apt) => (
                    <div key={apt.appointmentId} className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {apt.tokenLabel} — {apt.patient?.fullName}
                        </p>
                        <p className="text-xs text-amber-800">Reason: {apt.skipReason}</p>
                      </div>
                      <button
                        onClick={() => runQueueAction('/queues/recall', { appointmentId: apt.appointmentId }, 'Patient Recalled')}
                        disabled={actionLoading}
                        className="btn-secondary !px-3 !py-1.5 !text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Recall to Queue
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* COMPLETED TAB */}
      {tab === 'completed' && (
        <div className="card mt-6 overflow-hidden">
          {completedList.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No completed consultations for this date yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Token</th>
                    <th className="px-5 py-3.5">Appointment ID</th>
                    <th className="px-5 py-3.5">Patient</th>
                    <th className="px-5 py-3.5">Slot</th>
                    <th className="px-5 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completedList.map((apt) => (
                    <tr key={apt.appointmentId} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-extrabold text-medical-700">{apt.tokenLabel}</td>
                      <td className="px-5 py-3.5 text-xs font-mono text-slate-600">{apt.appointmentId}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <User className="h-4 w-4 text-slate-400" /> {apt.patient?.fullName}
                        </div>
                        <div className="text-xs text-slate-500">{apt.patient?.phone}</div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{formatTime12h(apt.timeSlot)}</td>
                      <td className="px-5 py-3.5"><StatusBadge status={apt.queueStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* AVAILABILITY TAB */}
      {tab === 'availability' && (
        <form onSubmit={handleSaveAvailability} className="card mt-6 max-w-3xl p-6 space-y-5">
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Calendar className="h-5 w-5 text-medical-600" /> Configure Schedule & Availability
          </h3>

          <div>
            <label className="label-text">Working Days</label>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const active = availForm.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      active ? 'border-medical-600 bg-medical-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="label-text">Start Time</label>
              <input type="time" value={availForm.startTime} onChange={(e) => setAvailForm({ ...availForm, startTime: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">End Time</label>
              <input type="time" value={availForm.endTime} onChange={(e) => setAvailForm({ ...availForm, endTime: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Break Start</label>
              <input type="time" value={availForm.breakStart} onChange={(e) => setAvailForm({ ...availForm, breakStart: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Break End</label>
              <input type="time" value={availForm.breakEnd} onChange={(e) => setAvailForm({ ...availForm, breakEnd: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Avg. Consultation Duration (mins)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={availForm.consultationDuration}
                onChange={(e) => setAvailForm({ ...availForm, consultationDuration: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Account Status</label>
              <select
                value={availForm.status}
                onChange={(e) => setAvailForm({ ...availForm, status: e.target.value as 'active' | 'on-leave' })}
                className="input-field"
              >
                <option value="active">Active (Accepting Appointments)</option>
                <option value="on-leave">On Leave</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={availForm.isAvailableToday}
                onChange={(e) => setAvailForm({ ...availForm, isAvailableToday: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-medical-600 focus:ring-medical-500"
              />
              Available for consultations today
            </label>
            <button type="submit" disabled={actionLoading} className="btn-primary">
              {actionLoading ? 'Saving...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      )}

      <ConfirmModal
        open={!!skipTarget}
        title={`Skip Token ${skipTarget?.tokenLabel || ''}?`}
        description={`Skipping ${skipTarget?.patient?.fullName || 'this patient'} requires a reason. If they are the active patient, the next waiting patient will be called automatically.`}
        confirmLabel="Skip Patient"
        danger
        requireReason
        reasonPlaceholder="e.g., Patient did not respond after 3 calls"
        loading={actionLoading}
        onConfirm={(reason) => {
          if (!skipTarget) return;
          runQueueAction('/queues/skip', { appointmentId: skipTarget.appointmentId, reason }, 'Patient Skipped').then(() => {
            setSkipTarget(null);
          });
        }}
        onClose={() => setSkipTarget(null)}
      />
    </div>
  );
};
