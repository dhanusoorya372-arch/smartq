const router = require('express').Router();
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/queueController');

// Public live tracking endpoints (privacy-safe)
router.get('/live', ctrl.getAllLiveQueues);
router.get('/track', ctrl.trackByDoctorAndToken);
router.get('/track/:appointmentId', ctrl.trackByAppointmentId);
router.get('/doctor/:doctorId', optionalAuth, ctrl.getDoctorLiveQueue);

// Authorized queue control endpoints (doctors and admins ONLY)
router.post('/call-next', authenticate, authorize('doctor', 'admin'), validate(ctrl.queueActionSchema), ctrl.handleCallNext);
router.post('/start', authenticate, authorize('doctor', 'admin'), validate(ctrl.queueActionSchema), ctrl.handleStartConsultation);
router.post('/complete', authenticate, authorize('doctor', 'admin'), validate(ctrl.queueActionSchema), ctrl.handleCompleteConsultation);
router.post('/skip', authenticate, authorize('doctor', 'admin'), validate(ctrl.skipSchema), ctrl.handleSkipPatient);
router.post('/recall', authenticate, authorize('doctor', 'admin'), validate(ctrl.queueActionSchema), ctrl.handleRecallPatient);

module.exports = router;
