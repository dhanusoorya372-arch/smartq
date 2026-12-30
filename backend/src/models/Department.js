const mongoose = require('mongoose');
const { makeId } = require('../utils/idGenerator');

const departmentSchema = new mongoose.Schema(
  {
    departmentId: {
      type: String,
      unique: true,
      index: true,
      default: () => makeId('DEP'),
    },
    departmentName: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 500,
    },
    icon: {
      type: String,
      default: 'Stethoscope',
    },
    floor: {
      type: String,
      default: 'Ground Floor',
    },
    isActive: {
      type: Boolean,
      default: true,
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

module.exports = mongoose.model('Department', departmentSchema);
