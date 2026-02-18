const mongoose = require('mongoose');

const TimetableSchema = new mongoose.Schema({
  // Who is this class for?
  faculty: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, required: true },

  // When is it?
  day: { 
    type: String, 
    // ⚠️ CRITICAL UPDATE: Added Saturday & Sunday options here
    enum: [
      'Monday', 
      'Tuesday', 
      'Wednesday', 
      'Thursday', 
      'Friday', 
      'Saturday (Special)', 
      'Sunday (Special)'
    ],
    required: true 
  },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },

  // What is it?
  subject: { type: String, required: true },
  
  // Who is teaching?
  lecturerName: { type: String, required: true }, 
  lecturerId: { type: String } ,
  location: { type: String, required: true }
});

module.exports = mongoose.model('Timetable', TimetableSchema);