import React from 'react';

const STYLES: Record<string, string> = {
  Waiting: 'bg-medical-50 text-medical-700 border-medical-200',
  'Your Turn': 'bg-care-100 text-care-700 border-care-300 animate-pulse-soft',
  'In Consultation': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Skipped: 'bg-amber-50 text-amber-700 border-amber-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
  Active: 'bg-care-50 text-care-700 border-care-200',
  Idle: 'bg-slate-100 text-slate-600 border-slate-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  active: 'bg-care-50 text-care-700 border-care-200',
  inactive: 'bg-red-50 text-red-700 border-red-200',
  'on-leave': 'bg-amber-50 text-amber-700 border-amber-200',
};

const DOTS: Record<string, string> = {
  Waiting: 'bg-medical-500',
  'Your Turn': 'bg-care-500',
  'In Consultation': 'bg-indigo-500',
  Completed: 'bg-emerald-500',
  Skipped: 'bg-amber-500',
  Cancelled: 'bg-red-500',
  Active: 'bg-care-500',
  Idle: 'bg-slate-400',
  Paused: 'bg-amber-500',
  active: 'bg-care-500',
  inactive: 'bg-red-500',
  'on-leave': 'bg-amber-500',
};

export const StatusBadge: React.FC<{ status: string; size?: 'sm' | 'md' }> = ({
  status,
  size = 'sm',
}) => {
  const cls = STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dot = DOTS[status] || 'bg-slate-400';
  const label = status === 'on-leave' ? 'On Leave' : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${cls} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3.5 py-1 text-sm'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
};
