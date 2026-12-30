const { z } = require('zod');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const env = require('../config/env');
const { makeId, formatToken } = require('../utils/idGenerator');
const {
  getTodayDateString,
  isValidDateString,
  isPastDate,
  getDayNameFromDateString,
  generateTimeSlots,
  getSlotDateTime,
} = require('../utils/dateUtils');
const {
  generateNextToken,
  createAndEmitNotification,
  broadcastQueueState,
  computePatientMetrics,
} = require('../services/queueService');
const { generateTokenQR } = require('../services/qrService');
const { sendBookingConfirmationEmail } = require('../services/emailService');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const bookAppointmentSchema = z.object({
  doctorId: z.string().min(1, 'Doctor selection is required'),
  appointmentDate: z.string().refine(isValidDateString, 'Invalid appointment date (use YYYY-MM-DD)'),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time slot format (use HH:mm)'),
  reason: z.string().trim().max(400).optional(),
});

const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

async function resolveDoctor(id) {
  const or = [{ doctorId: id }];
  if (/^[0-9a-fA-F]{24}$/.test(id)) or.push({ _id: id });
  return Doctor.findOne({ $or: or }).populate('departmentId');
}

const bookAppointment = asyncHandler(async (req, res) => {
  const { doctorId, appointmentDate, timeSlot, reason } = req.body;

  if (isPastDate(appointmentDate)) {
    throw new AppError('Cannot book an appointment in the past.', 400);
  }

  const doctor = await resolveDoctor(doctorId);
  if (!doctor || doctor.status === 'inactive') {
    throw new AppError('Selected doctor is not available.', 404);
  }
  if (doctor.status === 'on-leave') {
    throw new AppError(`${doctor.name} is currently on leave.`, 400);
  }

  const department = doctor.departmentId;
  if (!department) {
    throw new AppError('Doctor department not configured.', 400);
  }

  const dayName = getDayNameFromDateString(appointmentDate);
  if (!(doctor.availability?.days || []).includes(dayName)) {
    throw new AppError(`${doctor.name} does not consult on ${dayName}s.`, 400);
  }
  if (appointmentDate === getTodayDateString() && doctor.availability?.isAvailableToday === false) {
    throw new AppError(`${doctor.name} is unavailable for consultations today.`, 400);
  }

  const validSlots = generateTimeSlots({
    startTime: doctor.availability?.startTime,
    endTime: doctor.availability?.endTime,
    breakStart: doctor.availability?.breakStart,
    breakEnd: doctor.availability?.breakEnd,
    duration: doctor.consultationDuration,
  });

  if (!validSlots.includes(timeSlot)) {
    throw new AppError('Selected time slot is outside doctor consulting hours.', 400);
  }

  const slotDt = getSlotDateTime(appointmentDate, timeSlot);
  if (appointmentDate === getTodayDateString() && slotDt.getTime() < Date.now() - 10 * 60 * 1000) {
    throw new AppError('This time slot has already passed. Please choose a later slot.', 400);
  }

  // Fast pre-check for duplicate booking (MongoDB unique partial index provides strict guarantee too)
  const existingSlot = await Appointment.findOne({
    doctorId: doctor._id,
    appointmentDate,
    timeSlot,
    queueStatus: { $ne: 'Cancelled' },
  });
  if (existingSlot) {
    throw new AppError('This time slot is already booked. Please choose another slot.', 409);
  }

  // Check daily cap
  const dailyCount = await Appointment.countDocuments({
    doctorId: doctor._id,
    appointmentDate,
    queueStatus: { $ne: 'Cancelled' },
  });
  if (dailyCount >= (doctor.availability?.maxPatientsPerDay || 40)) {
    throw new AppError(`${doctor.name}'s queue is full for ${appointmentDate}. Please pick another date.`, 409);
  }

  // Server-side atomic unique token generation (prevents duplicates & patient manipulation)
  const tokenNumber = await generateNextToken(doctor._id, appointmentDate);
  const appointmentId = makeId('APT');

  const qrCodeDataUrl = await generateTokenQR({
    appointmentId,
    tokenNumber,
    doctorName: doctor.name,
    appointmentDate,
    timeSlot,
  });

  const appointment = await Appointment.create({
    appointmentId,
    patientId: req.user._id,
    doctorId: doctor._id,
    departmentId: department._id,
    appointmentDate,
    timeSlot,
    tokenNumber,
    queueStatus: 'Waiting',
    consultationFee: doctor.consultationFee,
    reason: reason || '',
    qrCodeDataUrl,
  });

  const snapshot = await broadcastQueueState(doctor._id, appointmentDate);

  // Send in-app notification & email confirmation (non-blocking for email)
  await createAndEmitNotification({
    userId: req.user._id,
    title: `Appointment Confirmed — Token ${formatToken(tokenNumber)}`,
    message: `Booked with ${doctor.name} (${department.departmentName}) on ${appointmentDate} at ${timeSlot}.`,
    type: 'booking',
    appointmentId: appointment.appointmentId,
  });

  sendBookingConfirmationEmail({
    patient: req.user,
    doctor,
    department,
    appointment,
  }).catch(() => {});

  const populated = await Appointment.findById(appointment._id)
    .populate('doctorId', 'doctorId name specialization roomNumber consultationDuration avatar')
    .populate('departmentId', 'departmentId departmentName floor')
    .populate('patientId', 'userId fullName email phone');

  res.status(201).json({
    success: true,
    message: `Appointment booked! Your digital token is ${formatToken(tokenNumber)}.`,
    data: {
      appointment: {
        ...populated.toJSON(),
        tokenLabel: formatToken(populated.tokenNumber),
      },
      queueSnapshot: snapshot,
    },
  });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const { scope } = req.query; // 'upcoming' | 'history' | 'all'
  const today = getTodayDateString();
  const filter = { patientId: req.user._id };

  if (scope === 'upcoming') {
    filter.appointmentDate = { $gte: today };
    filter.queueStatus = { $in: ['Waiting', 'Your Turn', 'In Consultation'] };
  } else if (scope === 'history') {
    filter.$or = [
      { appointmentDate: { $lt: today } },
      { queueStatus: { $in: ['Completed', 'Cancelled', 'Skipped'] } },
    ];
  }

  const appointments = await Appointment.find(filter)
    .populate('doctorId', 'doctorId name specialization roomNumber consultationDuration avatar status')
    .populate('departmentId', 'departmentId departmentName floor')
    .sort({ appointmentDate: -1, tokenNumber: 1 });

  // Compute live queue metrics for active appointments
  const cache = new Map();
  const enriched = [];
  for (const apt of appointments) {
    const item = {
      ...apt.toJSON(),
      tokenLabel: formatToken(apt.tokenNumber),
      patientsAhead: 0,
      estimatedWaitMinutes: 0,
      currentToken: 0,
      currentTokenLabel: '—',
    };

    if (apt.doctorId && ['Waiting', 'Your Turn', 'In Consultation'].includes(apt.queueStatus)) {
      const key = `${apt.doctorId._id}:${apt.appointmentDate}`;
      if (!cache.has(key)) {
        const dayApts = await Appointment.find({
          doctorId: apt.doctorId._id,
          appointmentDate: apt.appointmentDate,
        }).sort({ tokenNumber: 1 });
        cache.set(key, dayApts);
      }
      const dayApts = cache.get(key);
      const metrics = computePatientMetrics(dayApts, apt, apt.doctorId.consultationDuration || 10);
      const active = dayApts.find((d) => d.queueStatus === 'In Consultation') || dayApts.find((d) => d.queueStatus === 'Your Turn');
      item.patientsAhead = metrics.patientsAhead;
      item.estimatedWaitMinutes = metrics.estimatedWaitMinutes;
      item.currentToken = active ? active.tokenNumber : 0;
      item.currentTokenLabel = active ? formatToken(active.tokenNumber) : '—';
    }

    enriched.push(item);
  }

  res.json({ success: true, data: enriched });
});

