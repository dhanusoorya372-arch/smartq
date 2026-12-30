const Department = require('../models/Department');
const Doctor = require('../models/Doctor');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const listDepartments = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'admin';
  const filter = includeInactive ? {} : { isActive: true };
  const departments = await Department.find(filter).sort({ departmentName: 1 });

  const doctorCounts = await Doctor.aggregate([
    { $match: { status: 'active' } },
    { $group: { _id: '$departmentId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(doctorCounts.map((c) => [c._id.toString(), c.count]));

  const data = departments.map((dept) => ({
    ...dept.toJSON(),
    doctorCount: countMap.get(dept._id.toString()) || 0,
  }));

  res.json({ success: true, data });
});

const getDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.findOne({
    $or: [{ departmentId: req.params.id }, ...(req.params.id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: req.params.id }] : [])],
  });
  if (!dept) throw new AppError('Department not found', 404);
  res.json({ success: true, data: dept });
});

module.exports = { listDepartments, getDepartment };
