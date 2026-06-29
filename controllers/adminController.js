const db = require('../config/database');

// ── GET /api/admin/dashboard ──────────────────
exports.getDashboard = async (req, res, next) => {
    try {
        const [[{ total_students }]] = await db.query('SELECT COUNT(*) as total_students FROM students');
        const [[{ total_enrollments }]] = await db.query(`SELECT COUNT(*) as total_enrollments FROM enrollments WHERE status = 'active'`);
        const [[{ total_revenue }]] = await db.query(`SELECT COALESCE(SUM(amount),0) as total_revenue FROM payments WHERE payment_status = 'completed'`);
        const [[{ pending_sessions }]] = await db.query(`SELECT COUNT(*) as pending_sessions FROM counselling_sessions WHERE status = 'scheduled'`);
        const [[{ total_programs }]] = await db.query('SELECT COUNT(*) as total_programs FROM programs WHERE is_active = TRUE');

        const [recent_enrollments] = await db.query(
            `SELECT e.enrollment_id, s.full_name, s.student_id, 
                    p.program_name, b.branch_name, e.created_at
             FROM enrollments e
             JOIN students s ON e.student_id = s.id
             JOIN programs p ON e.program_id = p.id
             JOIN branches b ON e.branch_id = b.id
             ORDER BY e.created_at DESC LIMIT 10`
        );

        const [recent_payments] = await db.query(
            `SELECT p.payment_id, s.full_name, s.student_id, 
                    p.amount, p.payment_method, p.payment_status, p.payment_date
             FROM payments p
             JOIN students s ON p.student_id = s.id
             ORDER BY p.payment_date DESC LIMIT 10`
        );

        const [program_stats] = await db.query(
            `SELECT p.program_name, p.total_seats, p.available_seats,
                    (p.total_seats - p.available_seats) as enrolled_count
             FROM programs p WHERE p.is_active = TRUE`
        );

        res.json({
            success: true,
            stats: { total_students, total_enrollments, total_revenue, pending_sessions, total_programs },
            recent_enrollments,
            recent_payments,
            program_stats
        });
    } catch (err) { next(err); }
};

// ── GET /api/admin/students ───────────────────
exports.getAllStudents = async (req, res, next) => {
    try {
        const { search, program_id, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let query = `SELECT s.student_id, s.full_name, s.phone, s.gender, s.category,
                            u.email, u.is_verified, s.profile_completion,
                            e.enrollment_id, p.program_name, b.branch_name
                     FROM students s
                     JOIN users u ON s.user_id = u.id
                     LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
                     LEFT JOIN programs p ON e.program_id = p.id
                     LEFT JOIN branches b ON e.branch_id = b.id
                     WHERE 1=1`;
        const params = [];

        if (search) {
            query += ` AND (s.full_name LIKE ? OR s.student_id LIKE ? OR u.email LIKE ?)`;
            const s = `%${search}%`;
            params.push(s, s, s);
        }
        if (program_id) {
            query += ' AND e.program_id = ?';
            params.push(program_id);
        }

        query += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
        params.push(parseInt(limit), parseInt(offset));

        const [students] = await db.query(query, params);
        const [[{ count }]] = await db.query('SELECT COUNT(*) as count FROM students');

        res.json({ success: true, data: students, total: count, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) { next(err); }
};

// ── GET /api/admin/payments ───────────────────
exports.getAllPayments = async (req, res, next) => {
    try {
        const { status, from_date, to_date, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let query = `SELECT p.*, s.full_name, s.student_id 
                     FROM payments p JOIN students s ON p.student_id = s.id WHERE 1=1`;
        const params = [];

        if (status)    { query += ' AND p.payment_status = ?'; params.push(status); }
        if (from_date) { query += ' AND DATE(p.payment_date) >= ?'; params.push(from_date); }
        if (to_date)   { query += ' AND DATE(p.payment_date) <= ?'; params.push(to_date); }

        query += ` ORDER BY p.payment_date DESC LIMIT ? OFFSET ?`;
        params.push(parseInt(limit), parseInt(offset));

        const [payments] = await db.query(query, params);
        res.json({ success: true, data: payments });
    } catch (err) { next(err); }
};

// ── GET /api/admin/export/csv ─────────────────
exports.exportCSV = async (req, res, next) => {
    try {
        const { type = 'students' } = req.query;

        let data, headers;

        if (type === 'students') {
            const [rows] = await db.query(
                `SELECT s.student_id, s.full_name, u.email, s.phone, s.gender, s.category,
                        p.program_name, b.branch_name, e.enrollment_id, e.academic_year
                 FROM students s
                 JOIN users u ON s.user_id = u.id
                 LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
                 LEFT JOIN programs p ON e.program_id = p.id
                 LEFT JOIN branches b ON e.branch_id = b.id`
            );
            headers = ['Student ID', 'Full Name', 'Email', 'Phone', 'Gender', 'Category', 'Program', 'Branch', 'Enrollment ID', 'Academic Year'];
            data = rows;
        } else if (type === 'payments') {
            const [rows] = await db.query(
                `SELECT p.payment_id, s.student_id, s.full_name, p.amount, 
                        p.payment_method, p.payment_status, p.receipt_number, p.payment_date
                 FROM payments p JOIN students s ON p.student_id = s.id
                 ORDER BY p.payment_date DESC`
            );
            headers = ['Payment ID', 'Student ID', 'Student Name', 'Amount', 'Method', 'Status', 'Receipt No', 'Date'];
            data = rows;
        }

        const csv = [
            headers.join(','),
            ...data.map(row => Object.values(row).map(v => `"${v ?? ''}"`).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${type}_export_${Date.now()}.csv"`);
        res.send(csv);
    } catch (err) { next(err); }
};

// ── POST /api/admin/announcements ─────────────
exports.createAnnouncement = async (req, res, next) => {
    try {
        const { title, content, announcement_type, target_audience = 'all', start_date, end_date } = req.body;
        await db.query(
            `INSERT INTO announcements (title, content, announcement_type, target_audience, start_date, end_date, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [title, content, announcement_type, target_audience, start_date, end_date, req.user.id]
        );
        res.status(201).json({ success: true, message: 'Announcement created.' });
    } catch (err) { next(err); }
};

// ── GET /api/admin/announcements ──────────────
exports.getAnnouncements = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT * FROM announcements WHERE is_active = TRUE ORDER BY created_at DESC`
        );
        res.json({ success: true, data: rows });
    } catch (err) { next(err); }
};

// ── GET /api/admin/documents/pending ──────────
exports.getPendingDocuments = async (req, res, next) => {
    try {
        const [docs] = await db.query(`
            SELECT d.id, d.document_type, d.file_name, d.file_url, d.file_size,
                   d.status, d.remarks, d.uploaded_at,
                   s.full_name, s.student_id, u.email
            FROM documents d
            JOIN students s ON d.student_id = s.id
            JOIN users u ON s.user_id = u.id
            WHERE d.status = 'pending'
            ORDER BY d.uploaded_at ASC
        `);
        res.json({ success: true, data: docs, total: docs.length });
    } catch (err) { next(err); }
};

