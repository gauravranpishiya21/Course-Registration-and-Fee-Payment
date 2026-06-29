-- ================================================
-- ENHANCEMENT MIGRATION (MySQL 8.0 Compatible)
-- ================================================

USE course_registration_system;

-- ── Step 1: Add columns if they don't exist ─────
-- cgpa to enrollments
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='enrollments' AND COLUMN_NAME='cgpa');
SET @sql = IF(@col_exists=0, 'ALTER TABLE enrollments ADD COLUMN cgpa DECIMAL(4,2) DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- current_semester to enrollments
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='enrollments' AND COLUMN_NAME='current_semester');
SET @sql = IF(@col_exists=0, 'ALTER TABLE enrollments ADD COLUMN current_semester INT DEFAULT 1', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- is_bonus to courses
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='courses' AND COLUMN_NAME='is_bonus');
SET @sql = IF(@col_exists=0, 'ALTER TABLE courses ADD COLUMN is_bonus BOOLEAN DEFAULT FALSE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- min_cgpa to courses
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='courses' AND COLUMN_NAME='min_cgpa');
SET @sql = IF(@col_exists=0, 'ALTER TABLE courses ADD COLUMN min_cgpa DECIMAL(4,2) DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- instructor to courses
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='courses' AND COLUMN_NAME='instructor');
SET @sql = IF(@col_exists=0, 'ALTER TABLE courses ADD COLUMN instructor VARCHAR(100) DEFAULT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- course_description to courses
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA='course_registration_system' AND TABLE_NAME='courses' AND COLUMN_NAME='course_description');
SET @sql = IF(@col_exists=0, 'ALTER TABLE courses ADD COLUMN course_description TEXT DEFAULT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── Step 2: Add new Programs ────────────────────
INSERT IGNORE INTO programs (program_code, program_name, degree_type, duration_years, total_semesters, total_seats, available_seats, eligibility_criteria) VALUES
('BSC',  'Bachelor of Science',                  'UG', 3, 6,  300, 300, '12th Science with 50% marks'),
('MBA',  'Master of Business Administration',    'PG', 2, 4,  120, 120, 'Graduation with 50% marks + CAT/MAT score'),
('MSC',  'Master of Science',                    'PG', 2, 4,  100, 100, 'BSc with 55% marks'),
('MBBS', 'Bachelor of Medicine & Surgery',       'UG', 5, 10, 100, 100, 'NEET: 550+ score, 12th PCB with 60%'),
('BCOM', 'Bachelor of Commerce',                 'UG', 3, 6,  200, 200, '12th Commerce/Any with 45% marks'),
('MCOM', 'Master of Commerce',                   'PG', 2, 4,  80,  80,  'BCom with 50% marks');

-- ── Step 3: Add Branches ────────────────────────
INSERT IGNORE INTO branches (program_id, branch_code, branch_name, total_seats, available_seats, cutoff_percentile) VALUES
-- BSc
((SELECT id FROM programs WHERE program_code='BSC'), 'BSC-PHY',  'Physics',     80, 80, 60.00),
((SELECT id FROM programs WHERE program_code='BSC'), 'BSC-CHEM', 'Chemistry',   80, 80, 58.00),
((SELECT id FROM programs WHERE program_code='BSC'), 'BSC-MATH', 'Mathematics', 80, 80, 62.00),
((SELECT id FROM programs WHERE program_code='BSC'), 'BSC-BIO',  'Biology',     60, 60, 60.00),
-- MBA
((SELECT id FROM programs WHERE program_code='MBA'), 'MBA-FIN',  'Finance',          40, 40, 70.00),
((SELECT id FROM programs WHERE program_code='MBA'), 'MBA-MKT',  'Marketing',        40, 40, 65.00),
((SELECT id FROM programs WHERE program_code='MBA'), 'MBA-HR',   'Human Resources',  40, 40, 60.00),
-- MBBS
((SELECT id FROM programs WHERE program_code='MBBS'), 'MBBS-GEN', 'General Medicine', 100, 100, 90.00),
-- MSc
((SELECT id FROM programs WHERE program_code='MSC'), 'MSC-PHY',  'Physics',          30, 30, 65.00),
((SELECT id FROM programs WHERE program_code='MSC'), 'MSC-CS',   'Computer Science', 40, 40, 70.00),
((SELECT id FROM programs WHERE program_code='MSC'), 'MSC-MATH', 'Mathematics',      30, 30, 65.00);

-- ── Step 4: Elective & Bonus Courses for BTech CSE ──
-- Use branch id 1 (CSE) — already exists from original schema
INSERT IGNORE INTO courses (course_code, course_name, branch_id, semester, credits, course_type, max_students, is_bonus, min_cgpa, instructor) VALUES
-- Sem 1 Electives
('CSE-E101', 'Web Development Fundamentals', 1, 1, 2, 'elective', 60, FALSE, 0.00, 'Prof. Anita Verma'),
('CSE-E102', 'Introduction to Python',       1, 1, 2, 'elective', 60, FALSE, 0.00, 'Prof. Ravi Singh'),
('CSE-E103', 'Digital Logic Design',         1, 1, 2, 'elective', 60, FALSE, 0.00, 'Prof. Suresh Nair'),
-- Sem 1 Bonus (CGPA >= 8.0)
('CSE-B101', 'Competitive Programming', 1, 1, 2, 'elective', 30, TRUE, 8.00, 'Prof. Amit Shah'),
('CSE-B102', 'Research Methodology',    1, 1, 2, 'elective', 30, TRUE, 8.00, 'Dr. Priya Menon'),
-- Sem 2 Core
('CSE201', 'Data Structures',              1, 2, 4, 'core',     120, FALSE, 0.00, 'Prof. Ravi Kumar'),
('CSE202', 'Engineering Mathematics II',   1, 2, 4, 'core',     120, FALSE, 0.00, 'Prof. Meena Joshi'),
('CSE203', 'Digital Electronics',          1, 2, 4, 'core',     120, FALSE, 0.00, 'Prof. Arjun Das'),
('CSE204', 'Object Oriented Programming',  1, 2, 4, 'core',     120, FALSE, 0.00, 'Prof. Kavita Rao'),
('CSE205', 'Discrete Mathematics',         1, 2, 3, 'core',     120, FALSE, 0.00, 'Prof. Suresh Nair'),
-- Sem 2 Electives
('CSE-E201', 'Android Development Basics', 1, 2, 2, 'elective', 60, FALSE, 0.00, 'Prof. Nilesh Patil'),
('CSE-E202', 'Database Management',        1, 2, 2, 'elective', 60, FALSE, 0.00, 'Prof. Anita Verma'),
('CSE-E203', 'Network Security Basics',    1, 2, 2, 'elective', 60, FALSE, 0.00, 'Prof. Sanjay Mehta'),
-- Sem 2 Bonus
('CSE-B201', 'Open Source Contribution',      1, 2, 2, 'elective', 25, TRUE, 8.00, 'Prof. Rahul Tiwari'),
('CSE-B202', 'Machine Learning Foundations',  1, 2, 2, 'elective', 25, TRUE, 8.00, 'Dr. Neha Gupta');

-- ── Step 5: BSc Physics Courses ─────────────────
SET @bsc_phy = (SELECT id FROM branches WHERE branch_code='BSC-PHY');
INSERT IGNORE INTO courses (course_code, course_name, branch_id, semester, credits, course_type, max_students, is_bonus, min_cgpa, instructor) VALUES
('BSC-P101',  'Mechanics & Thermodynamics', @bsc_phy, 1, 4, 'core',     80, FALSE, 0.00, 'Prof. Rajesh Sharma'),
('BSC-P102',  'Calculus & Linear Algebra',  @bsc_phy, 1, 4, 'core',     80, FALSE, 0.00, 'Prof. Anita Roy'),
('BSC-P103',  'Inorganic Chemistry',        @bsc_phy, 1, 3, 'core',     80, FALSE, 0.00, 'Prof. Kamal Verma'),
('BSC-P104',  'English & Communication',    @bsc_phy, 1, 2, 'core',     80, FALSE, 0.00, 'Prof. Deepa Nair'),
('BSC-PE101', 'Environmental Science',      @bsc_phy, 1, 2, 'elective', 40, FALSE, 0.00, 'Prof. Sunita Rao'),
('BSC-PE102', 'History of Science',         @bsc_phy, 1, 2, 'elective', 40, FALSE, 0.00, 'Prof. Meera Pillai'),
('BSC-PB101', 'Research Paper Writing',     @bsc_phy, 1, 2, 'elective', 20, TRUE,  8.00, 'Dr. Anand Kumar');

-- ── Step 6: MBA Finance Courses ─────────────────
SET @mba_fin = (SELECT id FROM branches WHERE branch_code='MBA-FIN');
INSERT IGNORE INTO courses (course_code, course_name, branch_id, semester, credits, course_type, max_students, is_bonus, min_cgpa, instructor) VALUES
('MBA-F101',  'Financial Accounting',     @mba_fin, 1, 4, 'core',     40, FALSE, 0.00, 'Prof. Suresh Agarwal'),
('MBA-F102',  'Managerial Economics',     @mba_fin, 1, 4, 'core',     40, FALSE, 0.00, 'Prof. Rekha Jain'),
('MBA-F103',  'Organisational Behaviour', @mba_fin, 1, 3, 'core',     40, FALSE, 0.00, 'Prof. Ajay Kulkarni'),
('MBA-F104',  'Business Communication',  @mba_fin, 1, 2, 'core',     40, FALSE, 0.00, 'Prof. Meena Shetty'),
('MBA-FE101', 'Stock Market Analysis',   @mba_fin, 1, 2, 'elective', 20, FALSE, 0.00, 'Prof. Vikram Shah'),
('MBA-FE102', 'Business Ethics & CSR',   @mba_fin, 1, 2, 'elective', 20, FALSE, 0.00, 'Prof. Deepa Nanda'),
('MBA-FB101', 'CFA Level 1 Prep',        @mba_fin, 1, 2, 'elective', 15, TRUE,  8.00, 'Prof. Rahul Mehta');

-- ── Step 7: Fee Structures ──────────────────────
-- BTech CSE Sem 2 (reuse sem 1 amounts)
INSERT IGNORE INTO fee_structure (program_id, branch_id, semester, academic_year, fee_type, amount, is_mandatory) VALUES
(1, 1, 2, '2024-25', 'tuition',     80000, TRUE),
(1, 1, 2, '2024-25', 'exam',         3000, TRUE),
(1, 1, 2, '2024-25', 'library',      2000, TRUE),
(1, 1, 2, '2024-25', 'sports',       1000, TRUE),
(1, 1, 2, '2024-25', 'development',  5000, TRUE),
(1, 1, 2, '2024-25', 'lab',          8000, TRUE);

-- BSc Physics Sem 1
SET @bsc_id = (SELECT id FROM programs WHERE program_code='BSC');
INSERT IGNORE INTO fee_structure (program_id, branch_id, semester, academic_year, fee_type, amount, is_mandatory) VALUES
(@bsc_id, @bsc_phy, 1, '2024-25', 'tuition',   15000, TRUE),
(@bsc_id, @bsc_phy, 1, '2024-25', 'admission',  5000, TRUE),
(@bsc_id, @bsc_phy, 1, '2024-25', 'exam',        1500, TRUE),
(@bsc_id, @bsc_phy, 1, '2024-25', 'library',     1000, TRUE),
(@bsc_id, @bsc_phy, 1, '2024-25', 'lab',         3000, TRUE);

-- MBA Finance Sem 1
SET @mba_id = (SELECT id FROM programs WHERE program_code='MBA');
INSERT IGNORE INTO fee_structure (program_id, branch_id, semester, academic_year, fee_type, amount, is_mandatory) VALUES
(@mba_id, @mba_fin, 1, '2024-25', 'tuition',     75000, TRUE),
(@mba_id, @mba_fin, 1, '2024-25', 'admission',   15000, TRUE),
(@mba_id, @mba_fin, 1, '2024-25', 'exam',         3000, TRUE),
(@mba_id, @mba_fin, 1, '2024-25', 'library',      2000, TRUE),
(@mba_id, @mba_fin, 1, '2024-25', 'development',  5000, TRUE);

SELECT 'Migration complete! New programs, courses, and fee structures added.' AS status;

20
Using a built-in AST parser from the project's dependencies to find