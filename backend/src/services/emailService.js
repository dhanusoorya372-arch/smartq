const nodemailer = require('nodemailer');
const env = require('../config/env');
const { formatToken } = require('../utils/idGenerator');

let transporter = null;

function getTransporter() {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

async function sendViaBrevo({ to, subject, html, text }) {
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': env.brevo.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: env.brevo.senderName,
          email: env.brevo.senderEmail,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html || `<p>${text || ''}</p>`,
        textContent: text || '',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.warn(`[Email/Brevo] Failed (${res.status}):`, data.message || JSON.stringify(data));
      return { delivered: false, error: data.message || `HTTP ${res.status}` };
    }

    console.log(`[Email/Brevo] Sent to ${to} | Subject: ${subject} | messageId: ${data.messageId || 'ok'}`);
    return { delivered: true, provider: 'brevo', messageId: data.messageId };
  } catch (err) {
    console.warn('[Email/Brevo] Error:', err.message);
    return { delivered: false, error: err.message };
  }
}

async function sendEmail({ to, subject, html, text }) {
  // Prefer Brevo HTTPS API (works on Render Free tier where SMTP ports 465/587 are blocked)
  if (env.brevo.apiKey) {
    return sendViaBrevo({ to, subject, html, text });
  }

  const client = getTransporter();
  if (!client) {
    if (env.isDev) {
      console.log(`[Email Preview] To: ${to} | Subject: ${subject}\n${text || ''}`);
    }
    return { delivered: false, preview: true };
  }

  try {
    const info = await client.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    console.log(`[Email/SMTP] Sent to ${to} | Subject: ${subject}`);
    return { delivered: true, provider: 'smtp', messageId: info.messageId };
  } catch (err) {
    console.warn('[Email] Failed to send email:', err.message);
    return { delivered: false, error: err.message };
  }
}

async function sendBookingConfirmationEmail({ patient, doctor, department, appointment }) {
  const tokenLabel = formatToken(appointment.tokenNumber);
  const subject = `SmartQ Appointment Confirmed — Token ${tokenLabel}`;
  const text = [
    `Hello ${patient.fullName},`,
    `Your hospital appointment is confirmed.`,
    `Appointment ID: ${appointment.appointmentId}`,
    `Token Number: ${tokenLabel}`,
    `Doctor: ${doctor.name} (${doctor.specialization})`,
    `Department: ${department.departmentName}`,
    `Date: ${appointment.appointmentDate}`,
    `Time Slot: ${appointment.timeSlot}`,
    `Room: ${doctor.roomNumber}`,
    `Track your live queue at: ${env.clientUrl}/live-queue?appointmentId=${appointment.appointmentId}`,
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0B63CE;color:#fff;padding:20px 24px;">
        <h2 style="margin:0;">SmartQ Hospital</h2>
        <p style="margin:4px 0 0;opacity:0.9;">Digital Appointment Confirmation</p>
      </div>
      <div style="padding:24px;background:#fff;color:#1e293b;">
        <p>Hello <strong>${patient.fullName}</strong>,</p>
        <p>Your appointment has been booked successfully. Your digital token is:</p>
        <div style="background:#EFF6FF;border:2px dashed #0B63CE;border-radius:10px;padding:16px;text-align:center;margin:16px 0;">
          <div style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:1px;">Digital Token</div>
          <div style="font-size:36px;font-weight:800;color:#0B63CE;">${tokenLabel}</div>
          <div style="font-size:12px;color:#64748b;">Appointment ID: ${appointment.appointmentId}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:6px 0;color:#64748b;">Doctor</td><td style="padding:6px 0;text-align:right;font-weight:600;">${doctor.name}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Department</td><td style="padding:6px 0;text-align:right;font-weight:600;">${department.departmentName}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Date</td><td style="padding:6px 0;text-align:right;font-weight:600;">${appointment.appointmentDate}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Time Slot</td><td style="padding:6px 0;text-align:right;font-weight:600;">${appointment.timeSlot}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Consultation Room</td><td style="padding:6px 0;text-align:right;font-weight:600;">${doctor.roomNumber}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Consultation Fee</td><td style="padding:6px 0;text-align:right;font-weight:600;">₹${appointment.consultationFee}</td></tr>
        </table>
        <div style="margin-top:20px;text-align:center;">
          <a href="${env.clientUrl}/live-queue?appointmentId=${appointment.appointmentId}" style="display:inline-block;background:#16A34A;color:#fff;text-decoration:none;padding:10px 22px;border-radius:8px;font-weight:600;">Track Live Queue</a>
        </div>
      </div>
    </div>
  `;

  return sendEmail({ to: patient.email, subject, html, text });
}

async function sendTurnAlertEmail({ patient, doctor, appointment }) {
  const tokenLabel = formatToken(appointment.tokenNumber);
  return sendEmail({
    to: patient.email,
    subject: `It's Your Turn! Token ${tokenLabel} — ${doctor.name}`,
    text: `Hello ${patient.fullName}, please proceed to ${doctor.roomNumber} for your consultation with ${doctor.name}. Token: ${tokenLabel}.`,
    html: `<p>Hello <strong>${patient.fullName}</strong>,</p><p>Your token <strong>${tokenLabel}</strong> has been called by <strong>${doctor.name}</strong>. Please proceed to <strong>${doctor.roomNumber}</strong>.</p>`,
  });
}

