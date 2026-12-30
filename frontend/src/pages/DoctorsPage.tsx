import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Clock, CalendarDays, MapPin, Filter, Users, Stethoscope } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { formatCurrency, formatTime12h, getDepartmentName } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import type { Department, Doctor } from '../types';

export const DoctorsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(params.get('search') || '');
  const [department, setDepartment] = useState(params.get('department') || '');

  useEffect(() => {
    api.get('/departments').then((res) => setDepartments(res.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/doctors', {
          params: {
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(department ? { department } : {}),
          },
        });
        if (active) setDoctors(res.data.data || []);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    const t = setTimeout(load, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [search, department]);

  const handleDeptChange = (val: string) => {
    setDepartment(val);
    const next = new URLSearchParams(params);
    if (val) next.set('department', val);
    else next.delete('department');
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-medical-600">Directory</span>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Find Your Doctor</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search specialists by name, specialization, or department and book your digital token instantly.
          </p>
        </div>
        <Link to="/live-queue" className="btn-secondary">
          <Users className="h-4 w-4 text-care-600" /> View Live Queues
        </Link>
      </div>

      {/* Filters */}
      <div className="card mt-6 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor name, specialization (e.g. Cardiologist, Pediatrician)..."
              className="input-field pl-10"
            />
          </div>
          <div className="relative md:col-span-4">
            <Filter className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <select
              value={department}
              onChange={(e) => handleDeptChange(e.target.value)}
              className="input-field pl-10"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.departmentName}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => {
              setSearch('');
              handleDeptChange('');
            }}
            className="btn-secondary md:col-span-1"
          >
            Reset
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading doctors directory..." />
      ) : doctors.length === 0 ? (
        <div className="card mt-8 p-12 text-center">
          <Stethoscope className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-lg font-bold text-slate-800">No doctors match your search</h3>
          <p className="mt-1 text-sm text-slate-500">Try clearing the department filter or searching a different keyword.</p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {doctors.map((doc) => (
            <div key={doc.doctorId} className="card flex flex-col justify-between p-6 hover:border-medical-200 hover:shadow-soft">
              <div>
                <div className="flex flex-col gap-4 sm:flex-row">
                  <img
                    src={doc.avatar}
                    alt={doc.name}
                    className="h-24 w-24 shrink-0 rounded-2xl border border-slate-100 object-cover shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900">{doc.name}</h3>
                        <p className="text-sm font-semibold text-medical-600">{doc.specialization}</p>
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {doc.qualification} • {doc.experienceYears} years experience
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">{doc.bio}</p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
                  <div className="flex items-center gap-2 text-slate-700">
                    <MapPin className="h-4 w-4 text-medical-600" />
                    <div>
                      <div className="text-[10px] text-slate-400">Dept & Room</div>
                      <div className="font-semibold">{getDepartmentName(doc.departmentId)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Clock className="h-4 w-4 text-care-600" />
                    <div>
                      <div className="text-[10px] text-slate-400">Hours</div>
                      <div className="font-semibold">
                        {formatTime12h(doc.availability?.startTime)} - {formatTime12h(doc.availability?.endTime)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 col-span-2 sm:col-span-1">
                    <CalendarDays className="h-4 w-4 text-medical-600" />
                    <div>
                      <div className="text-[10px] text-slate-400">Slot / Today Queue</div>
                      <div className="font-semibold">{doc.consultationDuration}m • {doc.todayActiveCount || 0} active</div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(doc.availability?.days || []).map((day) => (
                    <span
                      key={day}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {day.slice(0, 3)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <span className="text-[11px] font-medium text-slate-400">Consultation Fee</span>
                  <p className="text-xl font-extrabold text-slate-900">{formatCurrency(doc.consultationFee)}</p>
                </div>
                <div className="flex gap-2">
                  <Link to={`/live-queue?doctor=${doc.doctorId}`} className="btn-secondary !px-3.5 !py-2 !text-xs">
                    Live Queue
                  </Link>
                  <Link
                    to={`/book?doctor=${doc.doctorId}`}
                    className={`btn-primary !px-4 !py-2 !text-xs ${doc.status !== 'active' ? 'pointer-events-none opacity-50' : ''}`}
                  >
                    Book Appointment
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
