const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/appointmentController');

router.post('/', authenticate, authorize('patient'), validate(ctrl.bookAppointmentSchema), ctrl.bookAppointment);
router.get('/my', authenticate, authorize('patient'), ctrl.getMyAppointments);
router.get('/:id', authenticate, ctrl.getAppointmentById);
router.patch('/:id/cancel', authenticate, validate(ctrl.cancelAppointmentSchema), ctrl.cancelAppointment);

module.exports = router;
