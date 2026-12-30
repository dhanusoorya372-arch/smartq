import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Radio,
  Clock,
  ShieldCheck,
  QrCode,
  BellRing,
  Stethoscope,
  HeartPulse,
  Brain,
  Baby,
  Bone,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Users,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency, getDepartmentName } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import type { Department, Doctor, QueueSnapshot } from '../types';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  HeartPulse,
  Brain,
  Baby,
  Bone,
  Sparkles,
  Stethoscope,
};

export const LandingPage: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [liveQueues, setLiveQueues] = useState<QueueSnapshot[]>([]);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/departments').catch(() => ({ data: { data: [] } })),
      api.get('/doctors').catch(() => ({ data: { data: [] } })),
      api.get('/queues/live').catch(() => ({ data: { data: [] } })),
    ]).then(([deptRes, docRes, qRes]) => {
      setDepartments(deptRes.data.data || []);
      setDoctors((docRes.data.data || []).slice(0, 6));
      setLiveQueues(qRes.data.data || []);
    });
  }, []);

  const totalWaitingNow = liveQueues.reduce((sum, q) => sum + (q.waitingPatients || 0), 0);
  const activeDoctorsNow = doctors.filter((d) => d.status === 'active').length;

  return (
    <div className="bg-surface-bg">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-medical-800 via-medical-700 to-medical-600 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-care-400/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24 lg:px-8">
          <div className="lg:col-span-7 animate-slide-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-care-400 animate-pulse" />
              Real-Time Hospital Queue Intelligence
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Skip the Waiting.{' '}
              <span className="text-care-300">Focus on Your Health.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-medical-100 sm:text-lg">
              Book your hospital appointment online, receive your digital token, and track your queue in real time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link to="/book" className="inline-flex items-center gap-2 rounded-xl bg-care-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-care-600 hover:-translate-y-0.5">
                <CalendarPlus className="h-5 w-5" /> Book Appointment
              </Link>
              <Link to="/live-queue" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20">
                <Radio className="h-5 w-5 text-care-300" /> Track My Token
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 sm:max-w-lg">
              <div>
                <p className="text-2xl font-extrabold sm:text-3xl">{activeDoctorsNow || doctors.length || 6}</p>
                <p className="text-xs text-medical-100">Active Doctors</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold sm:text-3xl">{departments.length || 6}</p>
                <p className="text-xs text-medical-100">Departments</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-care-300 sm:text-3xl">{totalWaitingNow}</p>
                <p className="text-xs text-medical-100">In Queue Right Now</p>
              </div>
            </div>
          </div>

          {/* Live Queue Preview Card */}
          <div className="lg:col-span-5 animate-fade-in">
            <div className="rounded-3xl border border-white/20 bg-white p-6 text-slate-900 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-care-600">
                    <span className="h-2 w-2 rounded-full bg-care-500 animate-pulse" />
                    Live Queue Board
                  </span>
                  <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">Hospital Status Today</h3>
                </div>
                <Link to="/live-queue" className="text-xs font-bold text-medical-600 hover:underline">
                  View All →
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {liveQueues.slice(0, 3).map((q) => (
                  <div
                    key={q.doctor.doctorId}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3.5 transition hover:border-medical-200 hover:bg-medical-50/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{q.doctor.name}</p>
                      <p className="text-xs text-slate-500">{q.doctor.departmentName} • {q.doctor.roomNumber}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-medical-700">{q.currentTokenLabel}</div>
                      <p className="text-[11px] font-medium text-slate-500">{q.waitingPatients} waiting</p>
                    </div>
                  </div>
                ))}
                {liveQueues.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                    Connect to the backend server to view real-time queues.
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-care-50 px-4 py-3 text-xs font-semibold text-care-700">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" /> Real-time updates via Socket.IO
                </span>
                <span>Auto-sync</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT SMARTQ */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-medical-600">About SmartQ</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
              A Smarter, Calmer Hospital Experience
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Crowded waiting rooms create stress for patients and bottlenecks for clinical teams. SmartQ replaces paper slips and guesswork with an intelligent, tamper-proof digital queue system connecting patients, doctors, and administrators in real time.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                'Zero duplicate token numbers',
                'Atomic double-booking prevention',
                'Role-based security (Patient / Doctor / Admin)',
                'Instant QR-verified digital receipts',
              ].map((point) => (
                <div key={point} className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-care-600" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Clock, title: 'ETA Forecasting', desc: 'Wait times calculated from doctor consultation duration and queue depth.', color: 'bg-medical-50 text-medical-600' },
              { icon: QrCode, title: 'QR Digital Tokens', desc: 'Unique scannable QR receipt for every confirmed appointment.', color: 'bg-care-50 text-care-600' },
              { icon: Radio, title: 'Live Socket.IO Sync', desc: 'No page refresh needed as doctors call and complete consultations.', color: 'bg-indigo-50 text-indigo-600' },
              { icon: BellRing, title: 'Instant Alerts', desc: 'Receive live in-app and email notifications when your turn approaches.', color: 'bg-amber-50 text-amber-600' },
            ].map((item) => (
              <div key={item.title} className="card p-5 hover:shadow-soft">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.color}`}>
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-y border-slate-200/70 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-care-600">How It Works</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">From Booking to Consultation in 4 Steps</h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-4">
            {[
              { step: '01', title: 'Choose Department & Doctor', desc: 'Filter specialists by department, availability, and consultation fee.' },
              { step: '02', title: 'Pick Date & Time Slot', desc: 'View live open slots with automatic double-booking protection.' },
              { step: '03', title: 'Get Digital Token & QR', desc: 'Receive an atomic daily token number and downloadable receipt.' },
              { step: '04', title: 'Track Queue Live', desc: 'Arrive right on time by watching patients ahead and estimated wait.' },
            ].map((item) => (
              <div key={item.step} className="relative rounded-2xl border border-slate-200 bg-surface-bg p-6">
                <span className="text-4xl font-extrabold text-medical-200">{item.step}</span>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* OUR DEPARTMENTS */}
      <section id="departments" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Our Departments</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">Specialized Care Units</h2>
          </div>
          <Link to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-bold text-medical-600 hover:text-medical-700">
            Browse all doctors <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const Icon = ICON_MAP[dept.icon] || Stethoscope;
            return (
              <Link
                key={dept.departmentId}
                to={`/doctors?department=${encodeURIComponent(dept.departmentId)}`}
                className="card group p-6 hover:-translate-y-1 hover:border-medical-200 hover:shadow-soft"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-medical-50 text-medical-600 transition group-hover:bg-medical-600 group-hover:text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-care-50 px-3 py-1 text-xs font-semibold text-care-700">
                    {dept.doctorCount || 0} Doctor{(dept.doctorCount || 0) === 1 ? '' : 's'}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{dept.departmentName}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{dept.description}</p>
                <p className="mt-4 text-xs font-semibold text-slate-400">{dept.floor}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* AVAILABLE DOCTORS */}
      <section className="border-y border-slate-200/70 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-care-600">Medical Team</span>
              <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">Available Doctors</h2>
            </div>
            <Link to="/doctors" className="btn-secondary">
              View All Doctors <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <div key={doc.doctorId} className="card flex flex-col p-6 hover:-translate-y-1 hover:shadow-soft">
                <div className="flex items-start gap-4">
                  <img
                    src={doc.avatar}
                    alt={doc.name}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-slate-100 shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-base font-bold text-slate-900">{doc.name}</h3>
                    </div>
                    <p className="text-xs font-semibold text-medical-600">{doc.specialization}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{getDepartmentName(doc.departmentId)} • {doc.experienceYears} yrs exp</p>
                    <div className="mt-2">
                      <StatusBadge status={doc.status} />
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Fee</span>
                    <p className="font-bold text-slate-900">{formatCurrency(doc.consultationFee)}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500">Avg. Slot</span>
                    <p className="font-semibold text-slate-700">{doc.consultationDuration} mins</p>
                  </div>
                  <Link to={`/book?doctor=${doc.doctorId}`} className="btn-primary !px-4 !py-2 !text-xs">
                    Book Slot
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE SMARTQ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="rounded-3xl bg-gradient-to-br from-medical-700 to-medical-900 p-8 text-white shadow-xl sm:p-12">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-care-300">Why Choose SmartQ?</span>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Designed for Patients, Loved by Hospital Staff</h2>
              <p className="mt-4 text-sm leading-relaxed text-medical-100 sm:text-base">
                SmartQ unifies patient self-service, clinical queue controls, and hospital analytics in one reliable platform backed by MongoDB and real-time WebSockets.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { icon: Users, title: 'Separate Doctor Queues', desc: 'Independent token sequence for every doctor and date.' },
                { icon: ShieldCheck, title: 'Tamper-Proof Tokens', desc: 'Patients cannot modify token numbers or jump the queue.' },
                { icon: Clock, title: 'Reduced Wait Anxiety', desc: 'Transparent live updates keep waiting rooms calm.' },
                { icon: CheckCircle2, title: 'Automated Handover', desc: 'Completing a visit automatically calls the next patient.' },
              ].map((w) => (
                <div key={w.title} className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                  <w.icon className="h-5 w-5 text-care-300" />
                  <h3 className="mt-2 text-sm font-bold">{w.title}</h3>
                  <p className="mt-1 text-xs text-medical-100">{w.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section id="contact" className="border-t border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Contact Us</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">Need Help With Your Appointment?</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Our hospital helpdesk is available around the clock for emergency guidance, appointment rescheduling, and technical support.
            </p>
            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-medical-50 text-medical-600">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">24/7 Helpline</p>
                  <p className="font-bold text-slate-900">9042433799</p>
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-care-50 text-care-600">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Email Support</p>
                  <p className="font-bold text-slate-900">smartqmanag@gmail.com</p>
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-medical-50 text-medical-600">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Hospital Address</p>
                  <p className="font-bold text-slate-900">Erode, Thindal</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-6 sm:p-8">
            {contactSent ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 className="h-12 w-12 text-care-600" />
                <h3 className="mt-3 text-lg font-bold text-slate-900">Message Received!</h3>
                <p className="mt-1 text-sm text-slate-600">Our reception team will get back to you shortly.</p>
                <button onClick={() => setContactSent(false)} className="btn-secondary mt-5">Send Another Message</button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
                className="space-y-4"
              >
                <h3 className="text-lg font-bold text-slate-900">Send a Quick Inquiry</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-text">Your Name</label>
                    <input type="text" required placeholder="Full name" className="input-field" />
                  </div>
                  <div>
                    <label className="label-text">Email</label>
                    <input type="email" required placeholder="you@example.com" className="input-field" />
                  </div>
                </div>
                <div>
                  <label className="label-text">Message</label>
                  <textarea rows={4} required placeholder="How can our hospital team assist you?" className="input-field resize-none" />
                </div>
                <button type="submit" className="btn-primary w-full py-3">Send Inquiry</button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
