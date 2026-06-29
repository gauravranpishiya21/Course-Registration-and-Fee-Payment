-- ================================================
-- COURSE REGISTRATION SYSTEM - DATABASE SCHEMA
-- Complete Schema for College Project
-- ================================================

-- Create Database
CREATE DATABASE IF NOT EXISTS course_registration_system;
USE course_registration_system;

-- ================================================
-- 1. USERS & AUTHENTICATION
-- ================================================

-- Users Table (Main authentication table)
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('student', 'admin', 'faculty', 'counsellor') DEFAULT 'student',
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    otp VARCHAR(6),
    otp_expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role)
);

-- ================================================
-- 2. STUDENT INFORMATION
-- ================================================

-- Students Table (Personal information)
CREATE TABLE students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    student_id VARCHAR(20) UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    alternate_phone VARCHAR(15),
    dob DATE NOT NULL,
    age INT,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    blood_group ENUM('A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'),
    category ENUM('General', 'OBC', 'SC', 'ST', 'EWS') DEFAULT 'General',
    nationality VARCHAR(50) DEFAULT 'Indian',
    religion VARCHAR(50),
    
    -- Address
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    
    -- Guardian Information
    guardian_name VARCHAR(100),
    guardian_relation VARCHAR(50),
    guardian_phone VARCHAR(15),
    guardian_email VARCHAR(100),
    guardian_occupation VARCHAR(100),
    annual_income DECIMAL(12,2),
    
    -- Other
    photo_url VARCHAR(255),
    signature_url VARCHAR(255),
    aadhaar_number VARCHAR(12) UNIQUE,
    profile_completion INT DEFAULT 0,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_student_id (student_id),
    INDEX idx_phone (phone),
    INDEX idx_category (category)
);

-- ================================================
-- 3. DOCUMENTS
-- ================================================

-- Documents Table
CREATE TABLE documents (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    document_type ENUM('photo', 'signature', 'aadhaar', '10th_marksheet', '12th_marksheet', 
                       'entrance_scorecard', 'transfer_certificate', 'character_certificate', 
                       'caste_certificate', 'income_certificate', 'other') NOT NULL,
    file_name VARCHAR(255),
    file_url VARCHAR(255) NOT NULL,
    file_size INT,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    remarks TEXT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP,
    verified_by INT,
    
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    INDEX idx_student_docs (student_id, document_type),
    INDEX idx_status (status)
);

-- ================================================
-- 4. QUALIFICATIONS & ENTRANCE EXAMS
-- ================================================

-- Class 10th Details
CREATE TABLE class_10th (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT UNIQUE,
    board VARCHAR(100),
    school_name VARCHAR(200),
    passing_year INT,
    percentage DECIMAL(5,2),
    marks_obtained INT,
    total_marks INT,
    roll_number VARCHAR(50),
    
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Class 12th Details
CREATE TABLE class_12th (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT UNIQUE,
    board VARCHAR(100),
    school_name VARCHAR(200),
    stream ENUM('Science', 'Commerce', 'Arts'),
    passing_year INT,
    percentage DECIMAL(5,2),
    marks_obtained INT,
    total_marks INT,
    roll_number VARCHAR(50),
    physics_marks INT,
    chemistry_marks INT,
    maths_marks INT,
    
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Entrance Exam Details
CREATE TABLE entrance_exams (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT,
    exam_type ENUM('JEE_MAINS', 'JEE_ADVANCED', 'NATA', 'GATE', 'CAT', 'Other') NOT NULL,
    exam_year INT,
    roll_number VARCHAR(50),
    percentile DECIMAL(5,2),
    rank INT,
    score DECIMAL(10,2),
    total_score DECIMAL(10,2),
    category_rank INT,
    
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    INDEX idx_exam_type (exam_type),
    INDEX idx_rank (rank)
);

-- ================================================
-- 5. COUNSELLING
-- ================================================

-- Counsellors Table
CREATE TABLE counsellors (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    designation VARCHAR(100),
    specialization VARCHAR(200),
    email VARCHAR(100),
    phone VARCHAR(15),
    experience_years INT,
    rating DECIMAL(3,2) DEFAULT 0.00,
    total_sessions INT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE,
    photo_url VARCHAR(255)
);

-- Counselling Sessions
CREATE TABLE counselling_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(30) UNIQUE,
    student_id INT,
    counsellor_id INT,
    session_date DATE NOT NULL,
    session_time TIME NOT NULL,
    duration INT DEFAULT 30,
    mode ENUM('online', 'offline') NOT NULL,
    meeting_link VARCHAR(255),
    venue VARCHAR(200),
    status ENUM('scheduled', 'completed', 'cancelled', 'rescheduled') DEFAULT 'scheduled',
    topics TEXT,
    notes TEXT,
    feedback TEXT,
    rating INT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (counsellor_id) REFERENCES counsellors(id),
    INDEX idx_session_date (session_date, session_time),
    INDEX idx_status (status)
);

-- ================================================
-- 6. PROGRAMS & COURSES
-- ================================================

-- Programs Table
CREATE TABLE programs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    program_code VARCHAR(20) UNIQUE NOT NULL,
    program_name VARCHAR(100) NOT NULL,
    degree_type ENUM('UG', 'PG', 'Diploma') NOT NULL,
    duration_years INT NOT NULL,
    total_semesters INT NOT NULL,
    description TEXT,
    eligibility_criteria TEXT,
    total_seats INT NOT NULL,
    available_seats INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_program_code (program_code),
    INDEX idx_degree_type (degree_type)
);

