const router = require('express').Router();
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/doctorController');

// Doctor-only dashboard endpoints (must be defined before /:id)
router.get('/me/dashboard', authenticate, authorize('doctor'), ctrl.getMyDoctorDashboard);
router.patch('/me/availability', authenticate, authorize('doctor'), validate(ctrl.updateAvailabilitySchema), ctrl.updateMyAvailability);

// Public doctor directory & slots
router.get('/', optionalAuth, ctrl.listDoctors);
router.get('/:id', optionalAuth, ctrl.getDoctor);
router.get('/:id/slots', ctrl.getDoctorSlots);

module.exports = router;
