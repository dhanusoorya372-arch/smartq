import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Stethoscope,
  Building2,
  Radio,
  Calendar,
  Users,
  BarChart3,
  Plus,
  Pencil,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  PhoneCall,
  X,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { getSocket } from '../lib/socket';
import { formatCurrency, formatDate, formatTime12h, getDepartmentName, getTodayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import type { AdminOverview, AdminReport, Appointment, Department, Doctor, QueueSnapshot, User } from '../types';

type TabKey = 'overview' | 'doctors' | 'departments' | 'queues' | 'appointments' | 'patients' | 'reports';

export const AdminDashboard: React.FC = () => {
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [queues, setQueues] = useState<QueueSnapshot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<User[]>([]);
  const [report, setReport] = useState<AdminReport | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const [aptFilterDate, setAptFilterDate] = useState('');
  const [aptFilterStatus, setAptFilterStatus] = useState('all');
  const [patientSearch, setPatientSearch] = useState('');

  // Modals
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptForm, setDeptForm] = useState({ departmentName: '', description: '', floor: 'Ground Floor', icon: 'Stethoscope' });

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Doctor | null>(null);
  const [docForm, setDocForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    specialization: '',
    qualification: 'MBBS, MD',
    experienceYears: 5,
    departmentId: '',
    consultationDuration: 10,
    consultationFee: 500,
    roomNumber: 'Room 101',
    bio: '',
    status: 'active' as 'active' | 'inactive' | 'on-leave',
    startTime: '09:00',
    endTime: '17:00',
  });

  const loadCoreData = useCallback(async () => {
    try {
      const [ovRes, docRes, deptRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/doctors', { params: { includeAll: 'true' } }),
        api.get('/departments', { params: { includeInactive: 'true' } }),
      ]);
      setOverview(ovRes.data.data);
      setDoctors(docRes.data.data || []);
      setDepartments(deptRes.data.data || []);
    } catch (err) {
      toast.error('Load Failed', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadQueues = useCallback(async () => {
    try {
      const res = await api.get('/admin/queues');
      setQueues(res.data.data || []);
    } catch {
      // ignore
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    try {
      const res = await api.get('/admin/appointments', {
        params: {
          ...(aptFilterDate ? { date: aptFilterDate } : {}),
          ...(aptFilterStatus !== 'all' ? { status: aptFilterStatus } : {}),
        },
      });
      setAppointments(res.data.data || []);
    } catch {
      // ignore
    }
  }, [aptFilterDate, aptFilterStatus]);

  const loadPatients = useCallback(async () => {
    try {
      const res = await api.get('/admin/patients', { params: patientSearch ? { search: patientSearch } : {} });
      setPatients(res.data.data || []);
    } catch {
      // ignore
    }
  }, [patientSearch]);

  const loadReport = useCallback(async (period: 'daily' | 'weekly' | 'monthly') => {
    try {
      const res = await api.get('/admin/reports', { params: { period } });
      setReport(res.data.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadCoreData();
    loadQueues();
  }, [loadCoreData, loadQueues]);

  useEffect(() => {
    if (tab === 'appointments') loadAppointments();
    if (tab === 'patients') loadPatients();
    if (tab === 'reports') loadReport(reportPeriod);
    if (tab === 'queues') loadQueues();
  }, [tab, loadAppointments, loadPatients, loadReport, reportPeriod, loadQueues]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join:adminQueues');
    const handler = () => {
      loadQueues();
      api.get('/admin/overview').then((r) => setOverview(r.data.data)).catch(() => {});
    };
    socket.on('queue:updated', handler);
    return () => {
      socket.off('queue:updated', handler);
    };
  }, [loadQueues]);

  // Department Actions
  const openDeptModal = (dept?: Department) => {
    if (dept) {
      setEditingDept(dept);
      setDeptForm({
        departmentName: dept.departmentName,
        description: dept.description,
        floor: dept.floor,
        icon: dept.icon,
      });
    } else {
      setEditingDept(null);
      setDeptForm({ departmentName: '', description: '', floor: 'Ground Floor', icon: 'Stethoscope' });
    }
    setDeptModalOpen(true);
  };

  const saveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDept) {
        await api.patch(`/admin/departments/${editingDept.departmentId}`, deptForm);
        toast.success('Department Updated');
      } else {
        await api.post('/admin/departments', deptForm);
        toast.success('Department Created');
      }
      setDeptModalOpen(false);
      loadCoreData();
    } catch (err) {
      toast.error('Save Failed', getApiErrorMessage(err));
    }
  };

  const deleteDepartment = async (dept: Department) => {
    if (!confirm(`Delete department "${dept.departmentName}"?`)) return;
    try {
      await api.delete(`/admin/departments/${dept.departmentId}`);
      toast.success('Department Deleted');
      loadCoreData();
    } catch (err) {
      toast.error('Delete Failed', getApiErrorMessage(err));
    }
  };

  // Doctor Actions
  const openDocModal = (doc?: Doctor) => {
    if (doc) {
      setEditingDoc(doc);
      setDocForm({
        name: doc.name,
        email: doc.email || '',
        phone: '',
        password: '',
        specialization: doc.specialization,
        qualification: doc.qualification,
        experienceYears: doc.experienceYears,
        departmentId: typeof doc.departmentId === 'object' ? doc.departmentId.departmentId : doc.departmentId,
        consultationDuration: doc.consultationDuration,
        consultationFee: doc.consultationFee,
        roomNumber: doc.roomNumber,
        bio: doc.bio,
        status: doc.status,
        startTime: doc.availability?.startTime || '09:00',
        endTime: doc.availability?.endTime || '17:00',
      });
    } else {
      setEditingDoc(null);
      setDocForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        specialization: '',
        qualification: 'MBBS, MD',
        experienceYears: 5,
        departmentId: departments[0]?.departmentId || '',
        consultationDuration: 10,
        consultationFee: 500,
        roomNumber: 'Room 101',
        bio: '',
        status: 'active',
        startTime: '09:00',
        endTime: '17:00',
      });
    }
    setDocModalOpen(true);
  };

  const saveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: docForm.name,
        email: docForm.email,
        ...(docForm.phone ? { phone: docForm.phone } : {}),
        ...(docForm.password ? { password: docForm.password } : {}),
        specialization: docForm.specialization,
        qualification: docForm.qualification,
        experienceYears: Number(docForm.experienceYears),
        departmentId: docForm.departmentId,
        consultationDuration: Number(docForm.consultationDuration),
        consultationFee: Number(docForm.consultationFee),
        roomNumber: docForm.roomNumber,
        bio: docForm.bio,
        status: docForm.status,
        availability: {
          startTime: docForm.startTime,
          endTime: docForm.endTime,
        },
      };
      if (editingDoc) {
        await api.patch(`/admin/doctors/${editingDoc.doctorId}`, payload);
        toast.success('Doctor Updated');
      } else {
        await api.post('/admin/doctors', payload);
        toast.success('Doctor Added', 'Doctor login account created (default password if blank: Doctor@123).');
      }
      setDocModalOpen(false);
      loadCoreData();
      loadQueues();
    } catch (err) {
      toast.error('Save Failed', getApiErrorMessage(err));
    }
  };

  const deactivateDoctor = async (doc: Doctor) => {
    if (!confirm(`Deactivate ${doc.name}?`)) return;
    try {
      await api.delete(`/admin/doctors/${doc.doctorId}`);
      toast.success('Doctor Deactivated');
      loadCoreData();
    } catch (err) {
      toast.error('Action Failed', getApiErrorMessage(err));
    }
  };

  const togglePatient = async (p: User) => {
    try {
      await api.patch(`/admin/patients/${p.userId}/toggle-status`);
      toast.success('Patient Status Updated');
      loadPatients();
    } catch (err) {
      toast.error('Update Failed', getApiErrorMessage(err));
    }
  };

  const adminQueueAction = async (endpoint: string, doctorId: string, appointmentId?: string) => {
    try {
      const res = await api.post(endpoint, { doctorId, appointmentId, date: getTodayISO() });
      toast.success('Queue Updated', res.data.message);
      loadQueues();
    } catch (err) {
      toast.error('Queue Action Failed', getApiErrorMessage(err));
    }
  };

  const adminCancelAppointment = async (apt: Appointment) => {
    if (!confirm(`Cancel appointment ${apt.appointmentId}?`)) return;
    try {
      await api.patch(`/appointments/${apt.appointmentId}/cancel`, { reason: 'Cancelled by administrator' });
      toast.success('Appointment Cancelled');
      loadAppointments();
      loadCoreData();
    } catch (err) {
      toast.error('Cancel Failed', getApiErrorMessage(err));
    }
  };

  const exportReportCSV = () => {
    if (!report) return;
    const lines = [
      ['SmartQ Hospital Queue Report', report.period.toUpperCase(), `${report.range.start} to ${report.range.end}`].join(','),
      '',
      ['Metric', 'Value'].join(','),
      ['Total Appointments', report.summary.total].join(','),
      ['Completed', report.summary.completed].join(','),
      ['Waiting', report.summary.waiting].join(','),
      ['Skipped', report.summary.skipped].join(','),
      ['Cancelled', report.summary.cancelled].join(','),
      ['Completed Revenue (INR)', report.summary.revenue].join(','),
      '',
      ['Department', 'Total', 'Completed', 'Cancelled', 'Projected Revenue'].join(','),
      ...report.byDepartment.map((d) => [d.department, d.total, d.completed, d.cancelled, d.revenue].join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartQ-Report-${report.period}-${report.range.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading administrator console..." />;

  const navItems: Array<{ id: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'doctors', label: 'Doctors', icon: Stethoscope },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'queues', label: 'Live Queues', icon: Radio },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  const maxDeptTotal = Math.max(1, ...(report?.byDepartment.map((d) => d.total) || [1]));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Administration</span>
          <h1 className="text-3xl font-extrabold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Hospital operations, doctor schedules, live queue monitoring, and analytics.</p>
        </div>
        <button onClick={() => { loadCoreData(); loadQueues(); }} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Refresh Data
        </button>
      </div>

      {/* Navigation Pills */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === item.id
                ? 'bg-medical-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-medical-50 hover:text-medical-700'
            }`}
          >
            <item.icon className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Patients', val: overview.totalPatients, icon: Users, color: 'text-medical-600 bg-medical-50' },
              { label: 'Total Doctors', val: overview.totalDoctors, sub: `${overview.activeDoctors} active`, icon: Stethoscope, color: 'text-care-600 bg-care-50' },
              { label: 'Total Appointments', val: overview.totalAppointments, sub: `${overview.todayAppointments} today`, icon: Calendar, color: 'text-indigo-600 bg-indigo-50' },
              { label: 'Currently Waiting', val: overview.currentlyWaiting, sub: 'Today live queue', icon: Clock, color: 'text-amber-600 bg-amber-50' },
              { label: 'Completed Consultations', val: overview.completedConsultations, sub: `${overview.todayCompleted} today`, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
              { label: 'Cancelled Appointments', val: overview.cancelledAppointments, icon: XCircle, color: 'text-red-600 bg-red-50' },
              { label: 'Departments', val: departments.length, icon: Building2, color: 'text-medical-600 bg-medical-50' },
              { label: 'Today Date', val: overview.date, icon: Radio, color: 'text-care-600 bg-care-50', small: true },
            ].map((stat) => (
              <div key={stat.label} className="card p-5">
                <div className="flex items-start justify-between">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                </div>
                <p className={`mt-3 font-extrabold text-slate-900 ${stat.small ? 'text-lg' : 'text-3xl'}`}>{stat.val}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">{stat.label}</p>
                {stat.sub && <p className="text-[11px] text-slate-400">{stat.sub}</p>}
              </div>
            ))}
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Quick Queue Snapshot</h2>
              <button onClick={() => setTab('queues')} className="text-xs font-bold text-medical-600 hover:underline">
                Manage All Queues →
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {queues.slice(0, 6).map((q) => (
                <div key={q.doctor.doctorId} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">{q.doctor.name}</p>
                    <StatusBadge status={q.queueStatus} />
                  </div>
                  <p className="text-xs text-slate-500">{q.doctor.departmentName}</p>
                  <div className="mt-3 flex justify-between text-xs font-semibold">
                    <span>Current: <strong className="text-medical-700">{q.currentTokenLabel}</strong></span>
                    <span>Waiting: <strong className="text-care-700">{q.waitingPatients}</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DOCTORS CRUD */}
      {tab === 'doctors' && (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Manage Doctors ({doctors.length})</h2>
            <button onClick={() => openDocModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Doctor
            </button>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Doctor</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Schedule</th>
                  <th className="px-5 py-3.5">Fee / Slot</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctors.map((d) => (
                  <tr key={d.doctorId} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img src={d.avatar} alt={d.name} className="h-10 w-10 rounded-xl object-cover" />
                        <div>
                          <p className="font-bold text-slate-900">{d.name}</p>
                          <p className="text-xs text-slate-500">{d.specialization}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{getDepartmentName(d.departmentId)}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {formatTime12h(d.availability?.startTime)} – {formatTime12h(d.availability?.endTime)}
                      <div className="text-[11px] text-slate-400">{d.roomNumber}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-slate-900">{formatCurrency(d.consultationFee)}</span>
                      <div className="text-[11px] text-slate-500">{d.consultationDuration} mins</div>
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={d.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => openDocModal(d)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-medical-50 hover:text-medical-600" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                        {d.status !== 'inactive' && (
                          <button onClick={() => deactivateDoctor(d)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-red-50 hover:text-red-600" title="Deactivate">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DEPARTMENTS CRUD */}
      {tab === 'departments' && (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Manage Departments ({departments.length})</h2>
            <button onClick={() => openDeptModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Department
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => (
              <div key={dept.departmentId} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{dept.departmentName}</h3>
                    <p className="text-xs font-semibold text-medical-600">{dept.floor}</p>
                  </div>
                  <span className="rounded-full bg-care-50 px-2.5 py-0.5 text-xs font-bold text-care-700">
                    {dept.doctorCount || 0} Docs
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{dept.description}</p>
                <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button onClick={() => openDeptModal(dept)} className="btn-secondary !px-3 !py-1.5 !text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button onClick={() => deleteDepartment(dept)} className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE QUEUES MONITOR */}
      {tab === 'queues' && (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {queues.map((q) => {
            const activeApt = q.appointments?.find((a) => a.queueStatus === 'In Consultation' || a.queueStatus === 'Your Turn');
            return (
              <div key={q.doctor.doctorId} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{q.doctor.name}</h3>
                    <p className="text-xs text-slate-500">{q.doctor.departmentName} • {q.doctor.roomNumber}</p>
                  </div>
                  <StatusBadge status={q.queueStatus} />
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                  <div><div className="text-slate-400">Current</div><div className="text-lg font-extrabold text-medical-700">{q.currentTokenLabel}</div></div>
                  <div><div className="text-slate-400">Next</div><div className="text-lg font-extrabold text-slate-700">{q.nextTokenLabel}</div></div>
                  <div><div className="text-slate-400">Waiting</div><div className="text-lg font-extrabold text-amber-600">{q.waitingPatients}</div></div>
                  <div><div className="text-slate-400">Done</div><div className="text-lg font-extrabold text-care-600">{q.completedPatients}</div></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {!activeApt && q.waitingPatients > 0 && (
                    <button onClick={() => adminQueueAction('/queues/call-next', q.doctor.doctorId)} className="btn-primary !px-3.5 !py-2 !text-xs">
                      <PhoneCall className="h-3.5 w-3.5" /> Call Next
                    </button>
                  )}
                  {activeApt && (
                    <button onClick={() => adminQueueAction('/queues/complete', q.doctor.doctorId, activeApt.appointmentId)} className="btn-accent !px-3.5 !py-2 !text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete {activeApt.tokenLabel}
                    </button>
                  )}
                  {q.waitingPatients === 0 && !activeApt && (
                    <span className="text-xs text-slate-400 py-1.5">No active queue patients right now.</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* APPOINTMENTS */}
      {tab === 'appointments' && (
        <div className="mt-6">
          <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
            <input type="date" value={aptFilterDate} onChange={(e) => setAptFilterDate(e.target.value)} className="input-field !w-auto" />
            <select value={aptFilterStatus} onChange={(e) => setAptFilterStatus(e.target.value)} className="input-field !w-auto">
              <option value="all">All Statuses</option>
              {['Waiting', 'Your Turn', 'In Consultation', 'Completed', 'Skipped', 'Cancelled'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button onClick={() => { setAptFilterDate(''); setAptFilterStatus('all'); }} className="btn-secondary !py-2 !text-xs">Reset</button>
          </div>

          <div className="card overflow-x-auto">
            {appointments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No appointments found matching filters.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Token</th>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Doctor</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => {
                    const pat = a.patientId as User | undefined;
                    const doc = a.doctorId as Doctor | undefined;
                    return (
                      <tr key={a.appointmentId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-extrabold text-medical-700">{a.tokenLabel}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.appointmentId}</td>
                        <td className="px-4 py-3"><div className="font-semibold text-slate-900">{pat?.fullName}</div><div className="text-xs text-slate-400">{pat?.phone}</div></td>
                        <td className="px-4 py-3"><div className="font-medium text-slate-800">{doc?.name}</div><div className="text-xs text-slate-400">{getDepartmentName(a.departmentId)}</div></td>
                        <td className="px-4 py-3 text-xs">{formatDate(a.appointmentDate)}<div>{formatTime12h(a.timeSlot)}</div></td>
                        <td className="px-4 py-3"><StatusBadge status={a.queueStatus} /></td>
                        <td className="px-4 py-3 text-right">
                          {!['Completed', 'Cancelled'].includes(a.queueStatus) && (
                            <button onClick={() => adminCancelAppointment(a)} className="text-xs font-semibold text-red-600 hover:underline">
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* PATIENTS */}
      {tab === 'patients' && (
        <div className="mt-6">
          <div className="mb-4 flex gap-3">
            <input
              type="text"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Search patient by name, email, phone, or ID..."
              className="input-field max-w-md"
            />
            <button onClick={loadPatients} className="btn-secondary">Search</button>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-5 py-3">Name & Contact</th>
                  <th className="px-5 py-3">Appointments</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.userId} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.userId}</td>
                    <td className="px-5 py-3"><div className="font-bold text-slate-900">{p.fullName}</div><div className="text-xs text-slate-500">{p.email} • {p.phone}</div></td>
                    <td className="px-5 py-3 text-xs">{p.appointmentCount || 0} total • {p.completedVisits || 0} completed</td>
                    <td className="px-5 py-3"><StatusBadge status={p.isActive ? 'active' : 'inactive'} /></td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => togglePatient(p)} className="text-xs font-bold text-medical-600 hover:underline">
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setReportPeriod(p)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-bold capitalize transition ${
                    reportPeriod === p ? 'bg-medical-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button onClick={exportReportCSV} disabled={!report} className="btn-accent">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>

          {report && (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <div className="card p-5"><p className="text-xs font-bold uppercase text-slate-400">Total</p><p className="mt-1 text-3xl font-extrabold text-slate-900">{report.summary.total}</p></div>
                <div className="card p-5"><p className="text-xs font-bold uppercase text-slate-400">Completed</p><p className="mt-1 text-3xl font-extrabold text-care-600">{report.summary.completed}</p></div>
                <div className="card p-5"><p className="text-xs font-bold uppercase text-slate-400">Waiting</p><p className="mt-1 text-3xl font-extrabold text-medical-600">{report.summary.waiting}</p></div>
                <div className="card p-5"><p className="text-xs font-bold uppercase text-slate-400">Cancelled</p><p className="mt-1 text-3xl font-extrabold text-red-500">{report.summary.cancelled}</p></div>
                <div className="card col-span-2 p-5 lg:col-span-1"><p className="text-xs font-bold uppercase text-slate-400">Completed Revenue</p><p className="mt-1 text-2xl font-extrabold text-medical-700">{formatCurrency(report.summary.revenue)}</p></div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="card p-6">
                  <h3 className="text-lg font-bold text-slate-900">Appointments by Department</h3>
                  <p className="text-xs text-slate-500">{report.range.start} to {report.range.end}</p>
                  {report.byDepartment.length === 0 ? (
                    <p className="mt-6 text-sm text-slate-400">No appointment data for this period.</p>
                  ) : (
                    <div className="mt-5 space-y-4">
                      {report.byDepartment.map((d) => (
                        <div key={d.department}>
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-700">{d.department}</span>
                            <span className="text-slate-900">{d.total} ({d.completed} done) • {formatCurrency(d.revenue)}</span>
                          </div>
                          <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-medical-600 to-care-500"
                              style={{ width: `${Math.round((d.total / maxDeptTotal) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card p-6">
                  <h3 className="text-lg font-bold text-slate-900">Doctor Workload Summary</h3>
                  {report.byDoctor.length === 0 ? (
                    <p className="mt-6 text-sm text-slate-400">No doctor visits recorded in this period.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-2">Doctor</th>
                            <th className="py-2 text-center">Total</th>
                            <th className="py-2 text-center">Done</th>
                            <th className="py-2 text-center">Skip</th>
                            <th className="py-2 text-center">Cancel</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.byDoctor.map((d) => (
                            <tr key={d.doctor}>
                              <td className="py-2.5 font-semibold text-slate-900">{d.doctor}</td>
                              <td className="py-2.5 text-center font-bold">{d.total}</td>
                              <td className="py-2.5 text-center text-care-700">{d.completed}</td>
                              <td className="py-2.5 text-center text-amber-600">{d.skipped}</td>
                              <td className="py-2.5 text-center text-red-500">{d.cancelled}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* DEPARTMENT MODAL */}
      {deptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={saveDepartment} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{editingDept ? 'Edit Department' : 'Add Department'}</h3>
              <button type="button" onClick={() => setDeptModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div>
              <label className="label-text">Department Name</label>
              <input required value={deptForm.departmentName} onChange={(e) => setDeptForm({ ...deptForm, departmentName: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Floor / Wing</label>
              <input value={deptForm.floor} onChange={(e) => setDeptForm({ ...deptForm, floor: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Description</label>
              <textarea required rows={3} value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className="input-field resize-none" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeptModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Department</button>
            </div>
          </form>
        </div>
      )}

      {/* DOCTOR MODAL */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <form onSubmit={saveDoctor} className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{editingDoc ? 'Edit Doctor' : 'Add New Doctor'}</h3>
              <button type="button" onClick={() => setDocModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label className="label-text">Doctor Name</label><input required value={docForm.name} onChange={(e) => setDocForm({ ...docForm, name: e.target.value })} className="input-field" placeholder="Dr. Full Name" /></div>
              <div><label className="label-text">Email (Login ID)</label><input required type="email" disabled={!!editingDoc} value={docForm.email} onChange={(e) => setDocForm({ ...docForm, email: e.target.value })} className="input-field" /></div>
              {!editingDoc && (
                <>
                  <div><label className="label-text">Phone</label><input value={docForm.phone} onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })} className="input-field" placeholder="9876543210" /></div>
                  <div><label className="label-text">Password (optional)</label><input type="password" value={docForm.password} onChange={(e) => setDocForm({ ...docForm, password: e.target.value })} className="input-field" placeholder="Default: Doctor@123" /></div>
                </>
              )}
              <div><label className="label-text">Department</label><select required value={docForm.departmentId} onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })} className="input-field">{departments.map((d) => <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>)}</select></div>
              <div><label className="label-text">Specialization</label><input required value={docForm.specialization} onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })} className="input-field" /></div>
              <div><label className="label-text">Consultation Fee (₹)</label><input required type="number" min={0} value={docForm.consultationFee} onChange={(e) => setDocForm({ ...docForm, consultationFee: Number(e.target.value) })} className="input-field" /></div>
              <div><label className="label-text">Slot Duration (mins)</label><input required type="number" min={5} max={120} value={docForm.consultationDuration} onChange={(e) => setDocForm({ ...docForm, consultationDuration: Number(e.target.value) })} className="input-field" /></div>
              <div><label className="label-text">Room Number</label><input value={docForm.roomNumber} onChange={(e) => setDocForm({ ...docForm, roomNumber: e.target.value })} className="input-field" /></div>
              <div><label className="label-text">Status</label><select value={docForm.status} onChange={(e) => setDocForm({ ...docForm, status: e.target.value as 'active' | 'inactive' | 'on-leave' })} className="input-field"><option value="active">Active</option><option value="on-leave">On Leave</option><option value="inactive">Inactive</option></select></div>
              <div><label className="label-text">Start Time</label><input type="time" value={docForm.startTime} onChange={(e) => setDocForm({ ...docForm, startTime: e.target.value })} className="input-field" /></div>
              <div><label className="label-text">End Time</label><input type="time" value={docForm.endTime} onChange={(e) => setDocForm({ ...docForm, endTime: e.target.value })} className="input-field" /></div>
            </div>
            <div><label className="label-text">Bio</label><textarea rows={2} value={docForm.bio} onChange={(e) => setDocForm({ ...docForm, bio: e.target.value })} className="input-field resize-none" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDocModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Doctor</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
