const express = require('express');
const router = express.Router();
const Guardian = require('../models/Guardian');
const auth = require('../middleware/auth');

router.post('/add', auth, async (req, res) => {
    try {
        const { name, email, phone, relationship } = req.body;

        if (!name || !email || !phone) {
            return res.status(400).json({ message: 'All fields required' });
        }

        const existingGuardian = await Guardian.findOne({ student: req.user.id });
        if (existingGuardian) {
            return res.status(400).json({ message: 'Guardian already added' });
        }

        const guardian = new Guardian({
            student: req.user.id,
            name,
            email,
            phone,
            relationship: relationship || 'parent',
            optedIn: true
        });

        await guardian.save();
        res.json({ message: 'Guardian added successfully', guardian });
    } catch (error) {
        console.error('Add guardian error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/my-guardian', auth, async (req, res) => {
    try {
        const guardian = await Guardian.findOne({ student: req.user.id });
        res.json(guardian);
    } catch (error) {
        console.error('Fetch guardian error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.put('/opt-in', auth, async (req, res) => {
    try {
        const { optedIn } = req.body;

        const guardian = await Guardian.findOne({ student: req.user.id });
        if (!guardian) {
            return res.status(404).json({ message: 'Guardian not found' });
        }

        guardian.optedIn = optedIn;
        await guardian.save();

        res.json({ message: `Opt-in ${optedIn ? 'enabled' : 'disabled'}`, guardian });
    } catch (error) {
        console.error('Opt-in error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/manual-alert/:studentId', auth, async (req, res) => {
    try {
        const { studentId } = req.params;
        const Guardian = require('../models/Guardian');
        const User = require('../models/User');
        const Record = require('../models/Record');
        const { sendLowAttendanceAlert } = require('../utils/emailService');

        const student = await User.findById(studentId);
        if (!student) return res.status(404).json({ message: 'Student not found' });

        const guardian = await Guardian.findOne({ student: studentId });
        if (!guardian) return res.status(404).json({ message: 'No guardian info found for this student' });

        // Calculate attendance
        const records = await Record.find({ student: studentId });
        const total = records.length;
        const present = records.filter(r => r.status === 'Present').length;
        const percentage = total > 0 ? (present / total) * 100 : 0;

        await sendLowAttendanceAlert(guardian.email, student.name, percentage);

        res.json({ message: `Alert sent to ${guardian.email}` });
    } catch (error) {
        console.error('Manual alert error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get all guardians with student details (filtered by faculty, department, year)
router.get('/all-guardians', auth, async (req, res) => {
    try {
        const { faculty, department, year } = req.query;
        const User = require('../models/User');

        console.log('📋 Fetching guardians with filters:', { faculty, department, year });

        // Build filter for students
        const studentFilter = { role: 'student' };
        if (faculty) studentFilter.faculty = faculty;
        if (department) studentFilter.department = department;
        if (year) studentFilter.year = year;

        console.log('🔍 Student filter:', studentFilter);

        // Find all guardians and populate student details
        const guardians = await Guardian.find()
            .populate({
                path: 'student',
                match: studentFilter,
                select: 'name studentId email faculty department year course'
            });

        console.log(`📊 Total guardians in DB: ${guardians.length}`);

        // Filter out guardians whose students don't match the criteria
        const filteredGuardians = guardians.filter(g => g.student !== null);

        console.log(`✅ Filtered guardians matching criteria: ${filteredGuardians.length}`);

        res.json(filteredGuardians);
    } catch (error) {
        console.error('❌ Fetch all guardians error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
