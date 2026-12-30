const { z } = require('zod');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const {
  getQueueSnapshot,
  computePatientMetrics,
  callNextPatient,
  startConsultation,
  completeConsultation,
  skipPatient,
  recallSkippedPatient,
} = require('../services/queueService');
const { getTodayDateString, isValidDateString } = require('../utils/dateUtils');
const { formatToken } = require('../utils/idGenerator');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const skipSchema = z.object({
  appointmentId: z.string().min(1),
  reason: z.string().trim().min(3, 'Please provide a reason for skipping this patient').max(300),
  date: z.string().refine(isValidDateString).optional(),
});

const queueActionSchema = z.object({
  doctorId: z.string().optional(),
  appointmentId: z.string().optional(),
  date: z.string().refine(isValidDateString).optional(),
});

async function resolveTargetDoctor(req, requestedDoctorId) {
  if (req.user.role === 'doctor') {
    if (!req.doctor) throw new AppError('Doctor profile not found for this account.', 404);
    if (requestedDoctorId && requestedDoctorId !== req.doctor.doctorId && requestedDoctorId !== req.doctor._id.toString()) {
      throw new AppError('Doctors can only manage their own queue.', 403);
    }
    return req.doctor;
  }

  if (req.user.role === 'admin') {
    if (!requestedDoctorId) throw new AppError('doctorId is required for admin queue actions.', 400);
    const or = [{ doctorId: requestedDoctorId }];
    if (/^[0-9a-fA-F]{24}$/.test(requestedDoctorId)) or.push({ _id: requestedDoctorId });
    const doc = await Doctor.findOne({ $or: or });
    if (!doc) throw new AppError('Doctor not found.', 404);
    return doc;
  }

  throw new AppError('Only authorized doctors or administrators can control queue progression.', 403);
}

// Public / Patient: list live queues overview for today (or specified date)
const getAllLiveQueues = asyncHandler(async (req, res) => {
  const dateStr = req.query.date || getTodayDateString();
  if (!isValidDateString(dateStr)) throw new AppError('Invalid date format.', 400);

  const doctors = await Doctor.find({ status: { $in: ['active', 'on-leave'] } }).sort({ name: 1 });
  const snapshots = [];
  for (const doc of doctors) {
    const { snapshot } = await getQueueSnapshot(doc._id, dateStr, { includePatients: false });
    snapshots.push(snapshot);
  }

  res.json({ success: true, data: snapshots });
});

// Public / Patient: live queue for a specific doctor
const getDoctorLiveQueue = asyncHandler(async (req, res) => {
  const id = req.params.doctorId;
  const dateStr = req.query.date || getTodayDateString();
  if (!isValidDateString(dateStr)) throw new AppError('Invalid date format.', 400);

  const or = [{ doctorId: id }];
  if (/^[0-9a-fA-F]{24}$/.test(id)) or.push({ _id: id });
  const doctor = await Doctor.findOne({ $or: or });
  if (!doctor) throw new AppError('Doctor not found.', 404);

  const canSeePatients =
    req.user &&
    (req.user.role === 'admin' ||
      (req.user.role === 'doctor' && req.doctor && req.doctor._id.toString() === doctor._id.toString()));

  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: canSeePatients });
  res.json({ success: true, data: snapshot });
});

// Public / Patient: track specific appointment/token live (privacy-safe: masks patient contact info for unauthenticated callers)
const trackByAppointmentId = asyncHandler(async (req, res) => {
  const { appointmentId } = req.params;
  const apt = await Appointment.findOne({ appointmentId: appointmentId.trim().toUpperCase() })
    .populate('doctorId', 'doctorId name specialization roomNumber consultationDuration avatar status')
    .populate('departmentId', 'departmentId departmentName floor');

  if (!apt) {
    throw new AppError('No appointment found with that Appointment ID.', 404);
  }

  const { snapshot, appointments, duration } = await getQueueSnapshot(apt.doctorId._id, apt.appointmentDate, {
    includePatients: false,
  });
  const metrics = computePatientMetrics(appointments, apt, duration);

  res.json({
    success: true,
    data: {
      appointmentId: apt.appointmentId,
      tokenNumber: apt.tokenNumber,
      tokenLabel: formatToken(apt.tokenNumber),
      appointmentDate: apt.appointmentDate,
      timeSlot: apt.timeSlot,
      queueStatus: apt.queueStatus,
      skipReason: apt.skipReason,
      cancellationReason: apt.cancellationReason,
      patientsAhead: metrics.patientsAhead,
      estimatedWaitMinutes: metrics.estimatedWaitMinutes,
      currentToken: snapshot.currentToken,
      currentTokenLabel: snapshot.currentTokenLabel,
      nextToken: snapshot.nextToken,
      nextTokenLabel: snapshot.nextTokenLabel,
      waitingPatients: snapshot.waitingPatients,
      completedPatients: snapshot.completedPatients,
      activeStatus: snapshot.activeStatus,
      queueStatusSummary: snapshot.queueStatus,
      doctor: snapshot.doctor,
      waitingTokens: snapshot.waitingTokens,
      lastUpdatedAt: snapshot.lastUpdatedAt,
    },
  });
});

