const db = require('../config/database');

// ── GET /api/students/profile ─────────────────
exports.getProfile = async (req, res, next) => {
    try {
        const [students] = await db.query(
            `SELECT s.*,
                    c10.board as board_10, c10.percentage as pct_10, c10.passing_year as year_10,
                    c12.board as board_12, c12.percentage as pct_12, c12.stream,
                    ee.exam_type, ee.percentile, ee.rank as entrance_rank
             FROM students s
             LEFT JOIN class_10th c10 ON s.id = c10.student_id
             LEFT JOIN class_12th c12 ON s.id = c12.student_id
             LEFT JOIN entrance_exams ee ON s.id = ee.student_id
             WHERE s.user_id = ?`,
            [req.user.id]
        );

        if (!students.length) {
            return res.status(404).json({ success: false, message: 'Student profile not found.' });
        }

        res.json({ success: true, data: students[0] });
    } catch (err) {
        next(err);
    }
};

// ── PUT /api/students/profile ─────────────────
exports.updateProfile = async (req, res, next) => {
    try {
        const {
            full_name, phone, alternate_phone, dob, gender, blood_group,
            category, nationality, religion,
            address_line1, address_line2, city, state, pincode,
            guardian_name, guardian_relation, guardian_phone, guardian_email,
            guardian_occupation, annual_income, aadhaar_number
        } = req.body;

        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const studentId = students[0].id;

        await db.query(
            `UPDATE students SET
                full_name=?, phone=?, alternate_phone=?, dob=?, gender=?,
                blood_group=?, category=?, nationality=?, religion=?,
                address_line1=?, address_line2=?, city=?, state=?, pincode=?,
                guardian_name=?, guardian_relation=?, guardian_phone=?,
                guardian_email=?, guardian_occupation=?, annual_income=?,
                aadhaar_number=?, profile_completion=80
             WHERE id=?`,
            [full_name, phone, alternate_phone, dob, gender,
             blood_group, category, nationality, religion,
             address_line1, address_line2, city, state, pincode,
             guardian_name, guardian_relation, guardian_phone,
             guardian_email, guardian_occupation, annual_income,
             aadhaar_number, studentId]
        );

        res.json({ success: true, message: 'Profile updated successfully.' });
    } catch (err) {
        next(err);
    }
};

