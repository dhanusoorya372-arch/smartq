const mongoose = require('mongoose');
const { makeId } = require('../utils/idGenerator');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: String,
      unique: true,
      index: true,
      default: () => makeId('APT'),
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    appointmentDate: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    timeSlot: {
      type: String, // HH:mm
      required: true,
    },
    tokenNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    queueStatus: {
      type: String,
      enum: ['Waiting', 'Your Turn', 'In Consultation', 'Completed', 'Skipped', 'Cancelled'],
      default: 'Waiting',
      index: true,
    },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      default: '',
      maxlength: 400,
    },
    skipReason: {
      type: String,
      default: '',
      maxlength: 300,
    },
    cancellationReason: {
      type: String,
      default: '',
      maxlength: 300,
    },
    qrCodeDataUrl: {
      type: String,
      default: '',
    },
    calledAt: { type: Date },
    turnAlertSentAt: { type: Date },
    nextTurnAlertSentAt: { type: Date },
    consultationStartedAt: { type: Date },
    consultationCompletedAt: { type: Date },
    skippedAt: { type: Date },
    cancelledAt: { type: Date },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate active bookings for the same doctor, date, and slot
appointmentSchema.index(
  { doctorId: 1, appointmentDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      queueStatus: { $in: ['Waiting', 'Your Turn', 'In Consultation', 'Completed', 'Skipped'] },
    },
    name: 'unique_active_doctor_slot',
  }
);

// Prevent duplicate token numbers for the same doctor and date
appointmentSchema.index(
  { doctorId: 1, appointmentDate: 1, tokenNumber: 1 },
  {
    unique: true,
    name: 'unique_doctor_daily_token',
  }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
