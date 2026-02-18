const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User'); // Ensure this path matches your structure
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { sendCredentials, sendResetPasswordEmail } = require('../utils/emailService');

// 1. ENSURE UPLOADS FOLDER EXISTS
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// 2. CONFIGURE MULTER
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const cleanId = req.body.id ? req.body.id.replace(/[\/\\]/g, '_') : 'unknown';
    cb(null, cleanId + '-' + Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// 🛡️ MIDDLEWARE: Verify Token (Defined inline for simplicity)
const auth = (req, res, next) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ msg: 'No token, authorization denied' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};

// ==========================================
//  🆕 CHANGE PASSWORD ROUTE
// ==========================================
router.post('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id; // Got from 'auth' middleware above

    // 1. Find User
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ msg: "User not found" });

    // 2. Check if Current Password matches
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ msg: "Incorrect current password" });

    // 3. Hash New Password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    await user.save();
    res.json({ msg: "Password updated successfully" });

  } catch (err) {
    console.error("Change Password Error:", err);
    res.status(500).send("Server Error");
  }
});

router.post('/register-face', auth, async (req, res) => {
  try {
    const { imageBase64 } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ msg: 'Image required' });
    }

    const { extractEmbedding } = require('../utils/aiService');

    const result = await extractEmbedding(imageBase64);

    if (!result.success) {
      return res.status(400).json({ msg: result.message || 'Face extraction failed' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    user.faceEmbedding = result.embedding;
    await user.save();

    res.json({
      msg: 'Face registered successfully',
      livenessScore: result.liveness_score
    });

  } catch (err) {
    console.error('Face registration error:', err);
    res.status(500).json({ msg: err.message || 'Server Error' });
  }
});

// ==========================================
//  EXISTING ROUTES
// ==========================================

// 3. LOGIN ROUTE
router.post('/login', async (req, res) => {
  const { loginId, password } = req.body;
  try {
    let user = await User.findOne({ studentId: loginId });
    if (!user) user = await User.findOne({ email: loginId });
    if (!user) return res.status(400).json({ msg: 'Invalid User ID' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid Password' });

    // Auto-promote admin
    if (user.email === 'admin@smart.com' && user.role !== 'admin') {
      user.role = 'admin'; await user.save();
    }

    const payload = { user: { id: user.id, role: user.role } };

    jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' }, (err, token) => {
      if (err) throw err;
      res.json({
        token,
        user: {
          id: user.id, name: user.name, role: user.role,
          faculty: user.faculty, department: user.department, year: user.year,
          course: user.course,
          faceImage: user.faceImage
        }
      });
    });
  } catch (err) { res.status(500).send('Server error'); }
});

// 4. CREATE USER ROUTE
router.post('/create-user', upload.single('photo'), async (req, res) => {
  const {
    name, email, id, role, faculty, department, course, year,
    guardianName, guardianEmail, guardianPhone, relationship
  } = req.body;
  const faceImage = req.file ? req.file.filename : null;

  try {
    // 1. Check if user already exists (by email OR studentId)
    const existing = await User.findOne({ $or: [{ email }, { studentId: id }] });
    if (existing) {
      return res.status(400).json({ msg: `A user with this ${existing.email === email ? 'Email' : 'ID/Reg No'} already exists.` });
    }

    const randomPassword = Math.random().toString(36).slice(-8);

    const user = new User({
      name, email, studentId: id, role, password: randomPassword,
      faculty, department, course, year,
      faceImage
    });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(randomPassword, salt);
    await user.save();

    // 👨‍👩‍👧 Create Guardian Record if Student
    if (role === 'student' && guardianName && guardianEmail) {
      try {
        const Guardian = require('../models/Guardian');
        const newGuardian = new Guardian({
          student: user._id,
          name: guardianName,
          email: guardianEmail,
          phone: guardianPhone || 'N/A',
          relationship: relationship || 'parent',
          optedIn: true
        });
        await newGuardian.save();
      } catch (gErr) {
        console.error("Guardian save error:", gErr);
      }
    }

    // 📧 Email Logic - Using unified Email Service
    if (process.env.EMAIL_USER && process.env.EMAIL_USER !== 'your-email@gmail.com') {
      try {
        // Email to User
        const userMail = await sendCredentials(email, name, id, randomPassword, role);

        // Email to Guardian
        let guardianMail = { success: true };
        if (role === 'student' && guardianEmail) {
          const { sendEmail } = require('../utils/emailService');
          const guardianHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
                <h2 style="color: #2c3e50;">Student Registration - AHSAN System</h2>
                <p>Dear ${guardianName},</p>
                <p>Your child <strong>${name}</strong> has been registered in the AHSAN Smart Attendance System.</p>
                <p>You will receive automated alerts if they are absent from lectures or if their attendance is low.</p>
                <p style="font-size: 0.9em; color: #7f8c8d; border-top: 1px solid #eee; padding-top: 15px; margin-top: 25px;">
                    Best regards,<br>
                    <strong>The Smart Attendance Team</strong>
                </p>
            </div>
          `;
          guardianMail = await sendEmail(guardianEmail, 'Student Registration - AHSAN System', guardianHtml);
        }

        if (!userMail.success) {
          throw new Error(userMail.error || "Failed to send user email");
        }

      } catch (mailErr) {
        console.error("❌ Email failed:", mailErr.message);
        return res.json({
          msg: 'User created but email failed. Check console for error.',
          tempPassword: randomPassword,
          emailError: true
        });
      }
    }

    res.json({ msg: 'User created successfully', tempPassword: randomPassword });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: err.message || 'Server Error' });
  }
});

// 5. GET ALL USERS
router.get('/all-users', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });
    const users = await User.find().select('-password');
    res.json(users);
  }
  catch (err) { res.status(500).send('Server Error'); }
});

// 6. DELETE USER
router.delete('/delete-user/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ msg: 'User deleted' });
  }
  catch (err) { res.status(500).send('Server Error'); }
});

// 7. UPDATE USER
router.put('/update-user/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });
    await User.findByIdAndUpdate(req.params.id, req.body);
    res.json({ msg: 'Updated' });
  }
  catch (err) { res.status(500).send('Server Error'); }
});

// ==========================================
//  🆕 FORGOT PASSWORD ROUTE
// ==========================================
router.post('/forgot-password', async (req, res) => {
  const { loginId } = req.body;
  try {
    let user = await User.findOne({ studentId: loginId });
    if (!user) user = await User.findOne({ email: loginId });

    if (!user) {
      return res.status(404).json({ msg: "No user found with that ID or Email" });
    }

    // Generate Token
    const token = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

    await user.save();

    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${token}`;
    const mailResult = await sendResetPasswordEmail(user.email, user.name, resetUrl);

    if (mailResult.success) {
      res.json({ msg: "Password reset link sent to your email" });
    } else {
      res.status(500).json({ msg: "Error sending email. Please try again later." });
    }

  } catch (err) {
    console.error("Forgot Password Error:", err);
    res.status(500).json({ msg: "Server Error" });
  }
});

// ==========================================
//  🆕 RESET PASSWORD ROUTE
// ==========================================
router.post('/reset-password/:token', async (req, res) => {
  const { password } = req.body;
  try {
    const user = await User.findOne({
      resetPasswordToken: req.params.token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ msg: "Password reset token is invalid or has expired" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();
    res.json({ msg: "Password has been reset successfully" });

  } catch (err) {
    console.error("Reset Password Error:", err);
    res.status(500).json({ msg: "Server Error" });
  }
});

module.exports = router;