const { z } = require('zod');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Appointment = require('../models/Appointment');
const { getQueueSnapshot, broadcastQueueState } = require('../services/queueService');
const { getTodayDateString, getDateRangeFromPeriod } = require('../utils/dateUtils');
const { formatToken } = require('../utils/idGenerator');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const departmentSchema = z.object({
  departmentName: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  icon: z.string().trim().max(40).optional(),
  floor: z.string().trim().max(60).optional(),
  isActive: z.boolean().optional(),
});

const createDoctorSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(6).max(128).optional(),
  specialization: z.string().trim().min(2).max(120),
  qualification: z.string().trim().max(120).optional(),
  experienceYears: z.coerce.number().min(0).max(70).optional(),
  departmentId: z.string().min(1),
  consultationDuration: z.coerce.number().int().min(5).max(120).default(10),
  consultationFee: z.coerce.number().min(0),
  roomNumber: z.string().trim().max(40).optional(),
  avatar: z.string().trim().optional(),
  bio: z.string().trim().max(600).optional(),
  status: z.enum(['active', 'inactive', 'on-leave']).optional(),
  availability: z
    .object({
      days: z.array(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])).optional(),
      startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      breakStart: z.string().optional(),
      breakEnd: z.string().optional(),
      maxPatientsPerDay: z.coerce.number().int().min(1).max(200).optional(),
      isAvailableToday: z.boolean().optional(),
    })
    .optional(),
});

const updateDoctorSchema = createDoctorSchema.partial();

const getOverviewStats = asyncHandler(async (_req, res) => {
  const today = getTodayDateString();
  const [
    totalPatients,
    totalDoctors,
    activeDoctors,
    totalAppointments,
    todayAppointments,
    currentlyWaiting,
    completedConsultations,
    cancelledAppointments,
    todayCompleted,
  ] = await Promise.all([
    User.countDocuments({ role: 'patient' }),
    Doctor.countDocuments({}),
    Doctor.countDocuments({ status: 'active' }),
    Appointment.countDocuments({}),
    Appointment.countDocuments({ appointmentDate: today }),
    Appointment.countDocuments({ appointmentDate: today, queueStatus: { $in: ['Waiting', 'Your Turn', 'In Consultation'] } }),
    Appointment.countDocuments({ queueStatus: 'Completed' }),
    Appointment.countDocuments({ queueStatus: 'Cancelled' }),
    Appointment.countDocuments({ appointmentDate: today, queueStatus: 'Completed' }),
  ]);

  res.json({
    success: true,
    data: {
      totalPatients,
      totalDoctors,
      activeDoctors,
      totalAppointments,
      todayAppointments,
      currentlyWaiting,
      completedConsultations,
      todayCompleted,
      cancelledAppointments,
      date: today,
    },
  });
});

// Department CRUD
const createDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.create(req.body);
  res.status(201).json({ success: true, message: 'Department created successfully.', data: dept });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.findOneAndUpdate(
    { $or: [{ departmentId: req.params.id }, ...(req.params.id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: req.params.id }] : [])] },
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!dept) throw new AppError('Department not found.', 404);
  res.json({ success: true, message: 'Department updated successfully.', data: dept });
});

const deleteDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.findOne({
    $or: [{ departmentId: req.params.id }, ...(req.params.id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: req.params.id }] : [])],
  });
  if (!dept) throw new AppError('Department not found.', 404);

  const attachedDoctors = await Doctor.countDocuments({ departmentId: dept._id, status: { $ne: 'inactive' } });
  if (attachedDoctors > 0) {
    throw new AppError(`Cannot delete department while ${attachedDoctors} active doctor(s) belong to it.`, 400);
  }
  await Department.deleteOne({ _id: dept._id });
  res.json({ success: true, message: 'Department deleted successfully.' });
});

