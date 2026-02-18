const express = require('express');
const router = express.Router();
const Record = require('../models/Record');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const { verifyFace } = require('../utils/aiService');
const { isWithinCampus } = require('../utils/gpsValidator');
const { awardPoints, POINTS } = require('../utils/gamificationHelper');
const auth = require('../middleware/auth');

// -------------------- STUDENT LEVELS --------------------
router.get('/student-levels', auth, async (req, res) => {
  try {
    const levels = await Record.aggregate([
      { $match: { student: { $ne: null }, subject: { $exists: true, $ne: "" } } },
      {
        $group: {
          _id: { student: "$student", subject: "$subject" },
          presentCount: { $sum: { $cond: [{ $in: ["$status", ["Present", "Excused"]] }, 1, 0] } },
          totalEntries: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: "$_id.student",
          subjects: {
            $push: {
              name: "$_id.subject",
              presentCount: "$presentCount",
              totalEntries: "$totalEntries",
              percentage: {
                $multiply: [
                  { $divide: ["$presentCount", { $cond: [{ $eq: ["$totalEntries", 0] }, 1, "$totalEntries"] }] },
                  100
                ]
              }
            }
          },
          overallPresent: { $sum: "$presentCount" },
          overallTotal: { $sum: "$totalEntries" }
        }
      },
      // Ensure _id is an ObjectId for the lookup
      {
        $addFields: {
          studentObjId: { $toObjectId: "$_id" }
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "studentObjId",
          foreignField: "_id",
          as: "studentInfo"
        }
      },
      { $unwind: "$studentInfo" },
      {
        $project: {
          _id: 1,
          name: "$studentInfo.name",
          studentId: "$studentInfo.studentId",
          faculty: "$studentInfo.faculty",
          department: "$studentInfo.department",
          year: "$studentInfo.year",
          subjects: 1,
          overallPresent: 1,
          overallTotal: 1,
          overallPercentage: {
            $multiply: [
              { $divide: ["$overallPresent", { $cond: [{ $eq: ["$overallTotal", 0] }, 1, "$overallTotal"] }] },
              100
            ]
          }
        }
      },
      { $sort: { overallPercentage: -1 } }
    ]);
    res.json(levels);
  } catch (err) {
    console.error("Aggregation Error:", err);
    res.status(500).json({ msg: 'Database Aggregate Error', error: err.message });
  }
});

