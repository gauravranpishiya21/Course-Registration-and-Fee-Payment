// ================================================
// EMAIL SERVICE — Nodemailer with Gmail SMTP
// Falls back to console.log in dev if no credentials
// ================================================

const nodemailer = require('nodemailer');

// ── Transporter ─────────────────────────────────
let transporter;

if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
    transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        }
    });
    console.log('📧 Email service: Gmail SMTP configured');
} else {
    console.log('📧 Email service: DEV MODE (OTPs printed to console)');
}

// ── Send Email Helper ───────────────────────────
async function sendEmail(to, subject, html) {
    if (!transporter) {
        console.log(`\n📧 ─── EMAIL (dev mode) ───`);
        console.log(`   To: ${to}`);
        console.log(`   Subject: ${subject}`);
        console.log(`   ─────────────────────────\n`);
        return { success: true, dev: true };
    }

    try {
        await transporter.sendMail({
            from: `"CourseReg Pro" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html
        });
        return { success: true };
    } catch (err) {
        console.error('Email send failed:', err.message);
        return { success: false, error: err.message };
    }
}

// ── OTP Email ───────────────────────────────────
async function sendOTPEmail(to, otp, purpose = 'verify') {
    const title = purpose === 'reset' ? 'Password Reset' : 'Email Verification';
    const msg = purpose === 'reset'
        ? 'Use this OTP to reset your password:'
        : 'Use this OTP to verify your email address:';

    const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
      <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:32px 24px;text-align:center">
        <div style="font-size:2rem">🎓</div>
        <h1 style="color:#fff;margin:8px 0 0;font-size:1.4rem">CourseReg Pro</h1>
        <p style="color:rgba(255,255,255,.8);margin:4px 0 0;font-size:.9rem">${title}</p>
      </div>
      <div style="padding:32px 24px;text-align:center">
        <p style="color:#374151;font-size:.95rem;margin-bottom:24px">${msg}</p>
        <div style="background:#f0fdf4;border:2px solid #10b981;border-radius:12px;padding:20px;display:inline-block;min-width:180px">
          <div style="font-size:2.2rem;font-weight:800;letter-spacing:12px;color:#065f46;font-family:monospace">${otp}</div>
        </div>
        <p style="color:#6b7280;font-size:.82rem;margin-top:20px">This OTP is valid for <strong>10 minutes</strong>.</p>
        <p style="color:#9ca3af;font-size:.78rem;margin-top:16px">If you didn't request this, please ignore this email.</p>
      </div>
      <div style="background:#f9fafb;padding:16px 24px;text-align:center;border-top:1px solid #e5e7eb">
        <p style="color:#9ca3af;font-size:.72rem;margin:0">© ${new Date().getFullYear()} CourseReg Pro — Course Registration System</p>
      </div>
    </div>`;

    console.log(`📧 OTP for ${to}: ${otp} (${purpose})`);
    return sendEmail(to, `${title} — OTP: ${otp}`, html);
}

// ── Payment Confirmation Email ──────────────────
async function sendPaymentConfirmation(to, details) {
    const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
      <div style="background:linear-gradient(135deg,#059669,#10b981);padding:28px 24px;text-align:center">
        <div style="font-size:2rem">✅</div>
        <h1 style="color:#fff;margin:8px 0 0;font-size:1.3rem">Payment Successful!</h1>
      </div>
      <div style="padding:28px 24px">
        <table style="width:100%;border-collapse:collapse;font-size:.9rem">
          <tr><td style="padding:8px 0;color:#6b7280">Receipt No.</td><td style="padding:8px 0;font-weight:600;text-align:right">${details.receipt_number}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Amount</td><td style="padding:8px 0;font-weight:600;text-align:right;border-top:1px solid #f3f4f6">₹${Number(details.amount).toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Method</td><td style="padding:8px 0;text-align:right;border-top:1px solid #f3f4f6">${(details.method || '').replace(/_/g, ' ')}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Date</td><td style="padding:8px 0;text-align:right;border-top:1px solid #f3f4f6">${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td></tr>
        </table>
      </div>
      <div style="background:#f9fafb;padding:16px 24px;text-align:center;border-top:1px solid #e5e7eb">
        <p style="color:#9ca3af;font-size:.72rem;margin:0">© ${new Date().getFullYear()} CourseReg Pro</p>
      </div>
    </div>`;

    return sendEmail(to, `Payment Confirmed — ₹${details.amount} — Receipt: ${details.receipt_number}`, html);
}

// ── Counselling Booking Email ────────────────────
async function sendCounsellingEmail(to, details) {
    const { counsellor_name, session_date, session_time, mode, session_id } = details;
    const modeNote = mode === 'online'
        ? '<p style="color:#1e40af;background:#eff6ff;border-radius:8px;padding:12px;font-size:.85rem;margin-top:16px">📹 <strong>Online Session:</strong> Meeting link will be shared by your counsellor before the session.</p>'
        : '<p style="color:#065f46;background:#f0fdf4;border-radius:8px;padding:12px;font-size:.85rem;margin-top:16px">🏫 <strong>In-Person Session:</strong> Please arrive at the counselling centre 5 minutes early.</p>';

    const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
      <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:28px 24px;text-align:center">
        <div style="font-size:2rem">📅</div>
        <h1 style="color:#fff;margin:8px 0 0;font-size:1.3rem">Counselling Session Booked!</h1>
      </div>
      <div style="padding:28px 24px">
        <table style="width:100%;border-collapse:collapse;font-size:.9rem">
          <tr><td style="padding:8px 0;color:#6b7280">Session ID</td><td style="padding:8px 0;font-weight:600;text-align:right;font-family:monospace">${session_id}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Counsellor</td><td style="padding:8px 0;font-weight:600;text-align:right;border-top:1px solid #f3f4f6">${counsellor_name}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Date</td><td style="padding:8px 0;text-align:right;border-top:1px solid #f3f4f6">${session_date}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Time</td><td style="padding:8px 0;text-align:right;border-top:1px solid #f3f4f6">${session_time}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280;border-top:1px solid #f3f4f6">Mode</td><td style="padding:8px 0;text-align:right;border-top:1px solid #f3f4f6;text-transform:capitalize">${mode}</td></tr>
        </table>
        ${modeNote}
      </div>
      <div style="background:#f9fafb;padding:16px 24px;text-align:center;border-top:1px solid #e5e7eb">
        <p style="color:#9ca3af;font-size:.72rem;margin:0">© ${new Date().getFullYear()} CourseReg Pro — Course Registration System</p>
      </div>
    </div>`;

    console.log(`📅 Counselling booking confirmed for ${to} — ${session_date} at ${session_time}`);
    return sendEmail(to, `Counselling Session Confirmed — ${session_date} at ${session_time}`, html);
}

module.exports = { sendEmail, sendOTPEmail, sendPaymentConfirmation, sendCounsellingEmail };

