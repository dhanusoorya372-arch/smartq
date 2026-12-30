const crypto = require('crypto');
const { z } = require('zod');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const env = require('../config/env');
const { signToken } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { sendPasswordResetEmail } = require('../services/emailService');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please provide a valid email address'),
  phone: z.string().trim().min(7, 'Please provide a valid mobile number').max(20),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
});

const register = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Always create public registrations as 'patient'
  const user = await User.create({
    fullName,
    email: email.toLowerCase(),
    phone,
    password,
    role: 'patient',
  });

  const token = signToken(user);
  res.status(201).json({
    success: true,
    message: 'Registration successful! Welcome to SmartQ.',
    data: { token, user: user.toJSON() },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact hospital administration.', 403);
  }

  const token = signToken(user);
  let doctorProfile = null;
  if (user.role === 'doctor') {
    doctorProfile = await Doctor.findOne({ userId: user._id }).populate('departmentId', 'departmentName departmentId');
  }

  res.json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: user.toJSON(),
      doctor: doctorProfile,
    },
  });
});

const getMe = asyncHandler(async (req, res) => {
  let doctorProfile = null;
  if (req.user.role === 'doctor') {
    doctorProfile = await Doctor.findOne({ userId: req.user._id }).populate('departmentId', 'departmentName departmentId');
  }
  res.json({
    success: true,
    data: {
      user: req.user.toJSON(),
      doctor: doctorProfile,
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.body;
  if (fullName !== undefined) req.user.fullName = fullName;
  if (phone !== undefined) req.user.phone = phone;
  await req.user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user: req.user.toJSON() },
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    // Avoid user enumeration in response
    return res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  const mailResult = await sendPasswordResetEmail({ user, resetUrl });

  res.json({
    success: true,
    message: 'If an account exists with this email, a password reset link has been sent.',
    ...(env.isDev && mailResult.preview ? { devResetUrl: resetUrl, devToken: rawToken } : {}),
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires +password');

  if (!user) {
    throw new AppError('Reset link is invalid or has expired.', 400);
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({
    success: true,
    message: 'Password has been reset successfully. You can now log in.',
  });
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  register,
  login,
  getMe,
  updateProfile,
  forgotPassword,
  resetPassword,
};
