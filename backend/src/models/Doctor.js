const mongoose = require('mongoose');
const { makeId } = require('../utils/idGenerator');

const availabilitySchema = new mongoose.Schema(
  {
    days: {
      type: [String],
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    },
    startTime: {
      type: String,
      default: '09:00',
    },
    endTime: {
      type: String,
      default: '17:00',
    },
    breakStart: {
      type: String,
      default: '13:00',
    },
    breakEnd: {
      type: String,
      default: '14:00',
    },
    maxPatientsPerDay: {
      type: Number,
      default: 40,
      min: 1,
      max: 200,
    },
    isAvailableToday: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    doctorId: {
      type: String,
      unique: true,
      index: true,
      default: () => makeId('DOC'),
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
      index: true,
    },
    qualification: {
      type: String,
      default: 'MBBS, MD',
      trim: true,
    },
    experienceYears: {
      type: Number,
      default: 8,
      min: 0,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
      index: true,
    },
    consultationDuration: {
      type: Number,
      default: 10,
      min: 5,
      max: 120,
    },
    availability: {
      type: availabilitySchema,
      default: () => ({}),
    },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: 0,
    },
    roomNumber: {
      type: String,
      default: 'Room 101',
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
      maxlength: 600,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'on-leave'],
      default: 'active',
      index: true,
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

doctorSchema.index({ name: 'text', specialization: 'text', qualification: 'text' });

module.exports = mongoose.model('Doctor', doctorSchema);
