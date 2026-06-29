const db = require('../config/database');

// Category-based waiver percentages
const CATEGORY_WAIVERS = { SC: 50, ST: 50, OBC: 25, EWS: 10, General: 0 };

// ── GET /api/programs ─────────────────────────
exports.getAllPrograms = async (req, res, next) => {
    try {
        const [programs] = await db.query(
            `SELECT p.*,
                    COUNT(DISTINCT b.id) as branch_count,
                    MIN(fs.amount) as min_fee
             FROM programs p
             LEFT JOIN branches b ON p.id = b.program_id AND b.is_active = TRUE
             LEFT JOIN fee_structure fs ON fs.program_id = p.id AND fs.fee_type = 'tuition' AND fs.semester = 1
             WHERE p.is_active = TRUE
             GROUP BY p.id
             ORDER BY p.degree_type, p.program_name`
        );
        res.json({ success: true, data: programs });
    } catch (err) { next(err); }
};

// ── GET /api/programs/:id ─────────────────────
exports.getProgramById = async (req, res, next) => {
    try {
        const [programs] = await db.query('SELECT * FROM programs WHERE id = ? AND is_active = TRUE', [req.params.id]);
        if (!programs.length) return res.status(404).json({ success: false, message: 'Program not found.' });

        const [branches] = await db.query(
            'SELECT * FROM branches WHERE program_id = ? AND is_active = TRUE',
            [req.params.id]
        );
        res.json({ success: true, data: { ...programs[0], branches } });
    } catch (err) { next(err); }
};

// ── GET /api/programs/courses ─────────────────
exports.getCourses = async (req, res, next) => {
    try {
        const { branch_id, semester } = req.query;
        let query = `SELECT c.*, b.branch_name, p.program_name
                     FROM courses c
                     LEFT JOIN branches b ON c.branch_id = b.id
                     LEFT JOIN programs p ON b.program_id = p.id
                     WHERE 1=1`;
        const params = [];
        if (branch_id) { query += ' AND c.branch_id = ?'; params.push(branch_id); }
        if (semester)  { query += ' AND c.semester = ?';  params.push(semester); }
        query += ' ORDER BY c.semester, c.course_type, c.course_code';
        const [courses] = await db.query(query, params);
        res.json({ success: true, data: courses });
    } catch (err) { next(err); }
};

// ── GET /api/programs/courses-by-semester ─────
// Returns courses split into: core / elective / bonus (cgpa-filtered)
exports.getCoursesBySemester = async (req, res, next) => {
    try {
        const { branch_id, semester, cgpa = 0 } = req.query;
        if (!branch_id) return res.status(400).json({ success: false, message: 'branch_id required.' });

        const studentCgpa = parseFloat(cgpa) || 0;

        const [allCourses] = await db.query(
            `SELECT c.id, c.course_code, c.course_name, c.credits, c.course_type,
                    c.is_bonus, c.min_cgpa, c.instructor, c.course_description,
                    c.max_students, c.enrolled_students, c.semester,
                    (c.max_students - c.enrolled_students) as seats_left
             FROM courses c
             WHERE c.branch_id = ? AND c.semester = ?
             ORDER BY c.course_type, c.course_code`,
            [branch_id, semester || 1]
        );

        const core     = allCourses.filter(c => c.course_type === 'core' && !c.is_bonus);
        const elective = allCourses.filter(c => c.course_type === 'elective' && !c.is_bonus);
        const bonus    = allCourses.filter(c => c.is_bonus).map(c => ({
            ...c,
            locked: studentCgpa < parseFloat(c.min_cgpa),
            lock_reason: studentCgpa < parseFloat(c.min_cgpa)
                ? `Requires CGPA ≥ ${c.min_cgpa} (Your CGPA: ${studentCgpa || 'N/A'})`
                : null
        }));

        const totalCoreCredits = core.reduce((s, c) => s + c.credits, 0);

        res.json({
            success: true,
            semester: parseInt(semester) || 1,
            student_cgpa: studentCgpa,
            bonus_eligible: studentCgpa >= 8.0,
            data: { core, elective, bonus },
            total_core_credits: totalCoreCredits
        });
    } catch (err) { next(err); }
};

// ── GET /api/programs/fee-structure ──────────
// Returns itemized fees with category-based waiver applied
exports.getFeeStructure = async (req, res, next) => {
    try {
        const { program_id, branch_id, semester, category = 'General' } = req.query;
        if (!program_id) return res.status(400).json({ success: false, message: 'program_id is required.' });

        let query = `SELECT fs.*, p.program_name, b.branch_name
                     FROM fee_structure fs
                     LEFT JOIN programs p ON fs.program_id = p.id
                     LEFT JOIN branches b ON fs.branch_id = b.id
                     WHERE fs.program_id = ?`;
        const params = [program_id];
        if (branch_id) { query += ' AND fs.branch_id = ?'; params.push(branch_id); }
        if (semester)  { query += ' AND fs.semester = ?';  params.push(semester); }
        query += ' ORDER BY fs.is_mandatory DESC, fs.fee_type';

        const [fees] = await db.query(query, params);

        const waiverPct  = CATEGORY_WAIVERS[category] || 0;
        const totalGross = fees.filter(f => f.is_mandatory).reduce((s, f) => s + parseFloat(f.amount), 0);
        const waiver     = Math.round((totalGross * waiverPct) / 100);
        const totalNet   = totalGross - waiver;

        res.json({
            success: true,
            data: fees,
            summary: {
                gross_total: totalGross,
                category,
                waiver_percent: waiverPct,
                waiver_amount: waiver,
                net_payable: totalNet
            }
        });
    } catch (err) { next(err); }
};