// -------------------- LATEST RECORDS --------------------
router.get('/latest', auth, async (req, res) => {
  try {
    const records = await Record.find().sort({ timestamp: -1 }).limit(10)
      .populate('student', ['name', 'studentId', 'faculty', 'department']);
    res.json(records);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// -------------------- STATS --------------------
router.get('/stats', auth, async (req, res) => {
  try {
    const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const stats = await Record.aggregate([
      { $match: { timestamp: { $gte: sevenDaysAgo } } },
      { $group: { _id: { date: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } }, status: "$status" }, count: { $sum: 1 } } },
      { $sort: { "_id.date": 1 } }
    ]);
    res.json(stats);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// -------------------- MARK FACE ATTENDANCE --------------------
router.post('/mark-face', auth, async (req, res) => {
  try {
    const { imageBase64, subject, latitude, longitude } = req.body;

    if (!imageBase64 || !subject) {
      return res.status(400).json({ msg: 'Image and subject required' });
    }

    const student = await User.findById(req.user.id);
    if (!student || !student.faceEmbedding || student.faceEmbedding.length === 0) {
      return res.status(400).json({ msg: 'Face not registered. Please register your face first.' });
    }

    const campusLat = parseFloat(process.env.CAMPUS_LATITUDE || '0');
    const campusLon = parseFloat(process.env.CAMPUS_LONGITUDE || '0');
    const campusRadius = parseFloat(process.env.CAMPUS_RADIUS_METERS || '500');

    if (latitude && longitude) {
      const withinCampus = isWithinCampus(latitude, longitude, campusLat, campusLon, campusRadius);
      if (!withinCampus) {
        return res.status(403).json({ msg: 'You are outside campus boundaries' });
      }
    }

    const verificationResult = await verifyFace(imageBase64, student.faceEmbedding);

    if (!verificationResult.success || !verificationResult.matched) {
      return res.status(401).json({ msg: verificationResult.message || 'Face verification failed' });
    }

    if (verificationResult.confidence < 0.85) {
      return res.status(401).json({ msg: `Low confidence: ${(verificationResult.confidence * 100).toFixed(2)}%` });
    }

    // Check today's timetable
    const now = new Date();
    let dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
    if (dayName === 'Saturday') dayName = 'Saturday (Special)';
    if (dayName === 'Sunday') dayName = 'Sunday (Special)';

    const classSession = await Timetable.findOne({
      subject: subject,
      day: dayName,
      faculty: student.faculty,
      department: student.department,
      year: student.year
    });

    if (!classSession) {
      return res.status(404).json({ msg: 'No class scheduled for this subject right now.' });
    }

    const [startHour, startMin] = classSession.startTime.split(':').map(Number);
    const [endHour, endMin] = classSession.endTime.split(':').map(Number);

    const classStartTime = new Date(); classStartTime.setHours(startHour, startMin, 0, 0);
    const classEndTime = new Date(); classEndTime.setHours(endHour, endMin, 0, 0);

    const earlyArrivalWindow = new Date(classStartTime.getTime() - 30 * 60000); // 30 minutes early

    if (now > classEndTime) return res.status(400).json({ msg: 'Lecture is finished. Attendance closed.' });
    if (now < earlyArrivalWindow) return res.status(400).json({ msg: 'Class is too far in future. Please wait for early arrival window (30m).' });

    const lateThreshold = new Date(classStartTime.getTime() + 15 * 60000);
    let attendanceStatus = now > lateThreshold ? 'Late (Pending)' : 'Present';

    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);

    const existingRecord = await Record.findOne({
      student: req.user.id,
      subject: subject,
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    if (existingRecord) return res.status(400).json({ msg: 'Attendance already marked for today!' });

    const newRecord = new Record({
      student: req.user.id,
      subject: subject,
      status: attendanceStatus,
      confidenceScore: verificationResult.confidence * 100,
      method: 'face',
      gpsCoordinates: latitude && longitude ? { latitude, longitude } : undefined
    });

    await newRecord.save();

    if (attendanceStatus === 'Present') {
      await awardPoints(req.user.id, POINTS.ATTENDANCE);
    }

    res.json({
      msg: attendanceStatus === 'Late (Pending)' ? 'Marked Late. Waiting for Lecturer Approval.' : 'Attendance Marked Successfully',
      record: newRecord,
      status: attendanceStatus === 'Late (Pending)' ? 'late' : 'present',
      pointsEarned: attendanceStatus === 'Present' ? POINTS.ATTENDANCE : 0
    });

  } catch (err) {
    console.error('Face attendance error:', err.message);
    res.status(500).json({ msg: err.message || 'Server Error' });
  }
});

// @route   POST /api/attendance/mark
// @desc    Used for biometric/scanner devices or testing - with full validation
router.post('/mark', async (req, res) => {
  const { studentId, subject, confidence } = req.body;
  try {
    const student = await User.findById(studentId);
    if (!student) return res.status(404).json({ msg: 'Student not found' });

    const now = new Date();
    let dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
    if (dayName === 'Saturday') dayName = 'Saturday (Special)';
    if (dayName === 'Sunday') dayName = 'Sunday (Special)';

    const classSession = await Timetable.findOne({
      subject,
      day: dayName,
      faculty: student.faculty,
      department: student.department,
      year: student.year
    });
    if (!classSession) return res.status(404).json({ msg: 'No class scheduled right now.' });

    const [startHour, startMin] = classSession.startTime.split(':').map(Number);
    const [endHour, endMin] = classSession.endTime.split(':').map(Number);
    const classStartTime = new Date(); classStartTime.setHours(startHour, startMin, 0, 0);
    const classEndTime = new Date(); classEndTime.setHours(endHour, endMin, 0, 0);

    const earlyArrivalWindow = new Date(classStartTime.getTime() - 30 * 60000);

    if (now > classEndTime) return res.status(400).json({ msg: 'Lecture ended.' });
    if (now < earlyArrivalWindow) return res.status(400).json({ msg: 'Class not started yet (30m grace period).' });

    const lateThreshold = new Date(classStartTime.getTime() + 15 * 60000);
    let status = now > lateThreshold ? 'Late (Pending)' : 'Present';

    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
    const exists = await Record.findOne({ student: studentId, subject, timestamp: { $gte: startOfDay, $lte: endOfDay } });
    if (exists) return res.status(400).json({ msg: 'Already marked today.' });

    const record = new Record({ student: studentId, subject, status, confidenceScore: confidence });
    await record.save();
    res.json({ msg: 'Attendance Saved', record });
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// @route   PUT /api/attendance/update-status/:id
router.put('/update-status/:id', auth, async (req, res) => {
  try {
    const record = await Record.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    res.json(record);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

// @route   POST /api/attendance/manual
router.post('/manual', auth, async (req, res) => {
  const { studentRegNo, subject } = req.body;
  try {
    const student = await User.findOne({ studentId: studentRegNo });
    if (!student) return res.status(404).json({ msg: `ID "${studentRegNo}" not found!` });

    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
    const exists = await Record.findOne({ student: student._id, subject, timestamp: { $gte: startOfDay, $lte: endOfDay } });
    if (exists) return res.status(400).json({ msg: 'Already marked!' });

    const record = new Record({ student: student._id, subject, status: 'Present', confidenceScore: 100 });
    await record.save();
    const populated = await Record.findById(record._id).populate('student', ['name', 'studentId', 'year']);
    res.json({ msg: `Marked for ${student.name}`, record: populated });
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

router.get('/student/:id', auth, async (req, res) => {
  try {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
    const records = await Record.find({ student: req.params.id, timestamp: { $gte: startOfDay, $lte: endOfDay } });
    res.json(records);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

router.get('/all', auth, async (req, res) => {
  try {
    const records = await Record.find().populate('student', ['name', 'studentId', 'faculty', 'department', 'year']).sort({ timestamp: -1 });
    res.json(records);
  } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
});

module.exports = router;
