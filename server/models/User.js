const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['student', 'lecturer', 'admin'],
    default: 'student'
  },
  studentId: { type: String, required: true, unique: true }, // Reg No or Lec ID

  // 🎓 NEW FIELDS FOR ACADEMIC DETAILS
  faceImage: { type: String },
  faceEmbedding: { type: [Number] },
  faculty: { type: String },
  department: { type: String },
  course: { type: String }, // Students only
  year: { type: String },   // Students only

  // GPS & Location
  lastKnownLocation: {
    latitude: { type: Number },
    longitude: { type: Number },
    timestamp: { type: Date }
  },

  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },

  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);