// Doctor CRUD
const createDoctor = asyncHandler(async (req, res) => {
  const body = req.body;
  const dept = await Department.findOne({
    $or: [{ departmentId: body.departmentId }, ...(body.departmentId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: body.departmentId }] : [])],
  });
  if (!dept) throw new AppError('Selected department not found.', 404);

  let user = await User.findOne({ email: body.email.toLowerCase() });
  if (user && user.role !== 'doctor') {
    throw new AppError('An account with this email already exists with a different role.', 409);
  }
  if (!user) {
    user = await User.create({
      fullName: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone || '9000000000',
      password: body.password || 'Doctor@123',
      role: 'doctor',
    });
  }

  const doctor = await Doctor.create({
    userId: user._id,
    name: body.name,
    email: body.email.toLowerCase(),
    specialization: body.specialization,
    qualification: body.qualification || 'MBBS, MD',
    experienceYears: body.experienceYears ?? 5,
    departmentId: dept._id,
    consultationDuration: body.consultationDuration || 10,
    consultationFee: body.consultationFee,
    roomNumber: body.roomNumber || 'Room 101',
    avatar: body.avatar || '',
    bio: body.bio || '',
    status: body.status || 'active',
    availability: {
      days: body.availability?.days || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: body.availability?.startTime || '09:00',
      endTime: body.availability?.endTime || '17:00',
      breakStart: body.availability?.breakStart ?? '13:00',
      breakEnd: body.availability?.breakEnd ?? '14:00',
      maxPatientsPerDay: body.availability?.maxPatientsPerDay || 40,
      isAvailableToday: body.availability?.isAvailableToday ?? true,
    },
  });

  const populated = await Doctor.findById(doctor._id).populate('departmentId', 'departmentId departmentName');
  res.status(201).json({
    success: true,
    message: `Doctor ${doctor.name} added successfully. Login email: ${body.email}`,
    data: populated,
  });
});

const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({
    $or: [{ doctorId: req.params.id }, ...(req.params.id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: req.params.id }] : [])],
  });
  if (!doctor) throw new AppError('Doctor not found.', 404);

  const body = req.body;
  if (body.departmentId) {
    const dept = await Department.findOne({
      $or: [{ departmentId: body.departmentId }, ...(body.departmentId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: body.departmentId }] : [])],
    });
    if (!dept) throw new AppError('Department not found.', 404);
    doctor.departmentId = dept._id;
  }

  ['name', 'specialization', 'qualification', 'experienceYears', 'consultationDuration', 'consultationFee', 'roomNumber', 'avatar', 'bio', 'status'].forEach((field) => {
    if (body[field] !== undefined) doctor[field] = body[field];
  });

  if (body.availability) {
    doctor.availability = {
      ...doctor.availability.toObject(),
      ...body.availability,
    };
  }

  await doctor.save();
  await broadcastQueueState(doctor._id, getTodayDateString());

  const populated = await Doctor.findById(doctor._id).populate('departmentId', 'departmentId departmentName');
  res.json({ success: true, message: 'Doctor updated successfully.', data: populated });
});

const deleteDoctor = asyncHandler(async (req, res) => {
  const hardDelete = req.query.permanent === 'true';
  const doctor = await Doctor.findOne({
    $or: [{ doctorId: req.params.id }, ...(req.params.id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: req.params.id }] : [])],
  });
  if (!doctor) throw new AppError('Doctor not found.', 404);

  if (hardDelete) {
    const hasApts = await Appointment.countDocuments({ doctorId: doctor._id });
    if (hasApts > 0) {
      throw new AppError('Cannot permanently delete doctor with existing appointments. Deactivate instead.', 400);
    }
    await Doctor.deleteOne({ _id: doctor._id });
    if (doctor.userId) await User.deleteOne({ _id: doctor.userId });
    return res.json({ success: true, message: 'Doctor permanently deleted.' });
  }

  doctor.status = 'inactive';
  doctor.availability.isAvailableToday = false;
  await doctor.save();
  if (doctor.userId) await User.findByIdAndUpdate(doctor.userId, { isActive: false });
  res.json({ success: true, message: `Doctor ${doctor.name} deactivated successfully.`, data: doctor });
});

// Patients management
const listPatients = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = { role: 'patient' };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }, { userId: regex }];
  }

  const patients = await User.find(filter).sort({ createdAt: -1 });
  const aptCounts = await Appointment.aggregate([
    { $group: { _id: '$patientId', total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, 1, 0] } } } },
  ]);
  const countMap = new Map(aptCounts.map((c) => [c._id.toString(), c]));

  const data = patients.map((p) => {
    const stats = countMap.get(p._id.toString()) || { total: 0, completed: 0 };
    return {
      ...p.toJSON(),
      appointmentCount: stats.total,
      completedVisits: stats.completed,
    };
  });

  res.json({ success: true, data });
});

const togglePatientStatus = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ userId: req.params.id, role: 'patient' });
  if (!patient) throw new AppError('Patient not found.', 404);
  patient.isActive = !patient.isActive;
  await patient.save();
  res.json({
    success: true,
    message: `Patient account ${patient.isActive ? 'activated' : 'deactivated'}.`,
    data: patient.toJSON(),
  });
});

