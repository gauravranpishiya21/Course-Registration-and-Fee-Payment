const db = require('../config/database');
const { sendCounsellingEmail } = require('../utils/emailService');

// ── GET /api/counselling/counsellors ──────────
exports.getCounsellors = async (req, res, next) => {
    try {
        const [counsellors] = await db.query(
            'SELECT * FROM counsellors WHERE is_available = TRUE ORDER BY rating DESC'
        );
        res.json({ success: true, data: counsellors });
    } catch (err) { next(err); }
};

// ── GET /api/counselling/slots ────────────────
exports.getAvailableSlots = async (req, res, next) => {
    try {
        const { date, counsellor_id } = req.query;
        if (!date) return res.status(400).json({ success: false, message: 'date is required (YYYY-MM-DD).' });

        // All time slots
        const allSlots = [
            '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
            '12:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'
        ];

        let query = `SELECT session_time FROM counselling_sessions 
                     WHERE session_date = ? AND status != 'cancelled'`;
        const params = [date];
        if (counsellor_id) { query += ' AND counsellor_id = ?'; params.push(counsellor_id); }

        const [bookedRows] = await db.query(query, params);
        const booked = bookedRows.map(r => r.session_time.substring(0, 5));

        const slots = allSlots.map(time => ({
            time,
            available: !booked.includes(time)
        }));

        res.json({ success: true, date, data: slots });
    } catch (err) { next(err); }
};

