const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Leave = require('../models/Leave');
const Record = require('../models/Record');
const auth = require('../middleware/auth');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `leave-${Date.now()}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|pdf/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) {
            return cb(null, true);
        }
        cb(new Error('Only images and PDFs allowed'));
    }
});

router.post('/submit', auth, upload.single('document'), async (req, res) => {
    try {
        const { startDate, endDate, reason, type, daysCount, missedLectures } = req.body;

        if (!startDate || !endDate || !reason || !type || !daysCount || !missedLectures) {
            return res.status(400).json({ message: 'All fields required' });
        }

        const leave = new Leave({
            student: req.user.id,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            reason,
            type,
            daysCount: Number(daysCount),
            missedLectures,
            documentPath: req.file ? req.file.path : null
        });

        await leave.save();
        res.json({ message: 'Leave request submitted', leave });
    } catch (error) {
        console.error('Leave submission error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/my-leaves', auth, async (req, res) => {
    try {
        const leaves = await Leave.find({ student: req.user.id })
            .sort({ createdAt: -1 })
            .populate('reviewedBy', 'name');
        res.json(leaves);
    } catch (error) {
        console.error('Fetch leaves error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/pending', auth, async (req, res) => {
    try {
        if (req.user.role !== 'lecturer' && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const leaves = await Leave.find({ status: 'pending' })
            .populate('student', 'name studentId department')
            .sort({ createdAt: -1 });
        res.json(leaves);
    } catch (error) {
        console.error('Fetch pending leaves error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/history', auth, async (req, res) => {
    try {
        if (req.user.role !== 'lecturer' && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const leaves = await Leave.find({ status: { $ne: 'pending' } }) // Approved or Rejected
            .populate('student', 'name studentId department')
            .sort({ reviewedAt: -1 })
            .limit(50); // Limit to recent 50
        res.json(leaves);
    } catch (error) {
        console.error('Fetch history error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.put('/review/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'lecturer' && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const { status, comments } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const leave = await Leave.findById(req.params.id);
        if (!leave) {
            return res.status(404).json({ message: 'Leave not found' });
        }

        leave.status = status;
        leave.reviewedBy = req.user.id;
        leave.reviewedAt = new Date();
        leave.reviewComments = comments;
        await leave.save();

        if (status === 'approved') {
            const startDate = new Date(leave.startDate);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(leave.endDate);
            endDate.setHours(23, 59, 59, 999);

            await Record.updateMany(
                {
                    student: leave.student,
                    timestamp: { $gte: startDate, $lte: endDate },
                    status: 'Absent'
                },
                {
                    $set: {
                        status: 'Present',
                        method: 'manual', // Admin override essentially
                        leaveReference: leave._id
                    }
                }
            );
        }

        res.json({ message: `Leave ${status}`, leave });
    } catch (error) {
        console.error('Review leave error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
