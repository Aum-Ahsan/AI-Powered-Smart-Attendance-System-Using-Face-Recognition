const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

// 👇 IMPORT THE CRON JOB
const setupAbsentMarker = require('./cron/markAbsent');

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// --- ROUTES ---
app.use('/api/auth', require('./routes/auth'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/timetable', require('./routes/timetable'));
app.use('/api/leave', require('./routes/leave'));
app.use('/api/guardian', require('./routes/guardian'));

// Serve uploaded images
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.send('Smart Attendance API is Running!');
});

// 👇 START THE CRON JOBS (Runs in background)
setupAbsentMarker();
require('./cron/notifications');

// --- DATABASE ---
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart-attendance';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log('🕒 Auto-Absent Scheduler is active.');
    });
  })
  .catch((err) => {
    console.error('❌ Database connection error:', err);
  });