// All appointments
const listAllAppointments = asyncHandler(async (req, res) => {
  const { date, status, doctorId, search } = req.query;
  const filter = {};
  if (date) filter.appointmentDate = date;
  if (status && status !== 'all') filter.queueStatus = status;
  if (doctorId) {
    const doc = await Doctor.findOne({ $or: [{ doctorId }, ...(doctorId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: doctorId }] : [])] });
    if (doc) filter.doctorId = doc._id;
  }

  let appointments = await Appointment.find(filter)
    .populate('patientId', 'userId fullName email phone')
    .populate('doctorId', 'doctorId name specialization roomNumber')
    .populate('departmentId', 'departmentId departmentName')
    .sort({ appointmentDate: -1, tokenNumber: 1 })
    .limit(300);

  if (search) {
    const q = search.toLowerCase();
    appointments = appointments.filter(
      (a) =>
        a.appointmentId.toLowerCase().includes(q) ||
        a.patientId?.fullName?.toLowerCase().includes(q) ||
        a.doctorId?.name?.toLowerCase().includes(q) ||
        formatToken(a.tokenNumber).includes(q)
    );
  }

  res.json({
    success: true,
    data: appointments.map((a) => ({ ...a.toJSON(), tokenLabel: formatToken(a.tokenNumber) })),
  });
});

// Live queues monitor (with patient details for admin)
const listAdminLiveQueues = asyncHandler(async (req, res) => {
  const dateStr = req.query.date || getTodayDateString();
  const doctors = await Doctor.find({ status: { $in: ['active', 'on-leave'] } }).sort({ name: 1 });
  const queues = [];
  for (const doc of doctors) {
    const { snapshot } = await getQueueSnapshot(doc._id, dateStr, { includePatients: true });
    queues.push(snapshot);
  }
  res.json({ success: true, data: queues });
});

// Reports: daily, weekly, monthly
const getReports = asyncHandler(async (req, res) => {
  const period = ['daily', 'weekly', 'monthly'].includes(req.query.period) ? req.query.period : 'daily';
  const { start, end } = getDateRangeFromPeriod(period);

  const matchStage = { appointmentDate: { $gte: start, $lte: end } };

  const [summaryAgg, byDateAgg, byDepartmentAgg, byDoctorAgg] = await Promise.all([
    Appointment.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, 1, 0] } },
          waiting: { $sum: { $cond: [{ $in: ['$queueStatus', ['Waiting', 'Your Turn', 'In Consultation']] }, 1, 0] } },
          skipped: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Skipped'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Cancelled'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, '$consultationFee', 0] } },
          projectedRevenue: { $sum: { $cond: [{ $ne: ['$queueStatus', 'Cancelled'] }, '$consultationFee', 0] } },
        },
      },
    ]),
    Appointment.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$appointmentDate',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Cancelled'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, '$consultationFee', 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Appointment.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'departments',
          localField: 'departmentId',
          foreignField: '_id',
          as: 'department',
        },
      },
      { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$department.departmentName',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Cancelled'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $ne: ['$queueStatus', 'Cancelled'] }, '$consultationFee', 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Appointment.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'doctors',
          localField: 'doctorId',
          foreignField: '_id',
          as: 'doctor',
        },
      },
      { $unwind: { path: '$doctor', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$doctor.name',
          specialization: { $first: '$doctor.specialization' },
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Completed'] }, 1, 0] } },
          skipped: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Skipped'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$queueStatus', 'Cancelled'] }, 1, 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      period,
      range: { start, end },
      summary: summaryAgg[0] || {
        total: 0,
        completed: 0,
        waiting: 0,
        skipped: 0,
        cancelled: 0,
        revenue: 0,
        projectedRevenue: 0,
      },
      byDate: byDateAgg.map((d) => ({ date: d._id, total: d.total, completed: d.completed, cancelled: d.cancelled, revenue: d.revenue })),
      byDepartment: byDepartmentAgg.map((d) => ({
        department: d._id || 'Unknown',
        total: d.total,
        completed: d.completed,
        cancelled: d.cancelled,
        revenue: d.revenue,
      })),
      byDoctor: byDoctorAgg.map((d) => ({
        doctor: d._id || 'Unknown',
        specialization: d.specialization || '',
        total: d.total,
        completed: d.completed,
        skipped: d.skipped,
        cancelled: d.cancelled,
      })),
    },
  });
});

module.exports = {
  departmentSchema,
  createDoctorSchema,
  updateDoctorSchema,
  getOverviewStats,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  listPatients,
  togglePatientStatus,
  listAllAppointments,
  listAdminLiveQueues,
  getReports,
};
