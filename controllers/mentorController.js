const db = require('../config/database');

// ══════════════════════════════════════════════
//  MENTOR SYSTEM CONTROLLER
// ══════════════════════════════════════════════

// ── GET /api/mentors/my-mentor ───────────────
// Get the assigned mentor for the logged-in student
exports.getMyMentor = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [assignments] = await db.query(
            `SELECT ma.*, m.name as mentor_name, m.designation, m.department,
                    m.specialization, m.email as mentor_email, m.phone as mentor_phone,
                    m.experience_years, m.photo_url as mentor_photo
             FROM mentor_assignments ma
             JOIN mentors m ON ma.mentor_id = m.id
             WHERE ma.student_id = ? AND ma.status = 'active'
             LIMIT 1`,
            [students[0].id]
        );

        if (!assignments.length) {
            return res.json({ success: true, data: null, message: 'No mentor assigned yet. Complete counselling and enrollment first.' });
        }

        const assignment = assignments[0];

        // Get fellow mentees (other students with same mentor)
        const [mentees] = await db.query(
            `SELECT s.full_name, s.student_id, s.phone, u.email,
                    p.program_name, b.branch_name
             FROM mentor_assignments ma
             JOIN students s ON ma.student_id = s.id
             JOIN users u ON s.user_id = u.id
             LEFT JOIN enrollments e ON ma.enrollment_id = e.id
             LEFT JOIN programs p ON e.program_id = p.id
             LEFT JOIN branches b ON e.branch_id = b.id
             WHERE ma.mentor_id = ? AND ma.status = 'active'
             ORDER BY s.full_name`,
            [assignment.mentor_id]
        );

        res.json({
            success: true,
            data: {
                mentor: assignment,
                mentees: mentees,
                total_mentees: mentees.length
            }
        });
    } catch (err) { next(err); }
};

// ── POST /api/mentors/messages ───────────────
// Send a message to/from mentor
exports.sendMessage = async (req, res, next) => {
    try {
        const { message } = req.body;
        if (!message || !message.trim()) {
            return res.status(400).json({ success: false, message: 'Message cannot be empty.' });
        }

        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        // Get active assignment
        const [assignments] = await db.query(
            `SELECT id, mentor_id FROM mentor_assignments WHERE student_id = ? AND status = 'active' LIMIT 1`,
            [students[0].id]
        );
        if (!assignments.length) {
            return res.status(404).json({ success: false, message: 'No active mentor assignment found.' });
        }

        await db.query(
            `INSERT INTO mentor_messages (assignment_id, sender_id, sender_role, message)
             VALUES (?, ?, 'student', ?)`,
            [assignments[0].id, req.user.id, message.trim()]
        );

        res.status(201).json({ success: true, message: 'Message sent to mentor.' });
    } catch (err) { next(err); }
};

// ── GET /api/mentors/messages ────────────────
// Get message history with mentor
exports.getMessages = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [assignments] = await db.query(
            `SELECT id FROM mentor_assignments WHERE student_id = ? AND status = 'active' LIMIT 1`,
            [students[0].id]
        );
        if (!assignments.length) {
            return res.json({ success: true, data: [] });
        }

        const [messages] = await db.query(
            `SELECT mm.*, 
                    CASE mm.sender_role 
                      WHEN 'student' THEN s.full_name 
                      WHEN 'mentor' THEN m.name 
                    END as sender_name
             FROM mentor_messages mm
             LEFT JOIN students s ON mm.sender_role = 'student' AND mm.sender_id = s.user_id
             LEFT JOIN mentor_assignments ma ON mm.assignment_id = ma.id
             LEFT JOIN mentors m ON mm.sender_role = 'mentor' AND ma.mentor_id = m.id
             WHERE mm.assignment_id = ?
             ORDER BY mm.created_at ASC`,
            [assignments[0].id]
        );

        // Mark unread messages as read
        await db.query(
            `UPDATE mentor_messages SET is_read = TRUE 
             WHERE assignment_id = ? AND sender_role = 'mentor' AND is_read = FALSE`,
            [assignments[0].id]
        );

        res.json({ success: true, data: messages });
    } catch (err) { next(err); }
};

// ── GET /api/mentors/list ────────────────────
// List all mentors (admin use)
exports.listMentors = async (req, res, next) => {
    try {
        const [mentors] = await db.query(
            `SELECT m.*, 
                    (SELECT COUNT(*) FROM mentor_assignments ma WHERE ma.mentor_id = m.id AND ma.status = 'active') as active_students
             FROM mentors m
             ORDER BY m.name`
        );
        res.json({ success: true, data: mentors });
    } catch (err) { next(err); }
};

// ── Helper: Auto-assign mentor after enrollment ──
// Called from enrollmentController
exports.autoAssignMentor = async (conn, studentId, enrollmentId) => {
    try {
        // Check if student already has an active mentor
        const [existing] = await conn.query(
            `SELECT id FROM mentor_assignments WHERE student_id = ? AND status = 'active'`,
            [studentId]
        );
        if (existing.length) return null; // Already has a mentor

        // Find a mentor with fewer than 5 active students
        const [availableMentors] = await conn.query(
            `SELECT m.id, m.name, 
                    (SELECT COUNT(*) FROM mentor_assignments ma WHERE ma.mentor_id = m.id AND ma.status = 'active') as active_count
             FROM mentors m
             WHERE m.is_available = TRUE
             HAVING active_count < m.max_students
             ORDER BY active_count ASC
             LIMIT 1`
        );

        if (!availableMentors.length) return null; // No available mentors

        const mentor = availableMentors[0];

        // Create assignment
        await conn.query(
            `INSERT INTO mentor_assignments (mentor_id, student_id, enrollment_id)
             VALUES (?, ?, ?)`,
            [mentor.id, studentId, enrollmentId]
        );

        // Update mentor's current_students count
        await conn.query(
            `UPDATE mentors SET current_students = current_students + 1 WHERE id = ?`,
            [mentor.id]
        );

        // Get student's user_id for notification
        const [studentUser] = await conn.query('SELECT user_id FROM students WHERE id = ?', [studentId]);
        if (studentUser.length) {
            await conn.query(
                `INSERT INTO notifications (user_id, title, message, notification_type)
                 VALUES (?, 'Mentor Assigned! 🎓', ?, 'general')`,
                [studentUser[0].user_id, `${mentor.name} has been assigned as your academic mentor. Visit "My Mentor" to connect.`]
            );
        }

        return mentor;
    } catch (err) {
        console.error('Auto-assign mentor error:', err.message);
        return null;
    }
};
