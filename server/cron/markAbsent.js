const cron = require('node-cron');
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const Record = require('../models/Record');

// Run this check every 15 minutes
const setupAbsentMarker = () => {
  cron.schedule('*/15 * * * *', async () => {
    console.log('⏳ Running Auto-Absent Check...');

    try {
      const now = new Date();
      let dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
      if (dayName === 'Saturday') dayName = 'Saturday (Special)';
      if (dayName === 'Sunday') dayName = 'Sunday (Special)';

      // 1. Find classes that ended recently (e.g., in the last 30 mins)
      // This prevents re-marking old classes repeatedly
      const allSessions = await Timetable.find({ day: dayName });

      for (const session of allSessions) {
        const [endHour, endMin] = session.endTime.split(':').map(Number);
        const classEndTime = new Date();
        classEndTime.setHours(endHour, endMin, 0, 0);

        // If the class ended within the last 30 minutes
        const timeDiff = now - classEndTime;
        if (timeDiff > 0 && timeDiff < 30 * 60000) {

          // 2. Find ALL Students supposed to be in this class
          const students = await User.find({
            role: 'student',
            faculty: session.faculty,
            department: session.department,
            year: session.year
          });

          // 3. Check each student
          for (const student of students) {
            // Check if they already have a record (Present OR Absent) for today
            const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);

            const existingRecord = await Record.findOne({
              student: student._id,
              subject: session.subject,
              timestamp: { $gte: startOfDay, $lte: endOfDay }
            });

            // 4. If NO record exists, mark as ABSENT
            if (!existingRecord) {
              const absentRecord = new Record({
                student: student._id,
                subject: session.subject,
                status: 'Absent', // 🔴 Mark as Absent
                confidenceScore: 0
              });
              await absentRecord.save();
              console.log(`❌ Marked Absent: ${student.name} for ${session.subject}`);

              // 📧 SEND EMAIL ALERTS
              try {
                const Guardian = require('../models/Guardian');
                const { sendAbsenceAlert, sendEmail } = require('../utils/emailService');

                // Alert Guardian
                const guardian = await Guardian.findOne({ student: student._id });
                if (guardian && guardian.email) {
                  await sendAbsenceAlert(guardian.email, student.name, session.subject);
                  console.log(`📩 Absence email sent to guardian: ${guardian.email}`);
                }

                // Alert Student
                if (student.email) {
                  const studentHtml = `<h3>Absence Alert</h3><p>You were marked absent for <b>${session.subject}</b> today. Please contact your lecturer if this is an error.</p>`;
                  await sendEmail(student.email, `Absence Alert: ${session.subject}`, studentHtml);
                  console.log(`📩 Absence email sent to student: ${student.email}`);
                }
              } catch (mailErr) {
                console.error("Failed to send absence emails:", mailErr);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("Auto-Absent Error:", err);
    }
  });
};

module.exports = setupAbsentMarker;