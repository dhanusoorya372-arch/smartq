const { z } = require('zod');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Appointment = require('../models/Appointment');
const { getQueueSnapshot } = require('../services/queueService');
const {
  getTodayDateString,
  isValidDateString,
  getDayNameFromDateString,
  isPastDate,
  generateTimeSlots,
  getSlotDateTime,
} = require('../utils/dateUtils');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const updateAvailabilitySchema = z.object({
  days: z
    .array(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']))
    .min(1)
    .optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  breakStart: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal('')).optional(),
  breakEnd: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal('')).optional(),
  consultationDuration: z.number().int().min(5).max(120).optional(),
  isAvailableToday: z.boolean().optional(),
  status: z.enum(['active', 'on-leave']).optional(),
});

async function findDoctorByParam(id) {
  const or = [{ doctorId: id }];
  if (/^[0-9a-fA-F]{24}$/.test(id)) or.push({ _id: id });
  return Doctor.findOne({ $or: or }).populate('departmentId', 'departmentId departmentName description floor icon');
}

const listDoctors = asyncHandler(async (req, res) => {
  const { search, department, specialization, status } = req.query;
  const filter = {};

  if (status && req.user?.role === 'admin') {
    filter.status = status;
  } else if (req.query.includeAll === 'true' && req.user?.role === 'admin') {
    // show all
  } else {
    filter.status = { $in: ['active', 'on-leave'] };
  }

  if (department) {
    const dept = await Department.findOne({
      $or: [
        { departmentId: department },
        ...(department.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: department }] : []),
        { departmentName: new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      ],
    });
    if (dept) {
      filter.departmentId = dept._id;
    } else {
      return res.json({ success: true, data: [] });
    }
  }

  if (specialization) {
    filter.specialization = new RegExp(specialization.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { specialization: regex }, { qualification: regex }];
  }

  const doctors = await Doctor.find(filter)
    .populate('departmentId', 'departmentId departmentName floor icon')
    .sort({ name: 1 });

  const today = getTodayDateString();
  const activeStats = await Appointment.aggregate([
    {
      $match: {
        appointmentDate: today,
        queueStatus: { $in: ['Waiting', 'Your Turn', 'In Consultation'] },
      },
    },
    { $group: { _id: '$doctorId', waitingCount: { $sum: 1 } } },
  ]);
  const waitMap = new Map(activeStats.map((s) => [s._id.toString(), s.waitingCount]));

  const data = doctors.map((doc) => ({
    ...doc.toJSON(),
    todayActiveCount: waitMap.get(doc._id.toString()) || 0,
  }));

  res.json({ success: true, data });
});

const getDoctor = asyncHandler(async (req, res) => {
  const doctor = await findDoctorByParam(req.params.id);
  if (!doctor) throw new AppError('Doctor not found', 404);
  res.json({ success: true, data: doctor });
});

const getDoctorSlots = asyncHandler(async (req, res) => {
  const doctor = await findDoctorByParam(req.params.id);
  if (!doctor) throw new AppError('Doctor not found', 404);
  if (doctor.status === 'inactive') throw new AppError('This doctor is currently inactive.', 400);

  const dateStr = req.query.date || getTodayDateString();
  if (!isValidDateString(dateStr)) {
    throw new AppError('Invalid date format. Use YYYY-MM-DD.', 400);
  }
  if (isPastDate(dateStr)) {
    return res.json({
      success: true,
      data: { date: dateStr, dayName: getDayNameFromDateString(dateStr), isWorkingDay: false, reason: 'Past date selected.', slots: [] },
    });
  }

  const dayName = getDayNameFromDateString(dateStr);
  const avail = doctor.availability || {};
  const isWorkingDay = (avail.days || []).includes(dayName);

  if (!isWorkingDay) {
    return res.json({
      success: true,
      data: {
        date: dateStr,
        dayName,
        isWorkingDay: false,
        reason: `${doctor.name} does not consult on ${dayName}s.`,
        slots: [],
      },
    });
  }

  if (doctor.status === 'on-leave' || (dateStr === getTodayDateString() && avail.isAvailableToday === false)) {
    return res.json({
      success: true,
      data: {
        date: dateStr,
        dayName,
        isWorkingDay: false,
        reason: `${doctor.name} is currently unavailable on ${dateStr}.`,
        slots: [],
      },
    });
  }

  const allSlots = generateTimeSlots({
    startTime: avail.startTime,
    endTime: avail.endTime,
    breakStart: avail.breakStart,
    breakEnd: avail.breakEnd,
    duration: doctor.consultationDuration,
  });

  const bookedAppointments = await Appointment.find({
    doctorId: doctor._id,
    appointmentDate: dateStr,
    queueStatus: { $ne: 'Cancelled' },
  }).select('timeSlot queueStatus');

  const bookedSet = new Set(bookedAppointments.map((a) => a.timeSlot));
  const now = new Date();
  const isToday = dateStr === getTodayDateString();

  const slots = allSlots.map((time) => {
    const slotDt = getSlotDateTime(dateStr, time);
    const isPastSlot = isToday && slotDt.getTime() < now.getTime() - 10 * 60 * 1000;
    const isBooked = bookedSet.has(time);
    return {
      time,
      available: !isBooked && !isPastSlot,
      status: isBooked ? 'booked' : isPastSlot ? 'past' : 'available',
    };
  });

  res.json({
    success: true,
    data: {
      date: dateStr,
      dayName,
      isWorkingDay: true,
      consultationDuration: doctor.consultationDuration,
      bookedCount: bookedAppointments.length,
      maxPatientsPerDay: avail.maxPatientsPerDay || 40,
      slots,
    },
  });
});

// Doctor Dashboard: get own profile + today's appointments + queue snapshot
const getMyDoctorDashboard = asyncHandler(async (req, res) => {
  if (!req.doctor) {
    throw new AppError('No doctor profile linked to this account.', 404);
  }
  const dateStr = req.query.date || getTodayDateString();
  if (!isValidDateString(dateStr)) {
    throw new AppError('Invalid date format. Use YYYY-MM-DD.', 400);
  }

  const { snapshot } = await getQueueSnapshot(req.doctor._id, dateStr, { includePatients: true });
  res.json({
    success: true,
    data: snapshot,
  });
});

const updateMyAvailability = asyncHandler(async (req, res) => {
  if (!req.doctor) {
    throw new AppError('No doctor profile linked to this account.', 404);
  }
  const payload = req.body;
  const doctor = await Doctor.findById(req.doctor._id);

  if (payload.days) doctor.availability.days = payload.days;
  if (payload.startTime) doctor.availability.startTime = payload.startTime;
  if (payload.endTime) doctor.availability.endTime = payload.endTime;
  if (payload.breakStart !== undefined) doctor.availability.breakStart = payload.breakStart;
  if (payload.breakEnd !== undefined) doctor.availability.breakEnd = payload.breakEnd;
  if (payload.isAvailableToday !== undefined) doctor.availability.isAvailableToday = payload.isAvailableToday;
  if (payload.consultationDuration !== undefined) doctor.consultationDuration = payload.consultationDuration;
  if (payload.status) doctor.status = payload.status;

  await doctor.save();
  const { broadcastQueueState } = require('../services/queueService');
  await broadcastQueueState(doctor._id, getTodayDateString());

  res.json({
    success: true,
    message: 'Availability updated successfully.',
    data: doctor,
  });
});

module.exports = {
  updateAvailabilitySchema,
  listDoctors,
  getDoctor,
  getDoctorSlots,
  getMyDoctorDashboard,
  updateMyAvailability,
};