-- Branches Table
CREATE TABLE branches (
    id INT PRIMARY KEY AUTO_INCREMENT,
    program_id INT NOT NULL,
    branch_code VARCHAR(20) UNIQUE NOT NULL,
    branch_name VARCHAR(100) NOT NULL,
    description TEXT,
    total_seats INT NOT NULL,
    available_seats INT NOT NULL,
    cutoff_percentile DECIMAL(5,2),
    is_active BOOLEAN DEFAULT TRUE,
    
    FOREIGN KEY (program_id) REFERENCES programs(id),
    INDEX idx_branch_code (branch_code),
    INDEX idx_program_branch (program_id, branch_code)
);

-- Courses Table
CREATE TABLE courses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    course_code VARCHAR(20) UNIQUE NOT NULL,
    course_name VARCHAR(200) NOT NULL,
    branch_id INT,
    semester INT NOT NULL,
    credits INT NOT NULL,
    course_type ENUM('core', 'elective', 'practical', 'project') DEFAULT 'core',
    description TEXT,
    syllabus TEXT,
    prerequisites VARCHAR(255),
    max_students INT DEFAULT 60,
    enrolled_students INT DEFAULT 0,
    
    FOREIGN KEY (branch_id) REFERENCES branches(id),
    INDEX idx_course_code (course_code),
    INDEX idx_branch_semester (branch_id, semester)
);

-- Faculty Table
CREATE TABLE faculty (
    id INT PRIMARY KEY AUTO_INCREMENT,
    faculty_code VARCHAR(20) UNIQUE,
    name VARCHAR(100) NOT NULL,
    designation VARCHAR(100),
    department VARCHAR(100),
    qualification VARCHAR(200),
    specialization VARCHAR(200),
    email VARCHAR(100),
    phone VARCHAR(15),
    experience_years INT,
    rating DECIMAL(3,2) DEFAULT 0.00,
    photo_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE
);

-- Course Faculty Mapping
CREATE TABLE course_faculty (
    id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT,
    faculty_id INT,
    academic_year VARCHAR(10),
    
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (faculty_id) REFERENCES faculty(id),
    UNIQUE KEY unique_course_faculty (course_id, academic_year)
);

-- ================================================
-- 7. ENROLLMENT
-- ================================================

-- Enrollments Table (Main enrollment record)
CREATE TABLE enrollments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id VARCHAR(30) UNIQUE,
    student_id INT NOT NULL,
    program_id INT NOT NULL,
    branch_id INT NOT NULL,
    semester INT DEFAULT 1,
    academic_year VARCHAR(10) NOT NULL,
    admission_type ENUM('regular', 'lateral', 'management') DEFAULT 'regular',
    quota ENUM('state', 'all_india', 'management', 'NRI') DEFAULT 'state',
    status ENUM('active', 'completed', 'dropped', 'suspended') DEFAULT 'active',
    enrollment_date DATE,
    expected_completion_date DATE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (program_id) REFERENCES programs(id),
    FOREIGN KEY (branch_id) REFERENCES branches(id),
    INDEX idx_enrollment_id (enrollment_id),
    INDEX idx_student_program (student_id, program_id)
);

-- Course Registrations Table
CREATE TABLE course_registrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id INT NOT NULL,
    course_id INT NOT NULL,
    academic_year VARCHAR(10),
    semester INT,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('registered', 'dropped', 'completed') DEFAULT 'registered',
    
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    UNIQUE KEY unique_enrollment_course (enrollment_id, course_id),
    INDEX idx_semester (semester)
);

