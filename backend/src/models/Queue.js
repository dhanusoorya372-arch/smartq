const mongoose = require('mongoose');
const { makeId } = require('../utils/idGenerator');

const queueSchema = new mongoose.Schema(
  {
    queueId: {
      type: String,
      unique: true,
      index: true,
      default: () => makeId('QUE'),
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    queueDate: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    currentToken: {
      type: Number,
      default: 0,
    },
    nextToken: {
      type: Number,
      default: 0,
    },
    waitingPatients: {
      type: Number,
      default: 0,
    },
    completedPatients: {
      type: Number,
      default: 0,
    },
    skippedPatients: {
      type: Number,
      default: 0,
    },
    cancelledPatients: {
      type: Number,
      default: 0,
    },
    queueStatus: {
      type: String,
      enum: ['Idle', 'Active', 'Paused', 'In Consultation', 'Completed'],
      default: 'Idle',
    },
    lastUpdatedAt: {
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

queueSchema.index({ doctorId: 1, queueDate: 1 }, { unique: true });

module.exports = mongoose.model('Queue', queueSchema);
