import React from 'react';
import { X, Download, Printer, Calendar, Clock, Stethoscope, MapPin, ShieldCheck } from 'lucide-react';
import { formatCurrency, formatDate, formatTime12h, getDepartmentName } from '../lib/format';
import { StatusBadge } from './StatusBadge';
import type { Appointment, Doctor } from '../types';

interface Props {
  appointment: Appointment | null;
  patientName?: string;
  patientEmail?: string;
  onClose: () => void;
}

export const TokenReceiptModal: React.FC<Props> = ({ appointment, patientName, patientEmail, onClose }) => {
  if (!appointment) return null;

  const doc = (typeof appointment.doctorId === 'object' ? appointment.doctorId : null) as Doctor | null;
  const deptName = getDepartmentName(appointment.departmentId);

  const buildReceiptHTML = () => `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>SmartQ Receipt - ${appointment.appointmentId}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f4f7fb; padding: 32px; color: #1e293b; }
    .receipt { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; }
    .header { background: #0B63CE; color: #fff; padding: 24px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 22px; }
    .header p { margin: 4px 0 0; opacity: 0.9; font-size: 13px; }
    .token-box { margin: 20px 24px; padding: 20px; border: 2px dashed #0B63CE; border-radius: 12px; background: #eff6ff; text-align: center; }
    .token-box .lbl { font-size: 11px; letter-spacing: 1px; color: #475569; text-transform: uppercase; }
    .token-box .num { font-size: 42px; font-weight: 800; color: #0B63CE; margin: 4px 0; }
    .body { padding: 0 24px 24px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    td { padding: 9px 0; border-bottom: 1px solid #f1f5f9; }
    td:first-child { color: #64748b; }
    td:last-child { text-align: right; font-weight: 600; color: #0f172a; }
    .qr { text-align: center; margin-top: 18px; }
    .qr img { width: 150px; height: 150px; }
    .footer { background: #f8fafc; padding: 14px 24px; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div><h1>SmartQ Hospital</h1><p>Digital Appointment Receipt</p></div>
      <div style="text-align:right;font-size:12px;">ID: <strong>${appointment.appointmentId}</strong><br/>Status: ${appointment.queueStatus}</div>
    </div>
    <div class="token-box">
      <div class="lbl">Digital Queue Token</div>
      <div class="num">${appointment.tokenLabel}</div>
      <div style="font-size:12px;color:#16a34a;font-weight:600;">${doc?.roomNumber || 'Check Reception'}</div>
    </div>
    <div class="body">
      <table>
        <tr><td>Patient</td><td>${patientName || 'Patient'}</td></tr>
        ${patientEmail ? `<tr><td>Email</td><td>${patientEmail}</td></tr>` : ''}
        <tr><td>Doctor</td><td>${doc?.name || '—'}</td></tr>
        <tr><td>Specialization</td><td>${doc?.specialization || '—'}</td></tr>
        <tr><td>Department</td><td>${deptName}</td></tr>
        <tr><td>Date</td><td>${formatDate(appointment.appointmentDate)}</td></tr>
        <tr><td>Time Slot</td><td>${formatTime12h(appointment.timeSlot)}</td></tr>
        <tr><td>Consultation Fee</td><td>${formatCurrency(appointment.consultationFee)}</td></tr>
      </table>
      ${appointment.qrCodeDataUrl ? `<div class="qr"><img src="${appointment.qrCodeDataUrl}" alt="QR Token"/><div style="font-size:11px;color:#64748b;">Show this QR code at the hospital desk</div></div>` : ''}
    </div>
    <div class="footer">Thank you for choosing SmartQ Hospital. Please arrive 10 minutes before your scheduled turn.</div>
  </div>
</body>
</html>`;

  const handleDownload = () => {
    const blob = new Blob([buildReceiptHTML()], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartQ-Receipt-${appointment.appointmentId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=700,height=850');
    if (!win) return;
    win.document.write(buildReceiptHTML());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between bg-gradient-to-r from-medical-700 to-medical-600 px-6 py-4 text-white">
          <div>
            <h3 className="text-lg font-bold">Digital Token & Receipt</h3>
            <p className="text-xs text-medical-100">Appointment ID: {appointment.appointmentId}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-medical-200 bg-medical-50/70 p-5 sm:flex-row">
            <div className="text-center sm:text-left">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-medical-700">Your Queue Token</span>
              <div className="mt-1 text-4xl font-extrabold tracking-tight text-medical-700">
                {appointment.tokenLabel}
              </div>
              <div className="mt-2">
                <StatusBadge status={appointment.queueStatus} size="sm" />
              </div>
            </div>
            {appointment.qrCodeDataUrl && (
              <div className="flex flex-col items-center">
                <img
                  src={appointment.qrCodeDataUrl}
                  alt="Digital Token QR Code"
                  className="h-28 w-28 rounded-xl border border-medical-200 bg-white p-1.5 shadow-sm"
                />
                <span className="mt-1 text-[10px] font-medium text-slate-500">Scan at Reception</span>
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <Stethoscope className="mt-0.5 h-4 w-4 text-medical-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-500">Doctor</p>
                <p className="font-semibold text-slate-900">{doc?.name || '—'}</p>
                <p className="text-xs text-slate-500">{deptName}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <MapPin className="mt-0.5 h-4 w-4 text-care-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-500">Location & Fee</p>
                <p className="font-semibold text-slate-900">{doc?.roomNumber || 'Check Desk'}</p>
                <p className="text-xs text-slate-500">{formatCurrency(appointment.consultationFee)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <Calendar className="mt-0.5 h-4 w-4 text-medical-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-500">Appointment Date</p>
                <p className="font-semibold text-slate-900">{formatDate(appointment.appointmentDate)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <Clock className="mt-0.5 h-4 w-4 text-care-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-500">Time Slot</p>
                <p className="font-semibold text-slate-900">{formatTime12h(appointment.timeSlot)}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl bg-care-50 px-3.5 py-2.5 text-xs text-care-700">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Token numbers are system-verified and cannot be altered manually.
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2.5">
            <button onClick={handlePrint} className="btn-secondary">
              <Printer className="h-4 w-4" /> Print / PDF
            </button>
            <button onClick={handleDownload} className="btn-primary">
              <Download className="h-4 w-4" /> Download Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
