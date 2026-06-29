const db  = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const generatePaymentId = () => `PAY${Date.now()}${Math.floor(Math.random() * 1000)}`;
const generateReceiptNo = () => `RCP${Date.now()}`;

// ── POST /api/payment/initiate ────────────────
exports.initiatePayment = async (req, res, next) => {
    try {
        const { enrollment_id, amount, payment_method, fee_breakdown } = req.body;

        if (!enrollment_id || !amount || !payment_method) {
            return res.status(400).json({ success: false, message: 'enrollment_id, amount, and payment_method are required.' });
        }

        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const paymentId = generatePaymentId();

        const [result] = await db.query(
            `INSERT INTO payments (payment_id, student_id, enrollment_id, amount, payment_method, payment_status)
             VALUES (?, ?, ?, ?, ?, 'initiated')`,
            [paymentId, students[0].id, enrollment_id, amount, payment_method]
        );

        res.json({
            success: true,
            message: 'Payment initiated.',
            payment_id: paymentId,
            internal_id: result.insertId,
            amount,
            // In production, return Razorpay order_id here
        });
    } catch (err) {
        next(err);
    }
};

// ── POST /api/payment/process ─────────────────
exports.processPayment = async (req, res, next) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const {
            payment_id, payment_method, amount, enrollment_id,
            upi_id, card_last4, bank_name, cheque_number,
            razorpay_order_id, razorpay_payment_id, razorpay_signature,
            fee_breakdown = []
        } = req.body;

        const [students] = await conn.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const newPaymentId = generatePaymentId();
        const receiptNo    = generateReceiptNo();

        const [result] = await conn.query(
            `INSERT INTO payments 
             (payment_id, student_id, enrollment_id, amount, payment_method,
              payment_gateway, payment_status, upi_id, card_last4, bank_name, cheque_number,
              razorpay_order_id, razorpay_payment_id, razorpay_signature,
              receipt_number, payment_date)
             VALUES (?, ?, ?, ?, ?, 'manual', 'completed', ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [newPaymentId, students[0].id, enrollment_id, amount, payment_method,
             upi_id, card_last4, bank_name, cheque_number,
             razorpay_order_id, razorpay_payment_id, razorpay_signature, receiptNo]
        );

        const internalId = result.insertId;

        // Save fee breakdown
        for (const item of fee_breakdown) {
            await conn.query(
                'INSERT INTO payment_breakdown (payment_id, fee_type, amount) VALUES (?, ?, ?)',
                [internalId, item.fee_type, item.amount]
            );
        }

        // Create notification
        await conn.query(
            `INSERT INTO notifications (user_id, title, message, notification_type)
             VALUES (?, 'Payment Successful!', ?, 'payment')`,
            [req.user.id, `Payment of ₹${amount} received. Receipt: ${receiptNo}`]
        );

        await conn.commit();

        res.json({
            success: true,
            message: 'Payment processed successfully!',
            payment_id: newPaymentId,
            receipt_number: receiptNo,
            amount,
            status: 'completed'
        });
    } catch (err) {
        await conn.rollback();
        next(err);
    } finally {
        conn.release();
    }
};

// ── GET /api/payment/history ──────────────────
exports.getPaymentHistory = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [payments] = await db.query(
            `SELECT p.*, e.enrollment_id,
                    pr.program_name, b.branch_name
             FROM payments p
             LEFT JOIN enrollments e ON p.enrollment_id = e.id
             LEFT JOIN programs pr ON e.program_id = pr.id
             LEFT JOIN branches b ON e.branch_id = b.id
             WHERE p.student_id = ?
             ORDER BY p.payment_date DESC`,
            [students[0].id]
        );

        const [totals] = await db.query(
            `SELECT 
                SUM(CASE WHEN payment_status = 'completed' THEN amount ELSE 0 END) as total_paid,
                COUNT(CASE WHEN payment_status = 'completed' THEN 1 END) as successful_count
             FROM payments WHERE student_id = ?`,
            [students[0].id]
        );

        res.json({ success: true, data: payments, summary: totals[0] });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/payment/receipt/:payment_id ──────
exports.getReceipt = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id, full_name, student_id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [payments] = await db.query(
            `SELECT p.*, pb.fee_type, pb.amount as breakdown_amount,
                    e.enrollment_id, pr.program_name, b.branch_name
             FROM payments p
             LEFT JOIN payment_breakdown pb ON p.id = pb.payment_id
             LEFT JOIN enrollments e ON p.enrollment_id = e.id
             LEFT JOIN programs pr ON e.program_id = pr.id
             LEFT JOIN branches b ON e.branch_id = b.id
             WHERE p.payment_id = ? AND p.student_id = ?`,
            [req.params.payment_id, students[0].id]
        );

        if (!payments.length) return res.status(404).json({ success: false, message: 'Payment not found.' });

        res.json({ success: true, data: payments, student: students[0] });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/payment/pending-fees ─────────────
exports.getPendingFees = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [enrollment] = await db.query(
            `SELECT e.id, e.program_id, e.branch_id, e.semester
             FROM enrollments e WHERE e.student_id = ? AND e.status = 'active' LIMIT 1`,
            [students[0].id]
        );

        if (!enrollment.length) {
            return res.json({ success: true, data: [], message: 'No active enrollment found.' });
        }

        const [fees] = await db.query(
            `SELECT fs.*, 
                COALESCE(
                    (SELECT SUM(p.amount) FROM payments p 
                     WHERE p.enrollment_id = ? AND p.payment_status = 'completed'), 0
                ) as total_paid
             FROM fee_structure fs
             WHERE fs.program_id = ? AND fs.branch_id = ? AND fs.semester = ? AND fs.is_mandatory = TRUE`,
            [enrollment[0].id, enrollment[0].program_id, enrollment[0].branch_id, enrollment[0].semester]
        );

        const totalFees = fees.reduce((s, f) => s + parseFloat(f.amount), 0);
        const totalPaid = fees.length ? parseFloat(fees[0].total_paid) : 0;
        const pending   = Math.max(0, totalFees - totalPaid);

        res.json({ success: true, data: fees, total_fees: totalFees, total_paid: totalPaid, pending_amount: pending });
    } catch (err) {
        next(err);
    }
};


// ── POST /api/payment/create-order (Razorpay) ─────
exports.createRazorpayOrder = async (req, res, next) => {
    try {
        const { amount, enrollment_id } = req.body;  // amount in rupees
        if (!amount) return res.status(400).json({ success: false, message: 'amount is required.' });

        const amountPaise = Math.round(parseFloat(amount) * 100);

        // Try real Razorpay if keys are configured
        if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
            try {
                const Razorpay = require('razorpay');
                const razorpay = new Razorpay({
                    key_id: process.env.RAZORPAY_KEY_ID,
                    key_secret: process.env.RAZORPAY_KEY_SECRET
                });
                const order = await razorpay.orders.create({
                    amount: amountPaise,
                    currency: 'INR',
                    receipt: 'rcpt_' + Date.now(),
                    notes: { enrollment_id: enrollment_id || '' }
                });
                return res.json({ success: true, order, key_id: process.env.RAZORPAY_KEY_ID });
            } catch (rzError) {
                console.error('Razorpay order failed:', rzError.message);
            }
        }

        // Mock mode (no Razorpay keys) — return a fake order for testing
        const mockOrder = {
            id: 'order_mock_' + Date.now(),
            amount: amountPaise,
            currency: 'INR',
            receipt: 'rcpt_' + Date.now()
        };
        res.json({ success: true, order: mockOrder, key_id: null, mock: true });
    } catch (err) { next(err); }
};

// ── POST /api/payment/verify (Razorpay) ───────────
exports.verifyRazorpayPayment = async (req, res, next) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, enrollment_id, amount } = req.body;

        // For mock orders, skip signature verification
        const isMock = razorpay_order_id && razorpay_order_id.startsWith('order_mock_');

        if (!isMock && process.env.RAZORPAY_KEY_SECRET) {
            const crypto = require('crypto');
            const body = razorpay_order_id + '|' + razorpay_payment_id;
            const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
                                   .update(body).digest('hex');
            if (expected !== razorpay_signature) {
                return res.status(400).json({ success: false, message: 'Payment verification failed. Invalid signature.' });
            }
        }

        // Mark payment as completed in DB
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const paymentId  = generatePaymentId();
        const receiptNo  = generateReceiptNo();
        const finalAmount = amount || 0;

        const [result] = await db.query(
            `INSERT INTO payments
              (payment_id, receipt_number, student_id, enrollment_id, amount, payment_method,
               payment_gateway, payment_status, razorpay_order_id, razorpay_payment_id, razorpay_signature)
             VALUES (?, ?, ?, ?, ?, 'upi', 'razorpay', 'completed', ?, ?, ?)`,
            [paymentId, receiptNo, students[0].id, enrollment_id || null,
             finalAmount, razorpay_order_id, razorpay_payment_id, razorpay_signature || 'mock']
        );

        // Send confirmation email
        try {
            const { sendPaymentConfirmation } = require('../utils/emailService');
            const [users] = await db.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
            if (users.length) {
                await sendPaymentConfirmation(users[0].email, {
                    receipt_number: receiptNo, amount: finalAmount, method: 'upi'
                });
            }
        } catch (e) { console.log('Email send failed (non-critical):', e.message); }

        res.json({
            success: true,
            message: 'Payment verified and recorded!',
            payment_id: paymentId,
            receipt_number: receiptNo,
            amount: finalAmount
        });
    } catch (err) { next(err); }
};

// ── GET /api/payment/fee-structure ────────────────
exports.getFeeStructure = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [enrollment] = await db.query(
            'SELECT program_id, branch_id, semester FROM enrollments WHERE student_id = ? AND status = "active" LIMIT 1',
            [students[0].id]
        );
        if (!enrollment.length) return res.json({ success: true, data: [], total: 0 });

        const { program_id, branch_id, semester } = enrollment[0];
        const [fees] = await db.query(
            'SELECT * FROM fee_structure WHERE program_id = ? AND (branch_id = ? OR branch_id IS NULL) AND semester = ?',
            [program_id, branch_id, semester]
        );

        const totalPaid = await db.query(
            'SELECT COALESCE(SUM(amount),0) as paid FROM payments WHERE student_id = ? AND payment_status = "completed"',
            [students[0].id]
        );

        const total = fees.reduce((s, f) => s + parseFloat(f.amount), 0);
        const paid  = parseFloat(totalPaid[0][0].paid);
        const due   = Math.max(0, total - paid);

        // Late fee: 2% of pending per month after due date (adjust as needed)
        const lateFee = due > 0 ? Math.round(due * 0.02) : 0;

        res.json({ success: true, data: fees, total_fee: total, paid, pending: due, late_fee: lateFee });
    } catch (err) { next(err); }
};
