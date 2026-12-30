import React, { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Building2,
  Stethoscope,
  Calendar,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Radio,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { formatCurrency, formatDate, formatTime12h, getDepartmentName, getTodayISO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import type { Appointment, Department, Doctor, TimeSlotItem } from '../types';

export const BookAppointmentPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>('');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [appointmentDate, setAppointmentDate] = useState<string>(getTodayISO());
  const [slots, setSlots] = useState<TimeSlotItem[]>([]);
  const [slotInfo, setSlotInfo] = useState<{ isWorkingDay: boolean; reason?: string; dayName?: string }>({ isWorkingDay: true });
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [reason, setReason] = useState<string>('');

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedApt, setConfirmedApt] = useState<Appointment | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/departments'), api.get('/doctors')])
      .then(([deptRes, docRes]) => {
        const depts: Department[] = deptRes.data.data || [];
        const docs: Doctor[] = (docRes.data.data || []).filter((d: Doctor) => d.status === 'active');
        setDepartments(depts);
        setDoctors(docs);

        const preDocId = params.get('doctor');
        if (preDocId) {
          const found = docs.find((d) => d.doctorId === preDocId || d._id === preDocId);
          if (found) {
            setSelectedDoctor(found);
            const deptId = typeof found.departmentId === 'object' ? found.departmentId.departmentId : found.departmentId;
            setSelectedDept(deptId);
          }
        }
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoadingInit(false));
  }, [params]);

  const filteredDoctors = selectedDept
    ? doctors.filter((d) => {
        const dId = typeof d.departmentId === 'object' ? d.departmentId.departmentId : d.departmentId;
        return dId === selectedDept;
      })
    : doctors;

  const loadSlots = async (doc: Doctor, date: string) => {
    setLoadingSlots(true);
    setSelectedSlot('');
    setError('');
    try {
      const res = await api.get(`/doctors/${doc.doctorId}/slots`, { params: { date } });
      const data = res.data.data;
      setSlots(data.slots || []);
      setSlotInfo({ isWorkingDay: data.isWorkingDay, reason: data.reason, dayName: data.dayName });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (selectedDoctor && appointmentDate) {
      loadSlots(selectedDoctor, appointmentDate);
    }
  }, [selectedDoctor?.doctorId, appointmentDate]);

  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !selectedSlot) return;
    if (!user) {
      navigate('/login', { state: { from: `/book?doctor=${selectedDoctor.doctorId}` } });
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/appointments', {
        doctorId: selectedDoctor.doctorId,
        appointmentDate,
        timeSlot: selectedSlot,
        reason: reason.trim(),
      });
      const apt: Appointment = res.data.data.appointment;
      setConfirmedApt(apt);
      toast.success('Appointment Confirmed!', `Your digital token is ${apt.tokenLabel}`);
      // Refresh slots so newly booked slot turns unavailable immediately
      await loadSlots(selectedDoctor, appointmentDate);
    } catch (err) {
      setError(getApiErrorMessage(err));
      toast.error('Booking Failed', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) return <LoadingSpinner fullScreen label="Loading booking wizard..." />;

  if (confirmedApt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="card overflow-hidden p-0 shadow-soft animate-slide-up">
          <div className="bg-gradient-to-r from-care-600 to-care-700 p-8 text-center text-white">
            <CheckCircle2 className="mx-auto h-14 w-14 text-white" />
            <h1 className="mt-3 text-2xl font-extrabold">Appointment Confirmed!</h1>
            <p className="mt-1 text-sm text-care-100">Your slot is locked and digital token has been generated.</p>
          </div>
          <div className="p-8">
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-medical-200 bg-medical-50 p-6 sm:flex-row">
              <div className="text-center sm:text-left">
                <p className="text-xs font-bold uppercase tracking-wider text-medical-700">Your Digital Token</p>
                <p className="mt-1 text-5xl font-extrabold text-medical-700">{confirmedApt.tokenLabel}</p>
                <p className="mt-1 text-xs text-slate-600">ID: {confirmedApt.appointmentId}</p>
              </div>
              {confirmedApt.qrCodeDataUrl && (
                <img
                  src={confirmedApt.qrCodeDataUrl}
                  alt="Token QR"
                  className="h-28 w-28 rounded-xl border border-medical-200 bg-white p-1.5"
                />
              )}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Doctor</span>
                <p className="font-bold text-slate-900">{selectedDoctor?.name}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Department</span>
                <p className="font-bold text-slate-900">{getDepartmentName(confirmedApt.departmentId)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Date & Time</span>
                <p className="font-bold text-slate-900">
                  {formatDate(confirmedApt.appointmentDate)} • {formatTime12h(confirmedApt.timeSlot)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Consultation Fee</span>
                <p className="font-bold text-slate-900">{formatCurrency(confirmedApt.consultationFee)}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={`/live-queue?appointmentId=${confirmedApt.appointmentId}`} className="btn-accent flex-1">
                <Radio className="h-4 w-4" /> Track My Live Token
              </Link>
              <button onClick={() => setShowReceipt(true)} className="btn-secondary flex-1">
                View / Download Receipt
              </button>
            </div>
            <div className="mt-3 text-center">
              <Link to="/patient/dashboard" className="text-sm font-semibold text-medical-600 hover:underline">
                Go to My Appointments →
              </Link>
            </div>
          </div>
        </div>

        <TokenReceiptModal
          appointment={showReceipt ? confirmedApt : null}
          patientName={user?.fullName}
          patientEmail={user?.email}
          onClose={() => setShowReceipt(false)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Online Booking</span>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Book Hospital Appointment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select your department, doctor, date, and preferred time slot to receive a unique digital token.
        </p>
      </div>

      {user && user.role !== 'patient' && (
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          You are logged in as a <strong>{user.role}</strong>. Please sign in with a patient account to book appointments.
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Step 1: Department */}
          <div className="card p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-medical-600 text-xs font-bold text-white">1</span>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Building2 className="h-5 w-5 text-medical-600" /> Select Department
              </h2>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                onClick={() => {
                  setSelectedDept('');
                  setSelectedDoctor(null);
                  setSelectedSlot('');
                }}
                className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                  selectedDept === ''
                    ? 'border-medical-600 bg-medical-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-medical-300 hover:bg-medical-50'
                }`}
              >
                All Departments
              </button>
              {departments.map((d) => (
                <button
                  key={d.departmentId}
                  onClick={() => {
                    setSelectedDept(d.departmentId);
                    setSelectedDoctor(null);
                    setSelectedSlot('');
                  }}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    selectedDept === d.departmentId
                      ? 'border-medical-600 bg-medical-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-medical-300 hover:bg-medical-50'
                  }`}
                >
                  {d.departmentName}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Doctor */}
          <div className="card p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-medical-600 text-xs font-bold text-white">2</span>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Stethoscope className="h-5 w-5 text-medical-600" /> Select Doctor
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredDoctors.map((doc) => {
                const active = selectedDoctor?.doctorId === doc.doctorId;
                return (
                  <button
                    key={doc.doctorId}
                    onClick={() => setSelectedDoctor(doc)}
                    className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-medical-600 bg-medical-50 ring-2 ring-medical-100'
                        : 'border-slate-200 bg-white hover:border-medical-300'
                    }`}
                  >
                    <img src={doc.avatar} alt={doc.name} className="h-14 w-14 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">{doc.name}</p>
                      <p className="truncate text-xs font-medium text-medical-600">{doc.specialization}</p>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>{doc.consultationDuration} min slot</span>
                        <span className="font-bold text-slate-800">{formatCurrency(doc.consultationFee)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Date & Slots */}
          <div className="card p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-medical-600 text-xs font-bold text-white">3</span>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Calendar className="h-5 w-5 text-medical-600" /> Choose Date & Time Slot
                </h2>
              </div>
              <input
                type="date"
                min={getTodayISO()}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="input-field !w-auto font-semibold"
              />
            </div>

            {!selectedDoctor ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                Select a doctor above to view available time slots.
              </div>
            ) : loadingSlots ? (
              <LoadingSpinner label="Checking real-time slot availability..." />
            ) : !slotInfo.isWorkingDay ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
                {slotInfo.reason || 'Doctor is unavailable on this date.'}
              </div>
            ) : (
              <div className="mt-5">
                <div className="mb-3 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded border border-slate-300 bg-white" /> Available
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-medical-600" /> Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-slate-200" /> Booked / Past
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                  {slots.map((slot) => {
                    const isSelected = selectedSlot === slot.time;
                    return (
                      <button
                        key={slot.time}
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot.time)}
                        className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${
                          isSelected
                            ? 'border-medical-600 bg-medical-600 text-white shadow-sm'
                            : slot.available
                              ? 'border-slate-200 bg-white text-slate-700 hover:border-medical-400 hover:bg-medical-50 hover:text-medical-700'
                              : 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {formatTime12h(slot.time)}
                      </button>
                    );
                  })}
                </div>
                {slots.length > 0 && slots.every((s) => !s.available) && (
                  <p className="mt-4 text-sm font-medium text-amber-700">
                    All slots are booked or have passed for this date. Please pick another date.
                  </p>
                )}
              </div>
            )}

            <div className="mt-6">
              <label className="label-text">Reason for Visit (Optional)</label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Briefly describe your symptoms or consultation purpose..."
                className="input-field resize-none"
              />
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4">
          <div className="card sticky top-24 p-6 shadow-soft">
            <h3 className="text-lg font-extrabold text-slate-900">Appointment Summary</h3>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">Doctor</span>
                <span className="font-bold text-slate-900">{selectedDoctor?.name || 'Not selected'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">Department</span>
                <span className="font-semibold text-slate-700">
                  {selectedDoctor ? getDepartmentName(selectedDoctor.departmentId) : '—'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">Date</span>
                <span className="font-semibold text-slate-700">{formatDate(appointmentDate)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">Time Slot</span>
                <span className="font-bold text-medical-600">{selectedSlot ? formatTime12h(selectedSlot) : 'Not selected'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">Room</span>
                <span className="font-semibold text-slate-700">{selectedDoctor?.roomNumber || '—'}</span>
              </div>
              <div className="flex justify-between pt-1 text-base">
                <span className="font-bold text-slate-900">Consultation Fee</span>
                <span className="font-extrabold text-medical-700">
                  {selectedDoctor ? formatCurrency(selectedDoctor.consultationFee) : '—'}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl bg-care-50 p-3 text-xs text-care-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Your unique digital token is assigned automatically by the server upon confirmation to prevent duplicates.
            </div>

            <button
              onClick={handleConfirmBooking}
              disabled={!selectedDoctor || !selectedSlot || submitting || (!!user && user.role !== 'patient')}
              className="btn-accent mt-5 w-full py-3.5 text-sm"
            >
              {submitting ? 'Confirming...' : user ? 'Confirm Appointment' : 'Sign In to Confirm'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