async function sendUpcomingTurnAlertEmail({ patient, doctor, appointment, currentTokenLabel, estimatedWaitMinutes }) {
  const tokenLabel = formatToken(appointment.tokenNumber);
  return sendEmail({
    to: patient.email,
    subject: `Almost Your Turn! 1 Token Away — Token ${tokenLabel}`,
    text: `Hello ${patient.fullName}, only 1 patient is ahead of you for ${doctor.name} (currently serving ${currentTokenLabel}). Please be ready near ${doctor.roomNumber}. Estimated wait: ~${estimatedWaitMinutes} mins. Token: ${tokenLabel}.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;border:1px solid #fde68a;border-radius:12px;overflow:hidden;">
        <div style="background:#D97706;color:#fff;padding:16px 20px;">
          <h3 style="margin:0;">Almost Your Turn — SmartQ Alert</h3>
        </div>
        <div style="padding:20px;background:#fff;color:#1e293b;">
          <p>Hello <strong>${patient.fullName}</strong>,</p>
          <p>Only <strong>1 token</strong> is ahead of your token <strong>${tokenLabel}</strong> (currently serving <strong>${currentTokenLabel}</strong>).</p>
          <p>Please get ready near <strong>${doctor.roomNumber}</strong> for your consultation with <strong>${doctor.name}</strong>.</p>
          <p style="font-size:13px;color:#64748b;">Estimated waiting time: ~${estimatedWaitMinutes} minutes.</p>
          <div style="margin-top:16px;">
            <a href="${env.clientUrl}/live-queue?appointmentId=${appointment.appointmentId}" style="display:inline-block;background:#0B63CE;color:#fff;text-decoration:none;padding:9px 18px;border-radius:8px;font-weight:600;">Track Live Queue</a>
          </div>
        </div>
      </div>
    `,
  });
}

async function sendPasswordResetEmail({ user, resetUrl }) {
  return sendEmail({
    to: user.email,
    subject: 'SmartQ Password Reset Request',
    text: `Hello ${user.fullName}, reset your password using this link (expires in 30 minutes): ${resetUrl}`,
    html: `<p>Hello <strong>${user.fullName}</strong>,</p><p>Click the link below to reset your SmartQ password (valid for 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });
}

module.exports = {
  sendEmail,
  sendBookingConfirmationEmail,
  sendTurnAlertEmail,
  sendUpcomingTurnAlertEmail,
  sendPasswordResetEmail,
};