// ── POST /api/counselling/book ────────────────
exports.bookSession = async (req, res, next) => {
    try {
        const { counsellor_id, session_date, session_time, mode, topics } = req.body;

        if (!counsellor_id || !session_date || !session_time || !mode) {
            return res.status(400).json({ success: false, message: 'counsellor_id, session_date, session_time, and mode are required.' });
        }

        const [students] = await db.query(
            `SELECT s.id, s.full_name, u.email FROM students s
             JOIN users u ON s.user_id = u.id WHERE s.user_id = ?`, [req.user.id]
        );
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        // Check slot availability
        const [conflict] = await db.query(
            `SELECT id FROM counselling_sessions 
             WHERE counsellor_id = ? AND session_date = ? AND session_time = ? AND status != 'cancelled'`,
            [counsellor_id, session_date, session_time]
        );
        if (conflict.length) {
            return res.status(409).json({ success: false, message: 'This slot is already booked.' });
        }

        // Fetch counsellor name
        const [counsellors] = await db.query('SELECT name FROM counsellors WHERE id = ?', [counsellor_id]);
        const counsellor_name = counsellors.length ? counsellors[0].name : 'Assigned Counsellor';

        const sessionId = `SES${Date.now()}`;
        const modeNote = mode === 'online'
            ? 'Meeting link will be shared by your counsellor before the session.'
            : 'Please arrive at the counselling centre 5 minutes early.';

        await db.query(
            `INSERT INTO counselling_sessions 
             (session_id, student_id, counsellor_id, session_date, session_time, mode, topics)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [sessionId, students[0].id, counsellor_id, session_date, session_time, mode, topics]
        );

        // Notify student in DB
        await db.query(
            `INSERT INTO notifications (user_id, title, message, notification_type)
             VALUES (?, 'Counselling Session Booked', ?, 'counselling')`,
            [req.user.id, `Session with ${counsellor_name} on ${session_date} at ${session_time}. ${modeNote}`]
        );

        // Send confirmation email
        sendCounsellingEmail(students[0].email, {
            counsellor_name,
            session_date,
            session_time,
            mode,
            session_id: sessionId
        }).catch(e => console.error('Counselling email error:', e.message));

        res.status(201).json({
            success: true,
            message: 'Counselling session booked successfully!',
            session_id: sessionId,
            note: modeNote
        });
    } catch (err) { next(err); }
};

// ── GET /api/counselling/my-sessions ──────────
exports.getMySessions = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [sessions] = await db.query(
            `SELECT cs.*, c.name as counsellor_name, c.designation, c.specialization
             FROM counselling_sessions cs
             JOIN counsellors c ON cs.counsellor_id = c.id
             WHERE cs.student_id = ?
             ORDER BY cs.session_date DESC, cs.session_time DESC`,
            [students[0].id]
        );

        res.json({ success: true, data: sessions });
    } catch (err) { next(err); }
};

// ── PUT /api/counselling/cancel/:id ───────────
exports.cancelSession = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        await db.query(
            `UPDATE counselling_sessions SET status = 'cancelled'
             WHERE id = ? AND student_id = ? AND status = 'scheduled'`,
            [req.params.id, students[0].id]
        );

        res.json({ success: true, message: 'Session cancelled successfully.' });
    } catch (err) { next(err); }
};

// ══════════════════════════════════════════════
//  INTERACTIVE COUNSELLING — MESSAGES
// ══════════════════════════════════════════════

// ── POST /api/counselling/sessions/:sessionId/messages ──
exports.sendMessage = async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const { message } = req.body;
        if (!message || !message.trim()) {
            return res.status(400).json({ success: false, message: 'Message cannot be empty.' });
        }

        // Determine sender role
        const role = req.user.role === 'counsellor' ? 'counsellor' : 'student';

        // Validate session exists and user has access
        const [sessions] = await db.query('SELECT id, student_id, counsellor_id FROM counselling_sessions WHERE id = ?', [sessionId]);
        if (!sessions.length) return res.status(404).json({ success: false, message: 'Session not found.' });

        const session = sessions[0];

        // If student, verify they own this session
        if (role === 'student') {
            const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
            if (!students.length || students[0].id !== session.student_id) {
                return res.status(403).json({ success: false, message: 'Access denied.' });
            }
        }

        await db.query(
            `INSERT INTO counselling_messages (session_id, sender_id, sender_role, message)
             VALUES (?, ?, ?, ?)`,
            [sessionId, req.user.id, role, message.trim()]
        );

        res.status(201).json({ success: true, message: 'Message sent.' });
    } catch (err) { next(err); }
};

// ── GET /api/counselling/sessions/:sessionId/messages ──
exports.getMessages = async (req, res, next) => {
    try {
        const { sessionId } = req.params;

        const [messages] = await db.query(
            `SELECT cm.*, 
                    CASE cm.sender_role 
                      WHEN 'student' THEN s.full_name 
                      WHEN 'counsellor' THEN co.name 
                    END as sender_name
             FROM counselling_messages cm
             LEFT JOIN students s ON cm.sender_id = s.user_id
             LEFT JOIN counsellors co ON cm.sender_id = co.id
             WHERE cm.session_id = ?
             ORDER BY cm.created_at ASC`,
            [sessionId]
        );

        res.json({ success: true, data: messages });
    } catch (err) { next(err); }
};

// ══════════════════════════════════════════════
//  COUNSELLING GOALS
// ══════════════════════════════════════════════

// ── POST /api/counselling/goals ──────────────
exports.saveGoals = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const { career_goal, field_of_interest, strengths, weaknesses,
                preferred_courses, short_term_goals, long_term_goals } = req.body;

        await db.query(
            `INSERT INTO counselling_goals 
             (student_id, career_goal, field_of_interest, strengths, weaknesses, preferred_courses, short_term_goals, long_term_goals)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE 
                career_goal=VALUES(career_goal), field_of_interest=VALUES(field_of_interest),
                strengths=VALUES(strengths), weaknesses=VALUES(weaknesses),
                preferred_courses=VALUES(preferred_courses), short_term_goals=VALUES(short_term_goals),
                long_term_goals=VALUES(long_term_goals)`,
            [students[0].id, career_goal, field_of_interest, strengths, weaknesses,
             preferred_courses, short_term_goals, long_term_goals]
        );

        res.json({ success: true, message: 'Goals saved successfully.' });
    } catch (err) { next(err); }
};

// ── GET /api/counselling/goals ───────────────
exports.getGoals = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [goals] = await db.query(
            'SELECT * FROM counselling_goals WHERE student_id = ?',
            [students[0].id]
        );

        res.json({ success: true, data: goals[0] || null });
    } catch (err) { next(err); }
};

// ══════════════════════════════════════════════
//  COUNSELLING CLEARANCE
// ══════════════════════════════════════════════

// ── POST /api/counselling/clear/:studentId ───
// Counsellor or admin clears student for enrollment
exports.clearStudent = async (req, res, next) => {
    try {
        const { studentId } = req.params;
        const { recommendations } = req.body;

        // Update counselling_cleared flag
        await db.query(
            'UPDATE students SET counselling_cleared = TRUE WHERE id = ?',
            [studentId]
        );

        // Save recommendations if provided
        if (recommendations) {
            await db.query(
                `UPDATE counselling_goals SET counsellor_recommendations = ? WHERE student_id = ?`,
                [recommendations, studentId]
            );
        }

        // Notify student
        const [students] = await db.query('SELECT user_id FROM students WHERE id = ?', [studentId]);
        if (students.length) {
            await db.query(
                `INSERT INTO notifications (user_id, title, message, notification_type)
                 VALUES (?, 'Counselling Cleared! ✅', 'Your counsellor has cleared you for course enrollment. You may now proceed to register for courses.', 'counselling')`,
                [students[0].user_id]
            );
        }

        res.json({ success: true, message: 'Student cleared for enrollment.' });
    } catch (err) { next(err); }
};

// ── GET /api/counselling/clearance-status ────
exports.getClearanceStatus = async (req, res, next) => {
    try {
        const [students] = await db.query(
            'SELECT id, counselling_cleared FROM students WHERE user_id = ?',
            [req.user.id]
        );
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        // Also get completed sessions count
        const [sessionCount] = await db.query(
            `SELECT COUNT(*) as total, 
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
             FROM counselling_sessions WHERE student_id = ?`,
            [students[0].id]
        );

        res.json({
            success: true,
            data: {
                cleared: !!students[0].counselling_cleared,
                total_sessions: sessionCount[0].total,
                completed_sessions: sessionCount[0].completed
            }
        });
    } catch (err) { next(err); }
};

// ── PUT /api/counselling/complete/:id ────────
// Mark a session as completed (counsellor/admin)
exports.completeSession = async (req, res, next) => {
    try {
        const { notes, feedback } = req.body;
        await db.query(
            `UPDATE counselling_sessions SET status = 'completed', notes = ?, feedback = ?, completed_at = NOW()
             WHERE id = ?`,
            [notes || null, feedback || null, req.params.id]
        );
        res.json({ success: true, message: 'Session marked as completed.' });
    } catch (err) { next(err); }
};

// ── POST /api/counselling/recommend ──────────
// AI-style recommendation based on questionnaire answers
exports.getRecommendations = async (req, res, next) => {
    try {
        const { answers } = req.body; // { q1: 'option', q2: 'option', ... }
        if (!answers) return res.status(400).json({ success: false, message: 'Answers are required.' });

        // Fetch all programs and branches from DB
        const [programs] = await db.query(
            `SELECT p.id AS program_id, p.program_code, p.program_name, p.degree_type,
                    p.duration_years, p.total_semesters, p.available_seats,
                    p.eligibility_criteria
             FROM programs p WHERE p.available_seats > 0`
        );
        const [branches] = await db.query(
            `SELECT b.id AS branch_id, b.branch_code, b.branch_name, b.program_id,
                    b.available_seats, b.cutoff_percentile
             FROM branches b WHERE b.available_seats > 0`
        );

        // ── Rule-based scoring engine ──
        const programScores = {};
        const branchScores = {};

        // Helper to add score
        const addProgramScore = (code, pts, reason) => {
            if (!programScores[code]) programScores[code] = { score: 0, reasons: [] };
            programScores[code].score += pts;
            programScores[code].reasons.push(reason);
        };
        const addBranchScore = (code, pts, reason) => {
            if (!branchScores[code]) branchScores[code] = { score: 0, reasons: [] };
            branchScores[code].score += pts;
            branchScores[code].reasons.push(reason);
        };

        // Q1: Primary interest area
        const interestMap = {
            'technology':    { programs: ['BTECH', 'BCA'], branches: ['CSE', 'ECE'], pts: 30 },
            'science':       { programs: ['BTECH'], branches: ['CHE', 'EE'], pts: 25 },
            'engineering':   { programs: ['BTECH'], branches: ['ME', 'CE', 'EE'], pts: 30 },
            'design':        { programs: ['BARCH'], branches: [], pts: 30 },
            'business':      { programs: ['BCA', 'MCA'], branches: [], pts: 20 },
            'research':      { programs: ['MTECH'], branches: ['CSE', 'ECE'], pts: 25 },
        };
        if (answers.interest && interestMap[answers.interest]) {
            const m = interestMap[answers.interest];
            m.programs.forEach(p => addProgramScore(p, m.pts, `Matches your primary interest in ${answers.interest}`));
            m.branches.forEach(b => addBranchScore(b, m.pts, `Aligns with ${answers.interest} interest`));
        }

        // Q2: Favorite subjects
        const subjectMap = {
            'mathematics':   { branches: ['CSE', 'ECE', 'EE'], pts: 20 },
            'physics':       { branches: ['ME', 'CE', 'EE', 'ECE'], pts: 20 },
            'chemistry':     { branches: ['CHE'], pts: 25 },
            'computers':     { branches: ['CSE'], programs: ['BCA', 'MCA'], pts: 25 },
            'biology':       { branches: [], pts: 5 },
            'arts':          { branches: [], programs: ['BARCH'], pts: 20 },
        };
        if (answers.subjects && Array.isArray(answers.subjects)) {
            answers.subjects.forEach(sub => {
                if (subjectMap[sub]) {
                    const m = subjectMap[sub];
                    (m.branches || []).forEach(b => addBranchScore(b, m.pts, `Strong in ${sub}`));
                    (m.programs || []).forEach(p => addProgramScore(p, m.pts, `${sub} strength aligns`));
                }
            });
        }

        // Q3: Career vision
        const careerMap = {
            'software_engineer':  { programs: ['BTECH', 'BCA'], branches: ['CSE'], pts: 30 },
            'data_scientist':     { programs: ['BTECH', 'MCA'], branches: ['CSE'], pts: 25 },
            'hardware_engineer':  { programs: ['BTECH'], branches: ['ECE', 'EE'], pts: 30 },
            'civil_engineer':     { programs: ['BTECH'], branches: ['CE'], pts: 30 },
            'architect':          { programs: ['BARCH'], branches: [], pts: 35 },
            'researcher':         { programs: ['MTECH'], branches: ['CSE', 'ECE'], pts: 25 },
            'entrepreneur':       { programs: ['BTECH', 'BCA'], branches: ['CSE'], pts: 15 },
            'mechanical_engineer':{ programs: ['BTECH'], branches: ['ME'], pts: 30 },
        };
        if (answers.career && careerMap[answers.career]) {
            const m = careerMap[answers.career];
            m.programs.forEach(p => addProgramScore(p, m.pts, `Best path for ${answers.career.replace(/_/g, ' ')}`));
            m.branches.forEach(b => addBranchScore(b, m.pts, `Directly leads to ${answers.career.replace(/_/g, ' ')} career`));
        }

        // Q4: Degree preference
        const degreeMap = {
            'ug': { programs: ['BTECH', 'BCA', 'BARCH'], pts: 15 },
            'pg': { programs: ['MTECH', 'MCA'], pts: 15 },
        };
        if (answers.degree_pref && degreeMap[answers.degree_pref]) {
            degreeMap[answers.degree_pref].programs.forEach(p =>
                addProgramScore(p, 15, `Matches your ${answers.degree_pref.toUpperCase()} preference`)
            );
        }

        // Q5: Work style
        const styleMap = {
            'coding':     { branches: ['CSE'], programs: ['BCA', 'MCA'], pts: 15 },
            'hands_on':   { branches: ['ME', 'CE', 'EE', 'CHE'], pts: 15 },
            'creative':   { programs: ['BARCH'], branches: [], pts: 15 },
            'analytical':  { branches: ['CSE', 'ECE'], pts: 10 },
            'fieldwork':  { branches: ['CE', 'ME'], pts: 10 },
        };
        if (answers.work_style && styleMap[answers.work_style]) {
            const m = styleMap[answers.work_style];
            (m.branches || []).forEach(b => addBranchScore(b, m.pts, `Suits your ${answers.work_style.replace(/_/g, ' ')} work style`));
            (m.programs || []).forEach(p => addProgramScore(p, m.pts, `Fits ${answers.work_style.replace(/_/g, ' ')} preference`));
        }

        // Q6: Duration preference
        if (answers.duration) {
            if (answers.duration === '3_years') addProgramScore('BCA', 10, 'Matches 3-year duration preference');
            if (answers.duration === '4_years') addProgramScore('BTECH', 10, 'Matches 4-year duration preference');
            if (answers.duration === '5_years') addProgramScore('BARCH', 10, 'Matches 5-year duration preference');
            if (answers.duration === '2_years') { addProgramScore('MTECH', 10, 'Matches 2-year PG preference'); addProgramScore('MCA', 10, 'Matches 2-year PG preference'); }
        }

        // ── Build ranked recommendations ──
        const recommendations = [];
        const maxProgScore = Math.max(...Object.values(programScores).map(v => v.score), 1);

        programs.forEach(prog => {
            const ps = programScores[prog.program_code] || { score: 0, reasons: ['General program'] };
            const matchPct = Math.min(Math.round((ps.score / maxProgScore) * 100), 99);
            const progBranches = branches
                .filter(b => b.program_id === prog.program_id)
                .map(b => {
                    const bs = branchScores[b.branch_code] || { score: 0, reasons: [] };
                    return { ...b, match_score: bs.score, reasons: bs.reasons };
                })
                .sort((a, b) => b.match_score - a.match_score);

            recommendations.push({
                program: prog,
                match_percentage: matchPct,
                reasons: ps.reasons,
                branches: progBranches,
                top_branch: progBranches.length ? progBranches[0] : null,
            });
        });

        recommendations.sort((a, b) => b.match_percentage - a.match_percentage);

        res.json({
            success: true,
            data: {
                recommendations,
                analysis: {
                    interest: answers.interest,
                    career: answers.career,
                    top_match: recommendations[0]?.program?.program_name || 'N/A',
                    confidence: recommendations[0]?.match_percentage || 0,
                }
            }
        });
    } catch (err) { next(err); }
};
