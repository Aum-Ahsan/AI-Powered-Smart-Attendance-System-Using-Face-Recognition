const express = require('express');
const router = express.Router();
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');

// 1. ADD A CLASS SESSION (With Lecturer & Location Overlap Check)
router.post('/add', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });
  const {
    day, startTime, endTime,
    subject, lecturerId, lecturerName,
    faculty, department, year, location // 👈 Added location
  } = req.body;

  try {
    // Helper to convert "10:30" to minutes
    const toMinutes = (timeStr) => {
      const [h, m] = timeStr.split(':').map(Number);
      return h * 60 + m;
    };

    const newStart = toMinutes(startTime);
    const newEnd = toMinutes(endTime);

    // 🛑 CHECK 1: Is the LECTURER Busy?
    const lecturerClasses = await Timetable.find({ lecturerId, day });

    const lecturerConflict = lecturerClasses.some(cls => {
      const existingStart = toMinutes(cls.startTime);
      const existingEnd = toMinutes(cls.endTime);
      return (newStart < existingEnd && newEnd > existingStart);
    });

    if (lecturerConflict) {
      return res.status(400).json({
        msg: `❌ Conflict! ${lecturerName} is busy.`
      });
    }

    // 🛑 CHECK 2: Is the LOCATION Busy?
    const locationClasses = await Timetable.find({ location, day });

    const locationConflict = locationClasses.some(cls => {
      const existingStart = toMinutes(cls.startTime);
      const existingEnd = toMinutes(cls.endTime);
      return (newStart < existingEnd && newEnd > existingStart);
    });

    if (locationConflict) {
      return res.status(400).json({
        msg: `❌ Conflict! Hall ${location} is booked.`
      });
    }

    // ✅ Save new session
    const newSession = new Timetable({
      day, startTime, endTime, subject,
      lecturerId, lecturerName, faculty, department, year, location
    });

    await newSession.save();
    res.json(newSession);

  } catch (err) {
    res.status(500).json({ msg: 'Server Error' });
  }
});

// ... (Keep your existing GET and DELETE routes unchanged) ...
// 2. GET TIMETABLE
router.get('/get', auth, async (req, res) => {
  const { faculty, department, year } = req.query;
  try {
    const schedule = await Timetable.find({ faculty, department, year }).sort({ startTime: 1 });
    res.json(schedule);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// 3. DELETE SESSION
router.delete('/delete/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });
  try { await Timetable.findByIdAndDelete(req.params.id); res.json({ msg: 'Deleted' }); }
  catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// 5. GET LECTURES FOR DATE RANGE (For Leave Application)
router.post('/range', require('../middleware/auth'), async (req, res) => {
  try {
    const { startDate, endDate } = req.body;
    const User = require('../models/User'); // Lazy load or move to top
    const Record = require('../models/Record');

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });

    // Get user's class schedule
    const fullSchedule = await Timetable.find({
      faculty: user.faculty,
      department: user.department,
      year: user.year
    });

    const start = new Date(startDate);
    const end = new Date(endDate);

    // Fetch Attendance Records
    const attendanceRecords = await Record.find({
      student: req.user.id,
      timestamp: { $gte: start, $lte: new Date(end.getTime() + 86400000) }
    });

    const isPresent = (dateStr, subject) => {
      return attendanceRecords.some(r => {
        const rY = r.timestamp.getUTCFullYear();
        const rM = String(r.timestamp.getUTCMonth() + 1).padStart(2, '0');
        const rD = String(r.timestamp.getUTCDate()).padStart(2, '0');
        const rDate = `${rY}-${rM}-${rD}`;
        return rDate === dateStr && r.subject === subject && r.status === 'Present';
      });
    };

    const daysMap = ['Sunday (Special)', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)'];

    // Today for status check
    const todayDate = new Date();
    const todayStr = `${todayDate.getUTCFullYear()}-${String(todayDate.getUTCMonth() + 1).padStart(2, '0')}-${String(todayDate.getUTCDate()).padStart(2, '0')}`;

    const result = [];

    // Loop through dates (UTC safe)
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dayIndex = d.getUTCDay();
      const dayName = daysMap[dayIndex];

      // Format Date string YYYY-MM-DD
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      // Find lectures for this day
      const lectures = fullSchedule.filter(cls => cls.day === dayName);

      if (lectures.length > 0) {
        const lectureData = lectures.map(l => {
          const present = isPresent(dateStr, l.subject);
          let status = 'Future';

          if (dateStr < todayStr) status = present ? 'Present' : 'Absent';
          else if (dateStr === todayStr) status = present ? 'Present' : 'Pending';
          else status = 'Future';

          return {
            subject: l.subject,
            startTime: l.startTime,
            endTime: l.endTime,
            lecturer: l.lecturerName,
            status: status
          };
        });

        result.push({
          date: dateStr,
          day: dayName,
          lectures: lectureData
        });
      }
    }

    res.json({ days: result, totalDays: result.length }); // Return occupied days
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// 4. LECTURER SCHEDULE
router.get('/lecturer/:id', async (req, res) => {
  try {
    const schedule = await Timetable.find({ lecturerId: req.params.id });
    res.json(schedule);
  } catch (err) { res.status(500).send('Server Error'); }
});

module.exports = router;