// ── POST /api/students/qualifications ─────────
exports.saveQualifications = async (req, res, next) => {
    try {
        const { class_10, class_12, entrance_exam } = req.body;
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });
        const studentId = students[0].id;

        if (class_10) {
            await db.query(
                `INSERT INTO class_10th (student_id, board, school_name, passing_year, percentage, marks_obtained, total_marks, roll_number)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE board=VALUES(board), school_name=VALUES(school_name),
                 passing_year=VALUES(passing_year), percentage=VALUES(percentage),
                 marks_obtained=VALUES(marks_obtained), total_marks=VALUES(total_marks), roll_number=VALUES(roll_number)`,
                [studentId, class_10.board, class_10.school_name, class_10.passing_year,
                 class_10.percentage, class_10.marks_obtained, class_10.total_marks, class_10.roll_number]
            );
        }

        if (class_12) {
            await db.query(
                `INSERT INTO class_12th (student_id, board, school_name, stream, passing_year, percentage, marks_obtained, total_marks, roll_number, physics_marks, chemistry_marks, maths_marks)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE board=VALUES(board), school_name=VALUES(school_name), stream=VALUES(stream),
                 passing_year=VALUES(passing_year), percentage=VALUES(percentage)`,
                [studentId, class_12.board, class_12.school_name, class_12.stream,
                 class_12.passing_year, class_12.percentage, class_12.marks_obtained,
                 class_12.total_marks, class_12.roll_number,
                 class_12.physics_marks, class_12.chemistry_marks, class_12.maths_marks]
            );
        }

        if (entrance_exam) {
            await db.query(
                `INSERT INTO entrance_exams (student_id, exam_type, exam_year, roll_number, percentile, rank, score, total_score)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [studentId, entrance_exam.exam_type, entrance_exam.exam_year,
                 entrance_exam.roll_number, entrance_exam.percentile,
                 entrance_exam.rank, entrance_exam.score, entrance_exam.total_score]
            );
        }

        // Update profile completion
        await db.query('UPDATE students SET profile_completion = 100 WHERE id = ?', [studentId]);

        res.json({ success: true, message: 'Qualifications saved successfully.' });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/students/documents ───────────────
exports.getDocuments = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [docs] = await db.query(
            'SELECT * FROM documents WHERE student_id = ? ORDER BY uploaded_at DESC',
            [students[0].id]
        );
        res.json({ success: true, data: docs });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/students/notifications ───────────
exports.getNotifications = async (req, res, next) => {
    try {
        const [notifs] = await db.query(
            'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
            [req.user.id]
        );
        res.json({ success: true, data: notifs });
    } catch (err) {
        next(err);
    }
};

// ── GET /api/students/profile-completion ──────
exports.getProfileCompletion = async (req, res, next) => {
    try {
        const [students] = await db.query(
            `SELECT s.full_name, s.phone, s.dob, s.gender, s.address_line1,
                    s.city, s.state, s.pincode, s.guardian_name, s.photo_url,
                    s.aadhaar_number, s.category,
                    e.id as enrollment_id
             FROM students s
             LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
             WHERE s.user_id = ?`, [req.user.id]
        );
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const s = students[0];
        const checks = [
            { field: 'Full Name',        done: !!s.full_name },
            { field: 'Phone Number',     done: !!s.phone },
            { field: 'Date of Birth',    done: !!s.dob },
            { field: 'Gender',           done: !!s.gender },
            { field: 'Category',         done: !!s.category },
            { field: 'Address',          done: !!s.address_line1 },
            { field: 'City & State',     done: !!(s.city && s.state) },
            { field: 'Guardian Name',    done: !!s.guardian_name },
            { field: 'Aadhaar Number',   done: !!s.aadhaar_number },
            { field: 'Profile Photo',    done: !!s.photo_url },
            { field: 'Course Enrolled',  done: !!s.enrollment_id },
        ];

        const completed = checks.filter(c => c.done).length;
        const percentage = Math.round((completed / checks.length) * 100);
        const missing = checks.filter(c => !c.done).map(c => c.field);

        // Sync to DB
        await db.query(
            'UPDATE students SET profile_completion = ? WHERE user_id = ?',
            [percentage, req.user.id]
        );

        res.json({ success: true, data: { percentage, completed, total: checks.length, missing } });
    } catch (err) { next(err); }
};

// ══════════════════════════════════════════════
//  ACADEMIC HISTORY — Enhanced with Graduation Year Workflow
// ══════════════════════════════════════════════

// Helper: get ordinal suffix
function ordinal(n) {
    const s = ['th','st','nd','rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// Helper: map semester to year (2 semesters per year)
function semToYear(sem) {
    return Math.ceil(sem / 2);
}

// ── POST /api/students/academic-history ───────
exports.saveAcademicHistory = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const { enrollment_id, semester, academic_year, sgpa,
                credits_earned, total_credits, active_backlogs, cleared_backlogs, remarks } = req.body;

        if (!semester || sgpa === undefined) {
            return res.status(400).json({ success: false, message: 'semester and sgpa are required.' });
        }

        // Validate SGPA range
        if (sgpa < 0 || sgpa > 10) {
            return res.status(400).json({ success: false, message: 'SGPA must be between 0 and 10.' });
        }

        // Get enrollment if not provided
        let enrId = enrollment_id;
        if (!enrId) {
            const [enrs] = await db.query(
                `SELECT e.id, p.total_semesters FROM enrollments e
                 JOIN programs p ON e.program_id = p.id
                 WHERE e.student_id = ? AND e.status = 'active' ORDER BY e.created_at DESC LIMIT 1`,
                [students[0].id]
            );
            if (enrs.length) {
                enrId = enrs[0].id;
                // Validate semester doesn't exceed program limit
                if (semester > enrs[0].total_semesters) {
                    return res.status(400).json({
                        success: false,
                        message: `Semester ${semester} exceeds program limit of ${enrs[0].total_semesters} semesters.`
                    });
                }
            }
        }

        await db.query(
            `INSERT INTO academic_history 
             (student_id, enrollment_id, semester, academic_year, sgpa, credits_earned, total_credits, active_backlogs, cleared_backlogs, remarks)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE 
                sgpa=VALUES(sgpa), academic_year=VALUES(academic_year),
                credits_earned=VALUES(credits_earned), total_credits=VALUES(total_credits),
                active_backlogs=VALUES(active_backlogs), cleared_backlogs=VALUES(cleared_backlogs),
                remarks=VALUES(remarks)`,
            [students[0].id, enrId, semester, academic_year || null, sgpa,
             credits_earned || 0, total_credits || 0, active_backlogs || 0, cleared_backlogs || 0, remarks || null]
        );

        res.json({ success: true, message: 'Academic record saved successfully.' });
    } catch (err) { next(err); }
};

// ── PUT /api/students/academic-history/:id ────
exports.updateAcademicRecord = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const { semester, academic_year, sgpa, credits_earned, total_credits,
                active_backlogs, cleared_backlogs, remarks } = req.body;

        if (sgpa !== undefined && (sgpa < 0 || sgpa > 10)) {
            return res.status(400).json({ success: false, message: 'SGPA must be between 0 and 10.' });
        }

        const [existing] = await db.query(
            'SELECT id FROM academic_history WHERE id = ? AND student_id = ?',
            [req.params.id, students[0].id]
        );
        if (!existing.length) {
            return res.status(404).json({ success: false, message: 'Record not found.' });
        }

        await db.query(
            `UPDATE academic_history SET
                semester = COALESCE(?, semester),
                academic_year = COALESCE(?, academic_year),
                sgpa = COALESCE(?, sgpa),
                credits_earned = COALESCE(?, credits_earned),
                total_credits = COALESCE(?, total_credits),
                active_backlogs = COALESCE(?, active_backlogs),
                cleared_backlogs = COALESCE(?, cleared_backlogs),
                remarks = COALESCE(?, remarks)
             WHERE id = ? AND student_id = ?`,
            [semester, academic_year, sgpa, credits_earned, total_credits,
             active_backlogs, cleared_backlogs, remarks,
             req.params.id, students[0].id]
        );

        res.json({ success: true, message: 'Academic record updated successfully.' });
    } catch (err) { next(err); }
};

// ── GET /api/students/academic-history ────────
exports.getAcademicHistory = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [records] = await db.query(
            `SELECT ah.*, p.program_name, p.duration_years, p.total_semesters AS program_total_semesters,
                    b.branch_name, e.enrollment_id AS enrollment_code, e.academic_year AS enrollment_year
             FROM academic_history ah
             LEFT JOIN enrollments e ON ah.enrollment_id = e.id
             LEFT JOIN programs p ON e.program_id = p.id
             LEFT JOIN branches b ON e.branch_id = b.id
             WHERE ah.student_id = ?
             ORDER BY ah.enrollment_id, ah.semester ASC`,
            [students[0].id]
        );

        // Get active enrollment info for context
        const [activeEnr] = await db.query(
            `SELECT e.id, e.enrollment_id, e.academic_year, e.semester AS current_semester,
                    p.program_name, p.duration_years, p.total_semesters, b.branch_name
             FROM enrollments e
             JOIN programs p ON e.program_id = p.id
             JOIN branches b ON e.branch_id = b.id
             WHERE e.student_id = ? AND e.status = 'active'
             ORDER BY e.created_at DESC LIMIT 1`,
            [students[0].id]
        );

        const enrollment = activeEnr.length ? activeEnr[0] : null;
        const totalSemesters = enrollment ? enrollment.total_semesters : 8;
        const totalYears = enrollment ? enrollment.duration_years : 4;

        // Calculate CGPA (weighted average by credits)
        let totalCreditsWeighted = 0;
        let totalCredits = 0;
        records.forEach(r => {
            if (r.sgpa && r.credits_earned) {
                totalCreditsWeighted += parseFloat(r.sgpa) * r.credits_earned;
                totalCredits += r.credits_earned;
            }
        });
        const cgpa = totalCredits > 0 ? (totalCreditsWeighted / totalCredits).toFixed(2) : null;

        // Build year-wise grouping
        const yearMap = {};
        for (let y = 1; y <= totalYears; y++) {
            yearMap[y] = {
                year: y,
                label: ordinal(y) + ' Year',
                semesters: [],
                sem_start: (y - 1) * 2 + 1,
                sem_end: y * 2,
                year_credits_weighted: 0,
                year_credits: 0,
                year_cgpa: null,
                year_total_credits: 0,
                year_active_backlogs: 0,
                status: 'upcoming'
            };
        }

        // Map each record to its year
        const completedSemesters = new Set();
        records.forEach(r => {
            const yr = semToYear(r.semester);
            if (yearMap[yr]) {
                yearMap[yr].semesters.push(r);
                if (r.sgpa && r.credits_earned) {
                    yearMap[yr].year_credits_weighted += parseFloat(r.sgpa) * r.credits_earned;
                    yearMap[yr].year_credits += r.credits_earned;
                }
                yearMap[yr].year_total_credits += (r.total_credits || 0);
                yearMap[yr].year_active_backlogs += (r.active_backlogs || 0);
                completedSemesters.add(r.semester);
            }
        });

        // Compute year CGPAs and statuses
        const highestCompletedSem = completedSemesters.size > 0 ? Math.max(...completedSemesters) : 0;
        const currentYear = semToYear(highestCompletedSem + 1);

        Object.values(yearMap).forEach(y => {
            if (y.year_credits > 0) {
                y.year_cgpa = parseFloat((y.year_credits_weighted / y.year_credits).toFixed(2));
            }
            // A year is complete if both its semesters have records
            const bothSemsPresent = completedSemesters.has(y.sem_start) && completedSemesters.has(y.sem_end);
            if (bothSemsPresent) {
                y.status = 'completed';
            } else if (y.semesters.length > 0) {
                y.status = 'in_progress';
            } else if (y.year <= currentYear) {
                y.status = 'current';
            } else {
                y.status = 'upcoming';
            }
        });

        // If no records but we have a current year, mark year 1 as current
        if (records.length === 0 && yearMap[1]) {
            yearMap[1].status = 'current';
        }

        // Next semester auto-detect
        const nextSemester = highestCompletedSem + 1 <= totalSemesters ? highestCompletedSem + 1 : null;

        // Summary stats
        const totalBacklogs = records.reduce((s, r) => s + (r.active_backlogs || 0), 0);
        const totalClearedBacklogs = records.reduce((s, r) => s + (r.cleared_backlogs || 0), 0);

        // ── Academic Standing ──
        function getStanding(gpa) {
            if (gpa === null || gpa === undefined) return { level: 'none', label: 'Not Rated', icon: '⚪', color: '#9ca3af' };
            if (gpa >= 9.0)  return { level: 'deans_list',   label: "Dean's List",   icon: '🏆', color: '#f59e0b' };
            if (gpa >= 8.0)  return { level: 'honor_roll',   label: 'Honor Roll',    icon: '⭐', color: '#10b981' };
            if (gpa >= 6.0)  return { level: 'good',         label: 'Good Standing', icon: '✅', color: '#3b82f6' };
            if (gpa >= 5.0)  return { level: 'satisfactory', label: 'Satisfactory',  icon: '📘', color: '#6b7280' };
            return { level: 'probation', label: 'Academic Probation', icon: '⚠️', color: '#ef4444' };
        }
        const cgpaNum = cgpa ? parseFloat(cgpa) : null;
        const standing = getStanding(cgpaNum);

        // Add standing to each year
        Object.values(yearMap).forEach(y => {
            y.standing = getStanding(y.year_cgpa);
        });

        // ── Achievement Badges ──
        const achievements = [];
        if (cgpaNum >= 9.0) achievements.push({ id: 'deans', icon: '🏆', title: "Dean's List Scholar", desc: 'Maintained CGPA ≥ 9.0' });
        if (cgpaNum >= 8.0 && cgpaNum < 9.0) achievements.push({ id: 'honor', icon: '⭐', title: 'Honor Roll', desc: 'Maintained CGPA ≥ 8.0' });
        if (totalBacklogs === 0 && records.length > 0) achievements.push({ id: 'clear', icon: '💎', title: 'Clear Record', desc: 'Zero active backlogs' });
        if (records.length >= 2) {
            const sgpas = records.map(r => parseFloat(r.sgpa) || 0);
            let improving = true;
            for (let i = 1; i < sgpas.length; i++) { if (sgpas[i] < sgpas[i-1]) { improving = false; break; } }
            if (improving) achievements.push({ id: 'rising', icon: '📈', title: 'Rising Star', desc: 'Consistent SGPA improvement' });
        }
        if (records.some(r => parseFloat(r.sgpa) >= 9.5)) achievements.push({ id: 'topper', icon: '👑', title: 'Top Performer', desc: 'Scored ≥ 9.5 SGPA in a semester' });
        if (completedSemesters.size >= totalSemesters / 2) achievements.push({ id: 'halfway', icon: '🎯', title: 'Halfway There', desc: `Completed ${completedSemesters.size}/${totalSemesters} semesters` });
        if (completedSemesters.size >= totalSemesters) achievements.push({ id: 'graduate', icon: '🎓', title: 'Graduation Ready', desc: 'All semesters completed!' });
        if (totalClearedBacklogs > 0 && totalBacklogs === 0) achievements.push({ id: 'comeback', icon: '💪', title: 'Comeback Champion', desc: 'Cleared all backlogs' });
        const totalCreditsEarnedAll = records.reduce((s, r) => s + (r.credits_earned || 0), 0);
        if (totalCreditsEarnedAll >= 100) achievements.push({ id: 'credits100', icon: '📚', title: 'Century Credits', desc: '100+ credits earned' });

        // ── Credit Completion Tracker ──
        // Estimate total required credits (from courses table or approximate)
        const avgCreditsPerSem = totalCredits > 0 ? Math.round(totalCredits / records.length) : 22;
        const estimatedTotalRequired = avgCreditsPerSem * totalSemesters;
        const creditProgress = {
            earned: totalCreditsEarnedAll,
            estimated_required: estimatedTotalRequired,
            percentage: Math.min(100, Math.round((totalCreditsEarnedAll / estimatedTotalRequired) * 100)),
            remaining: Math.max(0, estimatedTotalRequired - totalCreditsEarnedAll),
            avg_per_semester: records.length > 0 ? Math.round(totalCreditsEarnedAll / records.length) : 0
        };

        // ── GPA Predictor ──
        // What SGPA is needed next semester to achieve a target CGPA
        const gpaPredictor = {};
        if (records.length > 0) {
            const targetCGPAs = [7.0, 7.5, 8.0, 8.5, 9.0];
            const nextCreditsEstimate = avgCreditsPerSem;
            targetCGPAs.forEach(target => {
                // target = (totalCreditsWeighted + requiredSGPA * nextCreditsEstimate) / (totalCredits + nextCreditsEstimate)
                const requiredSGPA = ((target * (totalCredits + nextCreditsEstimate)) - totalCreditsWeighted) / nextCreditsEstimate;
                gpaPredictor[target] = {
                    target_cgpa: target,
                    required_sgpa: Math.max(0, Math.min(10, parseFloat(requiredSGPA.toFixed(2)))),
                    achievable: requiredSGPA >= 0 && requiredSGPA <= 10
                };
            });
        }

        // ── Semester Performance Analysis ──
        let bestSemester = null, worstSemester = null;
        if (records.length > 0) {
            bestSemester = records.reduce((best, r) => (parseFloat(r.sgpa) || 0) > (parseFloat(best.sgpa) || 0) ? r : best, records[0]);
            worstSemester = records.reduce((worst, r) => (parseFloat(r.sgpa) || 0) < (parseFloat(worst.sgpa) || 0) ? r : worst, records[0]);
        }

        res.json({
            success: true,
            data: {
                records,
                yearwise: Object.values(yearMap),
                summary: {
                    cgpa: cgpa ? parseFloat(cgpa) : null,
                    total_semesters: records.length,
                    total_credits_earned: totalCredits,
                    active_backlogs: totalBacklogs,
                    cleared_backlogs: totalClearedBacklogs,
                    highest_sgpa: records.length ? Math.max(...records.map(r => parseFloat(r.sgpa) || 0)) : null,
                    lowest_sgpa: records.length ? Math.min(...records.filter(r => r.sgpa).map(r => parseFloat(r.sgpa))) : null,
                    best_semester: bestSemester ? { semester: bestSemester.semester, sgpa: bestSemester.sgpa } : null,
                    worst_semester: worstSemester ? { semester: worstSemester.semester, sgpa: worstSemester.sgpa } : null
                },
                standing,
                achievements,
                credit_progress: creditProgress,
                gpa_predictor: gpaPredictor,
                graduation_progress: {
                    current_year: Math.min(currentYear, totalYears),
                    total_years: totalYears,
                    current_semester: highestCompletedSem + 1,
                    total_semesters: totalSemesters,
                    completed_semesters: completedSemesters.size,
                    percentage: Math.round((completedSemesters.size / totalSemesters) * 100),
                    next_semester: nextSemester
                },
                enrollment: enrollment ? {
                    enrollment_id: enrollment.enrollment_id,
                    program_name: enrollment.program_name,
                    branch_name: enrollment.branch_name,
                    duration_years: enrollment.duration_years,
                    total_semesters: enrollment.total_semesters,
                    academic_year: enrollment.academic_year
                } : null
            }
        });
    } catch (err) { next(err); }
};

// ── DELETE /api/students/academic-history/:id ──
exports.deleteAcademicRecord = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        await db.query(
            'DELETE FROM academic_history WHERE id = ? AND student_id = ?',
            [req.params.id, students[0].id]
        );

        res.json({ success: true, message: 'Record deleted.' });
    } catch (err) { next(err); }
};
