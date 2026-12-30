const mongoose = require('mongoose');

const tokenCounterSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    queueDate: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

tokenCounterSchema.index({ doctorId: 1, queueDate: 1 }, { unique: true });

module.exports = mongoose.model('TokenCounter', tokenCounterSchema);
