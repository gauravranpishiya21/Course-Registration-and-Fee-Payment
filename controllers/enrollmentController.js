const db  = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const generateEnrollmentId = () => {
    const year  = new Date().getFullYear().toString().slice(-2);
    const rand  = Math.floor(100000 + Math.random() * 900000);
    return `ENR${year}${rand}`;
};

// ── POST /api/enrollment/register ────────────
exports.registerEnrollment = async (req, res, next) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const { program_id, branch_id, admission_type = 'regular', quota = 'state' } = req.body;

        if (!program_id || !branch_id) {
            return res.status(400).json({ success: false, message: 'program_id and branch_id are required.' });
        }

        // Get student
        const [students] = await conn.query('SELECT id, full_name FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student profile not found.' });
        const student = students[0];

        // Check already enrolled in same program
        const [existing] = await conn.query(
            `SELECT id FROM enrollments WHERE student_id = ? AND program_id = ? AND status = 'active'`,
            [student.id, program_id]
        );
        if (existing.length) {
            await conn.rollback();
            return res.status(409).json({ success: false, message: 'Already enrolled in this program.' });
        }

        // ── Degree-level conflict check ──────────────
        // Get degree_type of the program being applied to
        const [targetProg] = await conn.query(
            'SELECT degree_type, program_name FROM programs WHERE id = ?', [program_id]
        );
        if (!targetProg.length) {
            await conn.rollback();
            return res.status(404).json({ success: false, message: 'Program not found.' });
        }

        // Check if student already has an active enrollment at the same degree level
        const [degreeConflict] = await conn.query(
            `SELECT e.id, p.program_name, p.degree_type, b.branch_name
             FROM enrollments e
             JOIN programs p ON e.program_id = p.id
             JOIN branches b ON e.branch_id = b.id
             WHERE e.student_id = ? AND p.degree_type = ? AND e.status = 'active'`,
            [student.id, targetProg[0].degree_type]
        );
        if (degreeConflict.length) {
            await conn.rollback();
            const existing = degreeConflict[0];
            return res.status(409).json({
                success: false,
                message: `You are already enrolled in a ${existing.degree_type} program: ${existing.program_name} (${existing.branch_name}). You cannot enroll in another ${existing.degree_type} program simultaneously.`,
                conflict: {
                    enrolled_program: existing.program_name,
                    enrolled_branch: existing.branch_name,
                    degree_type: existing.degree_type
                }
            });
        }

        // Check seat availability
        const [branches] = await conn.query(
            'SELECT available_seats, branch_name FROM branches WHERE id = ? FOR UPDATE',
            [branch_id]
        );
        if (!branches.length || branches[0].available_seats <= 0) {
            await conn.rollback();
            return res.status(400).json({ success: false, message: 'No seats available in selected branch.' });
        }

        const enrollmentId = generateEnrollmentId();
        const academicYear = `${new Date().getFullYear()}-${(new Date().getFullYear() + 1).toString().slice(-2)}`;

        // Create enrollment
        const [result] = await conn.query(
            `INSERT INTO enrollments (enrollment_id, student_id, program_id, branch_id, academic_year, admission_type, quota, enrollment_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())`,
            [enrollmentId, student.id, program_id, branch_id, academicYear, admission_type, quota]
        );

        // Reduce available seats
        await conn.query('UPDATE branches SET available_seats = available_seats - 1 WHERE id = ?', [branch_id]);
        await conn.query('UPDATE programs SET available_seats = available_seats - 1 WHERE id = ?', [program_id]);

        // Auto-register semester 1 courses
        const [courses] = await conn.query(
            'SELECT id FROM courses WHERE branch_id = ? AND semester = 1',
            [branch_id]
        );
        for (const course of courses) {
            await conn.query(
                `INSERT IGNORE INTO course_registrations (enrollment_id, course_id, academic_year, semester)
                 VALUES (?, ?, ?, 1)`,
                [result.insertId, course.id, academicYear]
            );
        }

        // Create notification
        await conn.query(
            `INSERT INTO notifications (user_id, title, message, notification_type)
             VALUES (?, 'Enrollment Successful!', ?, 'enrollment')`,
            [req.user.id, `Your enrollment ID is ${enrollmentId}. Welcome to the program!`]
        );

        await conn.commit();

        res.status(201).json({
            success: true,
            message: 'Enrollment registered successfully!',
            enrollment_id: enrollmentId,
            data: {
                enrollment_id: enrollmentId,
                academic_year: academicYear,
            }
        });
    } catch (err) {
        await conn.rollback();
        next(err);
    } finally {
        conn.release();
    }
};

// ── GET /api/enrollment/status ────────────────
exports.getEnrollmentStatus = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [enrollments] = await db.query(
            `SELECT e.*, p.program_name, p.degree_type, b.branch_name,
                    COUNT(cr.id) as courses_registered
             FROM enrollments e
             LEFT JOIN programs p ON e.program_id = p.id
             LEFT JOIN branches b ON e.branch_id = b.id
             LEFT JOIN course_registrations cr ON e.id = cr.enrollment_id AND cr.status = 'registered'
             WHERE e.student_id = ?
             GROUP BY e.id
             ORDER BY e.created_at DESC`,
            [students[0].id]
        );

        res.json({ success: true, data: enrollments });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/enrollment/courses ───────────────
