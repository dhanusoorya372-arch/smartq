const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/authController');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/register', authLimiter, validate(ctrl.registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(ctrl.loginSchema), ctrl.login);
router.post('/forgot-password', authLimiter, validate(ctrl.forgotPasswordSchema), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(ctrl.resetPasswordSchema), ctrl.resetPassword);
router.get('/me', authenticate, ctrl.getMe);
router.patch('/profile', authenticate, validate(ctrl.updateProfileSchema), ctrl.updateProfile);

module.exports = router;
