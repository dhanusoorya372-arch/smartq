const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/adminController');

// All admin routes are strictly protected for 'admin' role only
router.use(authenticate, authorize('admin'));

router.get('/overview', ctrl.getOverviewStats);
router.get('/reports', ctrl.getReports);
router.get('/queues', ctrl.listAdminLiveQueues);
router.get('/appointments', ctrl.listAllAppointments);
router.get('/patients', ctrl.listPatients);
router.patch('/patients/:id/toggle-status', ctrl.togglePatientStatus);

router.post('/departments', validate(ctrl.departmentSchema), ctrl.createDepartment);
router.patch('/departments/:id', validate(ctrl.departmentSchema.partial()), ctrl.updateDepartment);
router.delete('/departments/:id', ctrl.deleteDepartment);

router.post('/doctors', validate(ctrl.createDoctorSchema), ctrl.createDoctor);
router.patch('/doctors/:id', validate(ctrl.updateDoctorSchema), ctrl.updateDoctor);
router.delete('/doctors/:id', ctrl.deleteDoctor);

module.exports = router;
