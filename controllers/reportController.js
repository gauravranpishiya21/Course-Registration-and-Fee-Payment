// ================================================
// REPORT CONTROLLER — CSV/PDF Export for Admin
// ================================================

const db = require('../config/database');

// ── GET /api/reports/students ────────────────────
exports.getStudentReport = async (req, res, next) => {
    try {
        const { format, program_id, status } = req.query;

        let sql = `
            SELECT s.student_id, s.full_name, u.email, s.phone, s.gender, s.category,
                   s.city, s.state,
                   MIN(p.program_name) as program_name,
                   MIN(b.branch_name) as branch_name,
                   MIN(e.academic_year) as academic_year,
                   MIN(e.status) as enrollment_status,
                   COALESCE(SUM(CASE WHEN pay.payment_status='completed' THEN pay.amount ELSE 0 END),0) as total_paid,
                   s.profile_completion, u.is_verified, s.created_at
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
            LEFT JOIN programs p ON e.program_id = p.id
            LEFT JOIN branches b ON e.branch_id = b.id
            LEFT JOIN payments pay ON s.id = pay.student_id
        `;
        const params = [];
        const where = [];
        if (program_id) { where.push('e.program_id = ?'); params.push(program_id); }
        if (status)     { where.push('e.status = ?');     params.push(status); }
        if (where.length) sql += ' WHERE ' + where.join(' AND ');
        sql += ' GROUP BY s.id ORDER BY s.created_at DESC';

        const [rows] = await db.query(sql, params);

        if (format === 'csv') return sendCSV(res, rows, 'students_report');
        res.json({ success: true, data: rows, total: rows.length });
    } catch (e) { next(e); }
};

// ── GET /api/reports/payments ────────────────────
exports.getPaymentReport = async (req, res, next) => {
    try {
        const { format, from, to, status } = req.query;

        let sql = `
            SELECT pay.payment_id, pay.receipt_number, s.full_name, s.student_id,
                   u.email, pay.amount, pay.payment_method, pay.payment_status,
                   pay.payment_date, p.program_name, b.branch_name
            FROM payments pay
            JOIN students s ON pay.student_id = s.id
            JOIN users u ON s.user_id = u.id
            LEFT JOIN enrollments e ON pay.enrollment_id = e.id
            LEFT JOIN programs p ON e.program_id = p.id
            LEFT JOIN branches b ON e.branch_id = b.id
        `;
        const params = [];
        const where = [];
        if (from)   { where.push('DATE(pay.payment_date) >= ?'); params.push(from); }
        if (to)     { where.push('DATE(pay.payment_date) <= ?'); params.push(to); }
        if (status) { where.push('pay.payment_status = ?');      params.push(status); }
        if (where.length) sql += ' WHERE ' + where.join(' AND ');
        sql += ' ORDER BY pay.payment_date DESC';

        const [rows] = await db.query(sql, params);

        const totals = rows.reduce((acc, r) => {
            if (r.payment_status === 'completed') acc.total_collected += Number(r.amount);
            acc.count++;
            return acc;
        }, { total_collected: 0, count: 0 });

        if (format === 'csv') return sendCSV(res, rows, 'payments_report');
        res.json({ success: true, data: rows, summary: totals });
    } catch (e) { next(e); }
};

// ── GET /api/reports/defaulters ──────────────────
exports.getFeeDefaulters = async (req, res, next) => {
    try {
        const { format } = req.query;

        const [rows] = await db.query(`
            SELECT s.student_id, s.full_name, u.email, s.phone,
                   p.program_name, b.branch_name,
                   SUM(fs.amount) as total_fee,
                   COALESCE(SUM(CASE WHEN pay.payment_status='completed' THEN pay.amount ELSE 0 END), 0) as paid_amount,
                   SUM(fs.amount) - COALESCE(SUM(CASE WHEN pay.payment_status='completed' THEN pay.amount ELSE 0 END), 0) as pending_amount
            FROM students s
            JOIN users u ON s.user_id = u.id
            JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
            JOIN programs p ON e.program_id = p.id
            JOIN branches b ON e.branch_id = b.id
            LEFT JOIN fee_structure fs ON fs.program_id = e.program_id AND fs.branch_id = e.branch_id
            LEFT JOIN payments pay ON s.id = pay.student_id
            GROUP BY s.id
            HAVING pending_amount > 0
            ORDER BY pending_amount DESC
        `);

        if (format === 'csv') return sendCSV(res, rows, 'fee_defaulters');
        res.json({ success: true, data: rows, total: rows.length });
    } catch (e) { next(e); }
};

// ── GET /api/reports/activity-logs ───────────────
exports.getActivityLogs = async (req, res, next) => {
    try {
        const { format, module, from, to, limit = 100 } = req.query;

        let sql = `
            SELECT al.id, al.action, al.module, al.description,
                   al.ip_address, al.created_at,
                   u.email as user_email, u.role as user_role
            FROM activity_logs al
            LEFT JOIN users u ON al.user_id = u.id
        `;
        const params = [];
        const where = [];
        if (module) { where.push('al.module = ?');               params.push(module); }
        if (from)   { where.push('DATE(al.created_at) >= ?');    params.push(from); }
        if (to)     { where.push('DATE(al.created_at) <= ?');    params.push(to); }
        if (where.length) sql += ' WHERE ' + where.join(' AND ');
        sql += ` ORDER BY al.created_at DESC LIMIT ${parseInt(limit)}`;

        const [rows] = await db.query(sql, params);

        if (format === 'csv') return sendCSV(res, rows, 'activity_logs');
        res.json({ success: true, data: rows, total: rows.length });
    } catch (e) { next(e); }
};

// ── CSV Helper ────────────────────────────────────
function sendCSV(res, rows, filename) {
    if (!rows.length) {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
        return res.send('No data found');
    }

    const headers = Object.keys(rows[0]);
    const csvLines = [
        headers.join(','),
        ...rows.map(row =>
            headers.map(h => {
                const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
                return `"${val.replace(/"/g, '""')}"`;
            }).join(',')
        )
    ];

    const csv = csvLines.join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}_${new Date().toISOString().slice(0,10)}.csv"`);
    res.send('\uFEFF' + csv); // UTF-8 BOM for Excel compatibility
}