exports.getRegisteredCourses = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [courses] = await db.query(
            `SELECT cr.*, c.course_code, c.course_name, c.credits, c.course_type,
                    c.semester, c.is_bonus, c.instructor
             FROM course_registrations cr
             JOIN courses c ON cr.course_id = c.id
             JOIN enrollments e ON cr.enrollment_id = e.id
             WHERE e.student_id = ? AND cr.status = 'registered'
             ORDER BY cr.semester, c.course_type, c.course_code`,
            [students[0].id]
        );
        res.json({ success: true, data: courses });
    } catch (err) { next(err); }
};

// ── GET /api/enrollment/history ───────────────
// Full academic timeline for student profile
exports.getStudentHistory = async (req, res, next) => {
    try {
        const [students] = await db.query(
            'SELECT id, student_id, full_name, category FROM students WHERE user_id = ?',
            [req.user.id]
        );
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });
        const student = students[0];

        // All enrollments
        const [enrollments] = await db.query(
            `SELECT e.id, e.enrollment_id, e.semester, e.current_semester, e.cgpa,
                    e.academic_year, e.status, e.enrollment_date, e.admission_type,
                    p.program_name, p.degree_type, p.duration_years, p.total_semesters,
                    b.branch_name
             FROM enrollments e
             JOIN programs p ON e.program_id = p.id
             JOIN branches b ON e.branch_id = b.id
             WHERE e.student_id = ?
             ORDER BY e.created_at DESC`,
            [student.id]
        );

        // For each enrollment, fetch its courses
        for (const enr of enrollments) {
            const [courses] = await db.query(
                `SELECT cr.semester, cr.status,
                        c.course_code, c.course_name, c.credits, c.course_type, c.is_bonus, c.instructor
                 FROM course_registrations cr
                 JOIN courses c ON cr.course_id = c.id
                 WHERE cr.enrollment_id = ?
                 ORDER BY cr.semester, c.course_type`,
                [enr.id]
            );
            // Group courses by semester
            const bySem = {};
            courses.forEach(c => {
                if (!bySem[c.semester]) bySem[c.semester] = [];
                bySem[c.semester].push(c);
            });
            enr.semester_courses = bySem;
            enr.total_credits = courses.reduce((s, c) => s + (c.credits || 0), 0);
        }

        // All payments
        const [payments] = await db.query(
            `SELECT payment_id, amount, payment_method, payment_status,
                    receipt_number, payment_date
             FROM payments
             WHERE student_id = ?
             ORDER BY payment_date DESC`,
            [student.id]
        );

        // All documents
        const [documents] = await db.query(
            `SELECT document_type, file_name, status, remarks, uploaded_at, verified_at
             FROM documents
             WHERE student_id = ?
             ORDER BY uploaded_at DESC`,
            [student.id]
        );

        const totalPaid = payments
            .filter(p => p.payment_status === 'completed')
            .reduce((s, p) => s + parseFloat(p.amount), 0);

        res.json({
            success: true,
            data: {
                student,
                enrollments,
                payments,
                documents,
                summary: {
                    total_paid: totalPaid,
                    total_enrollments: enrollments.length,
                    docs_approved: documents.filter(d => d.status === 'approved').length,
                    docs_pending: documents.filter(d => d.status === 'pending').length
                }
            }
        });
    } catch (err) { next(err); }
};

// ── POST /api/enrollment/register-courses ─────
// Register elective/bonus courses after initial enrollment
exports.registerCourses = async (req, res, next) => {
    try {
        const { enrollment_id, course_ids, semester } = req.body;
        if (!enrollment_id || !course_ids?.length) {
            return res.status(400).json({ success: false, message: 'enrollment_id and course_ids required.' });
        }

        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        // Verify enrollment belongs to student
        const [enrCheck] = await db.query(
            'SELECT id, cgpa, academic_year FROM enrollments WHERE enrollment_id = ? AND student_id = ?',
            [enrollment_id, students[0].id]
        );
        if (!enrCheck.length) return res.status(404).json({ success: false, message: 'Enrollment not found.' });

        const enr = enrCheck[0];
        const studentCgpa = parseFloat(enr.cgpa) || 0;

        let registered = 0;
        for (const courseId of course_ids) {
            // Check if bonus course — validate CGPA
            const [courseInfo] = await db.query('SELECT is_bonus, min_cgpa FROM courses WHERE id = ?', [courseId]);
            if (courseInfo.length && courseInfo[0].is_bonus && studentCgpa < parseFloat(courseInfo[0].min_cgpa)) {
                continue; // Skip bonus courses if CGPA insufficient
            }
            try {
                await db.query(
                    `INSERT IGNORE INTO course_registrations (enrollment_id, course_id, academic_year, semester)
                     VALUES (?, ?, ?, ?)`,
                    [enr.id, courseId, enr.academic_year, semester || 1]
                );
                await db.query('UPDATE courses SET enrolled_students = enrolled_students + 1 WHERE id = ?', [courseId]);
                registered++;
            } catch (e) { /* duplicate — skip */ }
        }

        res.json({ success: true, message: `${registered} course(s) registered successfully.`, registered });
    } catch (err) { next(err); }
};
