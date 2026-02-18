require('dotenv').config();
const nodemailer = require('nodemailer');

// Gmail SMTP Configuration
const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true, // true for port 465
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Verify SMTP connection when server starts
transporter.verify((error, success) => {
    if (error) {
        console.error("SMTP Connection Error:", error);
    } else {
        console.log("SMTP Server is ready to send emails");
    }
});

async function sendEmail(to, subject, html) {
    try {
        const mailOptions = {
            from: `"Smart Attendance System" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html
        };

        const info = await transporter.sendMail(mailOptions);
        console.log("Email sent:", info.messageId);
        return { success: true, messageId: info.messageId };

    } catch (error) {
        console.error("Email sending failed:", error.message);
        return { success: false, error: error.message };
    }
}

async function sendCredentials(email, name, id, password, role) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
            <h2 style="color: #2c3e50; text-align: center;">Welcome to Smart Attendance System</h2>
            <p>Dear ${name},</p>
            <p>Your account has been created successfully. Here are your login credentials:</p>
            <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <p style="margin: 5px 0;"><strong>User ID:</strong> ${id}</p>
                <p style="margin: 5px 0;"><strong>Password:</strong> <span style="color: #e74c3c;">${password}</span></p>
                <p style="margin: 5px 0;"><strong>Role:</strong> ${role}</p>
            </div>
            <p>For security reasons, please change your password after logging in for the first time.</p>
            <p style="font-size: 0.9em; color: #7f8c8d; border-top: 1px solid #eee; padding-top: 15px; margin-top: 25px;">
                Best regards,<br>
                <strong>The Smart Attendance Team</strong>
            </p>
        </div>
    `;
    return sendEmail(email, 'Your AHSAN Login Credentials', html);
}

async function sendResetPasswordEmail(email, name, resetUrl) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
            <h2 style="color: #2c3e50; text-align: center;">Password Reset Request</h2>
            <p>Dear ${name},</p>
            <p>You requested a password reset. Click the button below to set a new password:</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${resetUrl}" style="background-color: #3498db; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
            </div>
            <p>If you didn't request this, you can safely ignore this email. This link will expire in 1 hour.</p>
            <p style="font-size: 0.9em; color: #7f8c8d; border-top: 1px solid #eee; padding-top: 15px; margin-top: 25px;">
                Best regards,<br>
                <strong>The Smart Attendance Team</strong>
            </p>
        </div>
    `;
    return sendEmail(email, 'Password Reset Request', html);
}

async function sendWeeklySummary(guardianEmail, studentName, attendancePercentage, totalClasses, presentCount) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
            <h2 style="color: #2c3e50;">Weekly Attendance Summary</h2>
            <p>Dear Parent/Guardian,</p>
            <p>This is the weekly attendance summary for <strong>${studentName}</strong>:</p>
            <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <ul style="list-style: none; padding: 0;">
                    <li style="margin-bottom: 8px;"><strong>Total Classes:</strong> ${totalClasses}</li>
                    <li style="margin-bottom: 8px;"><strong>Classes Attended:</strong> ${presentCount}</li>
                    <li style="margin-bottom: 8px;"><strong>Attendance Percentage:</strong> <span style="color: ${attendancePercentage < 80 ? '#e74c3c' : '#27ae60'}">${attendancePercentage.toFixed(2)}%</span></li>
                </ul>
            </div>
            <p>Best regards,<br>Smart Attendance System</p>
        </div>
    `;

    return sendEmail(guardianEmail, 'Weekly Attendance Summary', html);
}

async function sendLowAttendanceAlert(guardianEmail, studentName, attendancePercentage) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; border-left: 5px solid #e74c3c;">
            <h2 style="color: #e74c3c;">Low Attendance Alert</h2>
            <p>Dear Parent/Guardian,</p>
            <p>This is to inform you that <strong>${studentName}</strong>'s attendance has dropped to 
            <strong style="color: #e74c3c;">${attendancePercentage.toFixed(2)}%</strong>.</p>
            <p>Please ensure regular attendance to avoid academic consequences.</p>
            <p>Best regards,<br>Smart Attendance System</p>
        </div>
    `;

    return sendEmail(guardianEmail, 'Low Attendance Alert', html);
}

async function sendAbsenceAlert(guardianEmail, studentName, subjectName) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
            <h2 style="color: #2c3e50;">Absence Notification</h2>
            <p>Dear Parent/Guardian,</p>
            <p><strong>${studentName}</strong> was marked <strong>Absent</strong> for 
            <strong>${subjectName}</strong> today.</p>
            <p>Please contact the department if needed.</p>
            <p>Best regards,<br>Smart Attendance System</p>
        </div>
    `;

    return sendEmail(guardianEmail, `Absence Alert: ${subjectName}`, html);
}

module.exports = {
    sendEmail,
    sendCredentials,
    sendResetPasswordEmail,
    sendWeeklySummary,
    sendLowAttendanceAlert,
    sendAbsenceAlert
};
