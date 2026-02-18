const cron = require('node-cron');
const Record = require('../models/Record');
const Guardian = require('../models/Guardian');
const User = require('../models/User');
const { sendWeeklySummary, sendLowAttendanceAlert } = require('../utils/emailService');

cron.schedule('0 18 * * 0', async () => {
    console.log('Running weekly summary job...');

    try {
        const guardians = await Guardian.find({ optedIn: true }).populate('student');

        for (const guardian of guardians) {
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

            const records = await Record.find({
                student: guardian.student._id,
                timestamp: { $gte: oneWeekAgo }
            });

            const totalClasses = records.length;
            const presentCount = records.filter(r => r.status === 'Present').length;
            const attendancePercentage = totalClasses > 0 ? (presentCount / totalClasses) * 100 : 0;

            await sendWeeklySummary(
                guardian.email,
                guardian.student.name,
                attendancePercentage,
                totalClasses,
                presentCount
            );

            if (attendancePercentage < 80) {
                await sendLowAttendanceAlert(
                    guardian.email,
                    guardian.student.name,
                    attendancePercentage
                );
            }
        }

        console.log('Weekly summary job completed');
    } catch (error) {
        console.error('Weekly summary job error:', error);
    }
});

cron.schedule('0 20 * * *', async () => {
    console.log('Running daily low attendance check...');

    try {
        const students = await User.find({ role: 'student' });

        for (const student of students) {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const records = await Record.find({
                student: student._id,
                timestamp: { $gte: thirtyDaysAgo }
            });

            const totalClasses = records.length;
            const presentCount = records.filter(r => r.status === 'Present').length;
            const attendancePercentage = totalClasses > 0 ? (presentCount / totalClasses) * 100 : 0;

            if (attendancePercentage < 80) {
                const guardian = await Guardian.findOne({ student: student._id, optedIn: true });
                if (guardian) {
                    await sendLowAttendanceAlert(
                        guardian.email,
                        student.name,
                        attendancePercentage
                    );
                }
            }
        }

        console.log('Daily low attendance check completed');
    } catch (error) {
        console.error('Daily low attendance check error:', error);
    }
});

console.log('Cron jobs initialized');