-- ================================================
-- 8. FEE STRUCTURE & PAYMENTS
-- ================================================

-- Fee Structure Table
CREATE TABLE fee_structure (
    id INT PRIMARY KEY AUTO_INCREMENT,
    program_id INT,
    branch_id INT,
    semester INT,
    academic_year VARCHAR(10),
    fee_type ENUM('tuition', 'admission', 'exam', 'library', 'sports', 
                  'development', 'lab', 'hostel', 'mess', 'transport', 
                  'caution_deposit', 'other') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    is_mandatory BOOLEAN DEFAULT TRUE,
    is_refundable BOOLEAN DEFAULT FALSE,
    description TEXT,
    
    FOREIGN KEY (program_id) REFERENCES programs(id),
    FOREIGN KEY (branch_id) REFERENCES branches(id),
    INDEX idx_program_semester (program_id, semester)
);

-- Fee Installments Table
CREATE TABLE fee_installments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id INT NOT NULL,
    installment_number INT NOT NULL,
    due_date DATE NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    paid_amount DECIMAL(10,2) DEFAULT 0.00,
    status ENUM('pending', 'partially_paid', 'paid', 'overdue') DEFAULT 'pending',
    
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
    INDEX idx_enrollment_installment (enrollment_id, installment_number)
);

-- Payments Table
CREATE TABLE payments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id VARCHAR(50) UNIQUE NOT NULL,
    transaction_id VARCHAR(100),
    student_id INT NOT NULL,
    enrollment_id INT,
    order_id VARCHAR(50),
    
    -- Payment Details
    amount DECIMAL(10,2) NOT NULL,
    payment_method ENUM('card', 'upi', 'net_banking', 'wallet', 'cash', 'cheque', 'dd') NOT NULL,
    payment_gateway ENUM('razorpay', 'stripe', 'paytm', 'manual') DEFAULT 'razorpay',
    
    -- Status
    payment_status ENUM('initiated', 'pending', 'completed', 'failed', 'refunded') DEFAULT 'initiated',
    
    -- Additional Info
    card_last4 VARCHAR(4),
    upi_id VARCHAR(100),
    bank_name VARCHAR(100),
    cheque_number VARCHAR(50),
    payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Razorpay specific
    razorpay_order_id VARCHAR(100),
    razorpay_payment_id VARCHAR(100),
    razorpay_signature VARCHAR(255),
    
    -- Receipt
    receipt_number VARCHAR(50) UNIQUE,
    receipt_url VARCHAR(255),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
    INDEX idx_payment_id (payment_id),
    INDEX idx_student_payment (student_id, payment_date),
    INDEX idx_status (payment_status)
);

-- Payment Breakdown (Fee-wise breakdown)
CREATE TABLE payment_breakdown (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id INT NOT NULL,
    fee_type VARCHAR(50),
    amount DECIMAL(10,2),
    
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
);

-- ================================================
-- 9. SCHOLARSHIPS
-- ================================================

-- Scholarships Table
CREATE TABLE scholarships (
    id INT PRIMARY KEY AUTO_INCREMENT,
    scholarship_code VARCHAR(20) UNIQUE,
    scholarship_name VARCHAR(200) NOT NULL,
    scholarship_type ENUM('merit', 'need', 'sports', 'minority', 'government', 'other') NOT NULL,
    amount DECIMAL(10,2),
    percentage DECIMAL(5,2),
    eligibility_criteria TEXT,
    documents_required TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    application_start_date DATE,
    application_end_date DATE,
    
    INDEX idx_type (scholarship_type)
);

-- Scholarship Applications
CREATE TABLE scholarship_applications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    application_id VARCHAR(30) UNIQUE,
    student_id INT NOT NULL,
    scholarship_id INT NOT NULL,
    enrollment_id INT,
    application_date DATE,
    status ENUM('applied', 'under_review', 'approved', 'rejected', 'disbursed') DEFAULT 'applied',
    amount_approved DECIMAL(10,2),
    remarks TEXT,
    
    approved_by INT,
    approved_date DATE,
    disbursement_date DATE,
    
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (scholarship_id) REFERENCES scholarships(id),
    INDEX idx_student_scholarship (student_id, scholarship_id)
);

-- ================================================
-- 10. HOSTEL MANAGEMENT
-- ================================================

-- Hostel Blocks
CREATE TABLE hostel_blocks (
    id INT PRIMARY KEY AUTO_INCREMENT,
    block_name VARCHAR(50) NOT NULL,
    block_type ENUM('boys', 'girls') NOT NULL,
    total_rooms INT,
    warden_name VARCHAR(100),
    warden_phone VARCHAR(15),
    is_active BOOLEAN DEFAULT TRUE
);