const getAppointmentById = asyncHandler(async (req, res) => {
  const apt = await Appointment.findOne({ appointmentId: req.params.id })
    .populate('doctorId', 'doctorId name specialization roomNumber consultationDuration consultationFee avatar')
    .populate('departmentId', 'departmentId departmentName floor')
    .populate('patientId', 'userId fullName email phone');

  if (!apt) throw new AppError('Appointment not found.', 404);

  const isOwner = req.user.role === 'patient' && apt.patientId._id.toString() === req.user._id.toString();
  const isDoctorOwner = req.user.role === 'doctor' && req.doctor && apt.doctorId._id.toString() === req.doctor._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isDoctorOwner && !isAdmin) {
    throw new AppError('You do not have permission to view this appointment.', 403);
  }

  const dayApts = await Appointment.find({
    doctorId: apt.doctorId._id,
    appointmentDate: apt.appointmentDate,
  }).sort({ tokenNumber: 1 });

  const metrics = computePatientMetrics(dayApts, apt, apt.doctorId.consultationDuration || 10);

  res.json({
    success: true,
    data: {
      ...apt.toJSON(),
      tokenLabel: formatToken(apt.tokenNumber),
      ...metrics,
    },
  });
});

const cancelAppointment = asyncHandler(async (req, res) => {
  const apt = await Appointment.findOne({ appointmentId: req.params.id })
    .populate('doctorId', 'doctorId name roomNumber')
    .populate('patientId', 'fullName email');

  if (!apt) throw new AppError('Appointment not found.', 404);

  const isOwner = req.user.role === 'patient' && apt.patientId._id.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new AppError('You do not have permission to cancel this appointment.', 403);
  }

  if (apt.queueStatus === 'Cancelled') {
    throw new AppError('This appointment is already cancelled.', 400);
  }
  if (apt.queueStatus === 'Completed') {
    throw new AppError('Completed appointments cannot be cancelled.', 400);
  }

  // Hospital cancellation rules for patients
  if (isOwner && !isAdmin) {
    if (apt.queueStatus === 'In Consultation' || apt.queueStatus === 'Your Turn') {
      throw new AppError('You cannot cancel an appointment once your token has been called.', 400);
    }

    const slotDt = getSlotDateTime(apt.appointmentDate, apt.timeSlot);
    const minMinutes = env.cancellationMinMinutesBefore;
    const diffMinutes = (slotDt.getTime() - Date.now()) / 60000;
    if (diffMinutes < minMinutes && apt.appointmentDate === getTodayDateString() && diffMinutes < 0) {
      throw new AppError(`Appointments cannot be cancelled after the scheduled slot time has passed.`, 400);
    }
    if (apt.appointmentDate > getTodayDateString() && diffMinutes < minMinutes) {
      throw new AppError(`Appointments must be cancelled at least ${minMinutes} minutes before the scheduled time.`, 400);
    }
  }

  apt.queueStatus = 'Cancelled';
  apt.cancellationReason = req.body.reason || (isAdmin ? 'Cancelled by administration' : 'Cancelled by patient');
  apt.cancelledAt = new Date();
  await apt.save();

  await broadcastQueueState(apt.doctorId._id, apt.appointmentDate);

  await createAndEmitNotification({
    userId: apt.patientId._id,
    title: `Appointment Cancelled — Token ${formatToken(apt.tokenNumber)}`,
    message: `Your appointment with ${apt.doctorId.name} on ${apt.appointmentDate} at ${apt.timeSlot} has been cancelled.`,
    type: 'cancelled',
    appointmentId: apt.appointmentId,
  });

  res.json({
    success: true,
    message: 'Appointment cancelled successfully and time slot released.',
    data: {
      appointmentId: apt.appointmentId,
      queueStatus: apt.queueStatus,
      cancelledAt: apt.cancelledAt,
    },
  });
});

module.exports = {
  bookAppointmentSchema,
  cancelAppointmentSchema,
  bookAppointment,
  getMyAppointments,
  getAppointmentById,
  cancelAppointment,
};