// Track by doctor + tokenNumber + optional date
const trackByDoctorAndToken = asyncHandler(async (req, res) => {
  const { doctorId, tokenNumber, date } = req.query;
  if (!doctorId || !tokenNumber) {
    throw new AppError('doctorId and tokenNumber are required.', 400);
  }
  const dateStr = date || getTodayDateString();
  const parsedToken = parseInt(String(tokenNumber).replace(/\D/g, ''), 10);
  if (!parsedToken || parsedToken < 1) throw new AppError('Invalid token number.', 400);

  const or = [{ doctorId }];
  if (/^[0-9a-fA-F]{24}$/.test(doctorId)) or.push({ _id: doctorId });
  const doctor = await Doctor.findOne({ $or: or });
  if (!doctor) throw new AppError('Doctor not found.', 404);

  const apt = await Appointment.findOne({
    doctorId: doctor._id,
    appointmentDate: dateStr,
    tokenNumber: parsedToken,
  });
  if (!apt) {
    throw new AppError(`Token ${formatToken(parsedToken)} was not found for ${doctor.name} on ${dateStr}.`, 404);
  }

  req.params.appointmentId = apt.appointmentId;
  return trackByAppointmentId(req, res);
});

const handleCallNext = asyncHandler(async (req, res) => {
  const doctor = await resolveTargetDoctor(req, req.body.doctorId);
  const dateStr = req.body.date || getTodayDateString();
  const result = await callNextPatient(doctor._id, dateStr);
  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: true });
  res.json({
    success: true,
    message: `Called Token ${formatToken(result.called.tokenNumber)}.`,
    data: { calledToken: result.called.tokenNumber, calledAppointmentId: result.called.appointmentId, queue: snapshot },
  });
});

const handleStartConsultation = asyncHandler(async (req, res) => {
  const doctor = await resolveTargetDoctor(req, req.body.doctorId);
  const dateStr = req.body.date || getTodayDateString();
  const result = await startConsultation(doctor._id, dateStr, req.body.appointmentId || null);
  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: true });
  res.json({
    success: true,
    message: `Consultation started for Token ${formatToken(result.appointment.tokenNumber)}.`,
    data: { appointmentId: result.appointment.appointmentId, queue: snapshot },
  });
});

const handleCompleteConsultation = asyncHandler(async (req, res) => {
  const doctor = await resolveTargetDoctor(req, req.body.doctorId);
  const dateStr = req.body.date || getTodayDateString();
  const result = await completeConsultation(doctor._id, dateStr, req.body.appointmentId || null);
  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: true });
  const msg = result.nextCalled
    ? `Completed Token ${formatToken(result.completed.tokenNumber)}. Automatically called Token ${formatToken(result.nextCalled.tokenNumber)}.`
    : `Completed Token ${formatToken(result.completed.tokenNumber)}. No more waiting patients.`;
  res.json({
    success: true,
    message: msg,
    data: {
      completedAppointmentId: result.completed.appointmentId,
      nextCalledAppointmentId: result.nextCalled?.appointmentId || null,
      queue: snapshot,
    },
  });
});

const handleSkipPatient = asyncHandler(async (req, res) => {
  const doctor = await resolveTargetDoctor(req, req.body.doctorId);
  const dateStr = req.body.date || getTodayDateString();
  const result = await skipPatient(doctor._id, dateStr, req.body.appointmentId, req.body.reason);
  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: true });
  const msg = result.nextCalled
    ? `Skipped Token ${formatToken(result.skipped.tokenNumber)}. Automatically called Token ${formatToken(result.nextCalled.tokenNumber)}.`
    : `Skipped Token ${formatToken(result.skipped.tokenNumber)}.`;
  res.json({
    success: true,
    message: msg,
    data: { skippedAppointmentId: result.skipped.appointmentId, queue: snapshot },
  });
});

const handleRecallPatient = asyncHandler(async (req, res) => {
  const doctor = await resolveTargetDoctor(req, req.body.doctorId);
  const dateStr = req.body.date || getTodayDateString();
  const result = await recallSkippedPatient(doctor._id, dateStr, req.body.appointmentId);
  const { snapshot } = await getQueueSnapshot(doctor._id, dateStr, { includePatients: true });
  res.json({
    success: true,
    message: `Token ${formatToken(result.recalled.tokenNumber)} placed back in waiting queue.`,
    data: { queue: snapshot },
  });
});

module.exports = {
  skipSchema,
  queueActionSchema,
  getAllLiveQueues,
  getDoctorLiveQueue,
  trackByAppointmentId,
  trackByDoctorAndToken,
  handleCallNext,
  handleStartConsultation,
  handleCompleteConsultation,
  handleSkipPatient,
  handleRecallPatient,
};
