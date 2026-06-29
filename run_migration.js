// Run migration using the app's DB config
const db = require('./config/database');

async function runMigration() {
    const statements = [
        // 1. Add counselling_cleared to students
        `ALTER TABLE students ADD COLUMN counselling_cleared BOOLEAN DEFAULT FALSE`,

        // 2. Counselling messages
        `CREATE TABLE IF NOT EXISTS counselling_messages (
            id INT PRIMARY KEY AUTO_INCREMENT,
            session_id INT NOT NULL,
            sender_id INT NOT NULL,
            sender_role ENUM('student', 'counsellor') NOT NULL,
            message TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES counselling_sessions(id) ON DELETE CASCADE,
            FOREIGN KEY (sender_id) REFERENCES users(id),
            INDEX idx_session_messages (session_id, created_at)
        )`,

        // 3. Counselling goals
        `CREATE TABLE IF NOT EXISTS counselling_goals (
            id INT PRIMARY KEY AUTO_INCREMENT,
            student_id INT NOT NULL,
            career_goal TEXT,
            field_of_interest VARCHAR(255),
            strengths TEXT,
            weaknesses TEXT,
            preferred_courses TEXT,
            short_term_goals TEXT,
            long_term_goals TEXT,
            counsellor_recommendations TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
            UNIQUE KEY unique_student_goals (student_id)
        )`,

        // 4. Mentors
        `CREATE TABLE IF NOT EXISTS mentors (
            id INT PRIMARY KEY AUTO_INCREMENT,
            user_id INT,
            name VARCHAR(100) NOT NULL,
            designation VARCHAR(100),
            department VARCHAR(100),
            specialization VARCHAR(200),
            email VARCHAR(100),
            phone VARCHAR(15),
            experience_years INT,
            max_students INT DEFAULT 5,
            current_students INT DEFAULT 0,
            is_available BOOLEAN DEFAULT TRUE,
            photo_url VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            INDEX idx_availability (is_available, current_students)
        )`,

        // 5. Mentor assignments
        `CREATE TABLE IF NOT EXISTS mentor_assignments (
            id INT PRIMARY KEY AUTO_INCREMENT,
            mentor_id INT NOT NULL,
            student_id INT NOT NULL,
            enrollment_id INT,
            assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            status ENUM('active', 'completed', 'transferred') DEFAULT 'active',
            FOREIGN KEY (mentor_id) REFERENCES mentors(id),
            FOREIGN KEY (student_id) REFERENCES students(id),
            FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
            UNIQUE KEY unique_student_mentor (student_id, mentor_id),
            INDEX idx_mentor_students (mentor_id, status)
        )`,

        // 6. Mentor messages
        `CREATE TABLE IF NOT EXISTS mentor_messages (
            id INT PRIMARY KEY AUTO_INCREMENT,
            assignment_id INT NOT NULL,
            sender_id INT NOT NULL,
            sender_role ENUM('student', 'mentor') NOT NULL,
            message TEXT NOT NULL,
            is_read BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (assignment_id) REFERENCES mentor_assignments(id) ON DELETE CASCADE,
            FOREIGN KEY (sender_id) REFERENCES users(id),
            INDEX idx_assignment_messages (assignment_id, created_at)
        )`,

        // 7. Academic history
        `CREATE TABLE IF NOT EXISTS academic_history (
            id INT PRIMARY KEY AUTO_INCREMENT,
            student_id INT NOT NULL,
            enrollment_id INT,
            semester INT NOT NULL,
            academic_year VARCHAR(10),
            sgpa DECIMAL(4,2),
            credits_earned INT DEFAULT 0,
            total_credits INT DEFAULT 0,
            active_backlogs INT DEFAULT 0,
            cleared_backlogs INT DEFAULT 0,
            remarks TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
            FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
            UNIQUE KEY unique_student_semester (student_id, enrollment_id, semester),
            INDEX idx_student_history (student_id, semester)
        )`,

        // 8. Sample mentors
        `INSERT IGNORE INTO mentors (name, designation, department, specialization, email, phone, experience_years) VALUES
        ('Dr. Sunil Verma', 'Associate Professor', 'Computer Science', 'AI & Machine Learning', 'sunil.verma@college.edu', '9876543230', 12),
        ('Prof. Meena Iyer', 'Assistant Professor', 'Computer Science', 'Software Engineering', 'meena.iyer@college.edu', '9876543231', 8),
        ('Dr. Rahul Gupta', 'Professor', 'Electronics', 'VLSI Design', 'rahul.gupta@college.edu', '9876543232', 15),
        ('Prof. Anita Das', 'Associate Professor', 'Mechanical', 'Thermal Engineering', 'anita.das@college.edu', '9876543233', 10),
        ('Dr. Vikram Singh', 'Assistant Professor', 'Civil', 'Structural Engineering', 'vikram.singh@college.edu', '9876543234', 7)`
    ];

    console.log(`Running ${statements.length} migration statements...\n`);

    for (let i = 0; i < statements.length; i++) {
        try {
            await db.query(statements[i]);
            console.log(`  ✅ [${i+1}/${statements.length}] OK`);
        } catch (err) {
            if (err.code === 'ER_DUP_ENTRY' || err.code === 'ER_TABLE_EXISTS_ERROR' || err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_COLUMN_NAME') {
                console.log(`  ⚠️ [${i+1}/${statements.length}] Already exists, skipping`);
            } else {
                console.error(`  ❌ [${i+1}/${statements.length}] Error:`, err.message);
            }
        }
    }

    console.log('\n✅ Migration complete!');
    process.exit(0);
}

runMigration().catch(err => {
    console.error('Migration failed:', err.message);
    process.exit(1);
});