-- Hostel Rooms
CREATE TABLE hostel_rooms (
    id INT PRIMARY KEY AUTO_INCREMENT,
    block_id INT NOT NULL,
    room_number VARCHAR(10) NOT NULL,
    floor INT,
    room_type ENUM('AC', 'Non-AC') DEFAULT 'Non-AC',
    occupancy_type ENUM('single', 'double', 'triple', 'quad') NOT NULL,
    max_occupancy INT NOT NULL,
    current_occupancy INT DEFAULT 0,
    rent_per_student DECIMAL(10,2),
    is_available BOOLEAN DEFAULT TRUE,
    
    FOREIGN KEY (block_id) REFERENCES hostel_blocks(id),
    UNIQUE KEY unique_block_room (block_id, room_number),
    INDEX idx_availability (is_available)
);

-- Hostel Applications
CREATE TABLE hostel_applications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    application_id VARCHAR(30) UNIQUE,
    student_id INT NOT NULL,
    enrollment_id INT,
    room_id INT,
    application_date DATE,
    preferred_block_type ENUM('boys', 'girls'),
    preferred_room_type ENUM('AC', 'Non-AC'),
    mess_plan ENUM('veg', 'non-veg'),
    status ENUM('applied', 'approved', 'rejected', 'allotted') DEFAULT 'applied',
    allotment_date DATE,
    
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (room_id) REFERENCES hostel_rooms(id),
    INDEX idx_student_hostel (student_id)
);

-- ================================================
-- 11. NOTIFICATIONS & ANNOUNCEMENTS
-- ================================================

-- Notifications Table
CREATE TABLE notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type ENUM('payment', 'enrollment', 'counselling', 'exam', 'general', 'urgent') NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_notifications (user_id, is_read)
);

-- Announcements Table
CREATE TABLE announcements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    announcement_type ENUM('admission', 'exam', 'holiday', 'event', 'important') NOT NULL,
    target_audience ENUM('all', 'students', 'faculty', 'specific_program') DEFAULT 'all',
    program_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    start_date DATE,
    end_date DATE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_active (is_active, start_date)
);

-- ================================================
-- 12. SYSTEM LOGS
-- ================================================

-- Activity Logs
CREATE TABLE activity_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action VARCHAR(100),
    module VARCHAR(50),
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_user_activity (user_id, created_at),
    INDEX idx_module (module)
);

-- ================================================
-- INSERT SAMPLE DATA
-- ================================================

-- Sample Counsellors
INSERT INTO counsellors (name, designation, specialization, email, phone, experience_years) VALUES
('Dr. Rajesh Kumar', 'Senior Counsellor', 'Career Guidance & Program Selection', 'rajesh.kumar@college.edu', '9876543210', 15),
('Prof. Priya Sharma', 'Academic Counsellor', 'Academic Counselling & Course Selection', 'priya.sharma@college.edu', '9876543211', 10),
('Dr. Amit Patel', 'Admission Counsellor', 'Admission Guidance & Documentation', 'amit.patel@college.edu', '9876543212', 8);

-- Sample Programs
INSERT INTO programs (program_code, program_name, degree_type, duration_years, total_semesters, total_seats, available_seats, eligibility_criteria) VALUES
('BTECH', 'Bachelor of Technology', 'UG', 4, 8, 500, 500, 'JEE Mains: 75+ percentile or JEE Advanced qualified'),
('MTECH', 'Master of Technology', 'PG', 2, 4, 100, 100, 'GATE qualified or Graduation with 55% marks'),
('BARCH', 'Bachelor of Architecture', 'UG', 5, 10, 60, 60, 'NATA: 100+ score'),
('BCA', 'Bachelor of Computer Applications', 'UG', 3, 6, 120, 120, 'Class 12th: 60% marks'),
('MCA', 'Master of Computer Applications', 'PG', 2, 4, 60, 60, 'Graduation: 55% marks');

-- Sample Branches for B.Tech
INSERT INTO branches (program_id, branch_code, branch_name, total_seats, available_seats, cutoff_percentile) VALUES
(1, 'CSE', 'Computer Science Engineering', 120, 120, 90.00),
(1, 'ECE', 'Electronics & Communication Engineering', 90, 90, 85.00),
(1, 'EE', 'Electrical Engineering', 60, 60, 80.00),
(1, 'ME', 'Mechanical Engineering', 90, 90, 75.00),
(1, 'CE', 'Civil Engineering', 60, 60, 75.00),
(1, 'CHE', 'Chemical Engineering', 80, 80, 75.00);

