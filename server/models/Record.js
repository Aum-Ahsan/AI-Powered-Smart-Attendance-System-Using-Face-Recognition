const mongoose = require('mongoose');

const RecordSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['Present', 'Absent', 'Late (Pending)', 'Excused'],
    default: 'Present'
  },
  confidenceScore: {
    type: Number,
    default: 0
  },
  method: {
    type: String,
    enum: ['face', 'gps', 'manual'],
    default: 'manual'
  },
  gpsCoordinates: {
    latitude: { type: Number },
    longitude: { type: Number }
  },
  leaveReference: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Leave'
  }
});

module.exports = mongoose.model('Record', RecordSchema);