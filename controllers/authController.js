const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

// ── Helpers ────────────────────────────────────
const generateToken = (user) =>
    jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRES || '7d' }
    );

const generateStudentId = () => {
    const year = new Date().getFullYear().toString().slice(-2);
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `STU${year}${rand}`;
};

// ── POST /api/auth/register ───────────────────
exports.register = async (req, res, next) => {
    try {
        const { email, password, full_name, phone, dob, gender } = req.body;

        if (!email || !password || !full_name || !phone || !dob || !gender) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        // Check existing user
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length) {
            return res.status(409).json({ success: false, message: 'Email already registered.' });
        }

        const hashed = await bcrypt.hash(password, 12);

        // Create user (auto-verified)
        const [userResult] = await db.query(
            'INSERT INTO users (email, password, role, is_verified) VALUES (?, ?, "student", TRUE)',
            [email, hashed]
        );
        const userId = userResult.insertId;

        // Create student profile
        const studentId = generateStudentId();
        await db.query(
            `INSERT INTO students (user_id, student_id, full_name, phone, dob, gender)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [userId, studentId, full_name, phone, dob, gender]
        );

        const [users] = await db.query('SELECT * FROM users WHERE id = ?', [userId]);
        const token = generateToken(users[0]);

        res.status(201).json({
            success: true,
            message: 'Registration successful! Welcome aboard.',
            token,
            user: { id: userId, email, role: 'student', student_id: studentId, full_name }
        });
    } catch (err) {
        next(err);
    }
};

// ── POST /api/auth/login ──────────────────────
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        const [users] = await db.query('SELECT * FROM users WHERE email = ? AND is_active = TRUE', [email]);
        if (!users.length) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const user = users[0];
        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        // Update last login
        await db.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

        // Get student info if role is student
        let studentInfo = {};
        if (user.role === 'student') {
            const [students] = await db.query(
                'SELECT student_id, full_name, phone, profile_completion FROM students WHERE user_id = ?',
                [user.id]
            );
            if (students.length) studentInfo = students[0];
        }

        const token = generateToken(user);

        res.json({
            success: true,
            message: 'Login successful!',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                is_verified: user.is_verified,
                ...studentInfo
            }
        });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/auth/me ──────────────────────────
exports.getMe = async (req, res, next) => {
    try {
        const [users] = await db.query(
            'SELECT id, email, role, is_verified, created_at, last_login FROM users WHERE id = ?',
            [req.user.id]
        );
        if (!users.length) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        let studentInfo = {};
        if (users[0].role === 'student') {
            const [students] = await db.query(
                `SELECT s.*, 
                        e.enrollment_id, e.academic_year,
                        p.program_name, b.branch_name
                 FROM students s
                 LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
                 LEFT JOIN programs p ON e.program_id = p.id
                 LEFT JOIN branches b ON e.branch_id = b.id
                 WHERE s.user_id = ?`,
                [req.user.id]
            );
            if (students.length) studentInfo = students[0];
        }

        res.json({ success: true, user: { ...users[0], ...studentInfo } });
    } catch (err) {
        next(err);
    }
};

// ── POST /api/auth/change-password ───────────
exports.changePassword = async (req, res, next) => {
    try {
        const { current_password, new_password } = req.body;
        const [users] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);

        const match = await bcrypt.compare(current_password, users[0].password);
        if (!match) return res.status(400).json({ success: false, message: 'Current password is incorrect.' });

        const hashed = await bcrypt.hash(new_password, 12);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);

        res.json({ success: true, message: 'Password changed successfully.' });
    } catch (err) {
        next(err);
    }
};