-- Sample Courses for CSE - Semester 1
INSERT INTO courses (course_code, course_name, branch_id, semester, credits, course_type, max_students) VALUES
('CSE101', 'Programming in C', 1, 1, 4, 'core', 120),
('CSE102', 'Engineering Mathematics I', 1, 1, 4, 'core', 120),
('CSE103', 'Engineering Physics', 1, 1, 4, 'core', 120),
('CSE104', 'Engineering Chemistry', 1, 1, 3, 'core', 120),
('CSE105', 'Engineering Graphics', 1, 1, 3, 'core', 120),
('CSE106', 'English Communication', 1, 1, 2, 'core', 120);

-- Sample Fee Structure for B.Tech CSE
INSERT INTO fee_structure (program_id, branch_id, semester, academic_year, fee_type, amount, is_mandatory) VALUES
(1, 1, 1, '2024-25', 'tuition', 80000, TRUE),
(1, 1, 1, '2024-25', 'admission', 10000, TRUE),
(1, 1, 1, '2024-25', 'exam', 3000, TRUE),
(1, 1, 1, '2024-25', 'library', 2000, TRUE),
(1, 1, 1, '2024-25', 'sports', 1000, TRUE),
(1, 1, 1, '2024-25', 'development', 5000, TRUE),
(1, 1, 1, '2024-25', 'lab', 8000, TRUE),
(1, 1, 1, '2024-25', 'caution_deposit', 10000, TRUE);

-- Sample Scholarships
INSERT INTO scholarships (scholarship_code, scholarship_name, scholarship_type, amount, eligibility_criteria) VALUES
('MERIT001', 'Merit Scholarship (90%+ in 12th)', 'merit', 50000, '90% or above in Class 12th'),
('MERIT002', 'JEE Topper Scholarship', 'merit', 100000, 'JEE Mains rank under 1000'),
('SPORTS001', 'Sports Excellence Scholarship', 'sports', 30000, 'State/National level sports achievement'),
('MINORITY001', 'Minority Scholarship', 'minority', 25000, 'Minority community student with 60% marks');

-- Sample Hostel Blocks
INSERT INTO hostel_blocks (block_name, block_type, total_rooms, warden_name, warden_phone) VALUES
('Block A', 'boys', 50, 'Mr. Suresh Kumar', '9876543220'),
('Block B', 'boys', 50, 'Mr. Ramesh Patel', '9876543221'),
('Block C', 'girls', 40, 'Mrs. Kavita Sharma', '9876543222'),
('Block D', 'girls', 40, 'Mrs. Sunita Reddy', '9876543223');

-- Sample Hostel Rooms for Block A
INSERT INTO hostel_rooms (block_id, room_number, floor, room_type, occupancy_type, max_occupancy, rent_per_student) VALUES
(1, '101', 1, 'Non-AC', 'double', 2, 5000),
(1, '102', 1, 'Non-AC', 'double', 2, 5000),
(1, '103', 1, 'AC', 'double', 2, 8000),
(1, '201', 2, 'Non-AC', 'triple', 3, 4000),
(1, '202', 2, 'Non-AC', 'triple', 3, 4000);

-- ================================================
-- VIEWS FOR COMMON QUERIES
-- ================================================

-- Student Complete Profile View
CREATE VIEW vw_student_profile AS
SELECT 
    s.id, s.student_id, s.full_name, s.phone, s.email,
    u.email as login_email, u.is_verified,
    s.dob, s.gender, s.category, s.profile_completion,
    s.guardian_name, s.guardian_phone,
    e.enrollment_id, e.academic_year,
    p.program_name, b.branch_name
FROM students s
JOIN users u ON s.user_id = u.id
LEFT JOIN enrollments e ON s.id = e.student_id AND e.status = 'active'
LEFT JOIN programs p ON e.program_id = p.id
LEFT JOIN branches b ON e.branch_id = b.id;

-- Payment Summary View
CREATE VIEW vw_payment_summary AS
SELECT 
    s.student_id, s.full_name,
    COUNT(p.id) as total_payments,
    SUM(CASE WHEN p.payment_status = 'completed' THEN p.amount ELSE 0 END) as total_paid,
    MAX(p.payment_date) as last_payment_date
FROM students s
LEFT JOIN payments p ON s.id = p.student_id
GROUP BY s.id;

-- ================================================
-- END OF SCHEMA
-- ================================================
