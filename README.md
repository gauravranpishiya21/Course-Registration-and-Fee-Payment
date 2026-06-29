# 🎓 CourseReg Pro — Complete Setup & Developer Guide

> Full-stack Course Registration & Fee Payment System  
> **Stack:** Node.js · Express · MySQL · Vanilla JS (SPA frontend)

---

## 📁 Project Structure

```
course-registration/
├── config/
│   └── database.js          ← MySQL connection pool
├── controllers/
│   ├── authController.js    ← Register, Login, Me, Change Password
│   ├── studentController.js ← Profile, Qualifications, Documents
│   ├── programController.js ← Programs, Branches, Courses, Fees
│   ├── enrollmentController.js ← Enroll, Status, Registered Courses
│   ├── paymentController.js ← Initiate, Process, History, Receipt
│   ├── counsellingController.js ← Counsellors, Slots, Book, Cancel
│   └── adminController.js   ← Dashboard, Students, Payments, Export
├── middleware/
│   ├── auth.js              ← JWT verify, requireAdmin, requireStudent
│   └── errorHandler.js      ← Central error handler
├── routes/
│   ├── authRoutes.js
│   ├── studentRoutes.js
│   ├── programRoutes.js
│   ├── enrollmentRoutes.js
│   ├── paymentRoutes.js
│   ├── counsellingRoutes.js
│   └── adminRoutes.js
├── public/
│   └── index.html           ← Complete SPA frontend (self-contained)
├── schema.sql               ← Full database schema + seed data
├── server.js                ← Express app entry point
├── package.json
└── .env                     ← Environment variables
```

---

## ⚡ Quick Setup (Step by Step)

### Step 1 — Prerequisites

Make sure you have installed:
- **Node.js** v16 or higher → https://nodejs.org
- **MySQL** 8.0 or higher → https://dev.mysql.com/downloads/

Verify:
```bash
node --version    # v16+
npm --version     # 8+
mysql --version   # 8+
```

---

### Step 2 — Database Setup

Open MySQL command line or MySQL Workbench:

```sql
-- Create the database and run the full schema
source /path/to/your/project/schema.sql
```

Or via terminal:
```bash
mysql -u root -p < schema.sql
```

This creates the database `course_registration_system` with all tables and sample data.

**To create an admin user** (required for admin login):
```sql
USE course_registration_system;

-- Insert admin user (password: admin123)
INSERT INTO users (email, password, role, is_verified) VALUES
('admin@college.edu',
 '$2a$12$LbsrpvJuYkHcIFEWMhFZz.fhExBvX/4OWmyznz8sMoYCFTxCXrdku',
 'admin', TRUE);
```

> If the bcrypt hash above doesn't work, use the `/api/auth/register` endpoint and then manually update the role to `admin` in MySQL:
> ```sql
> UPDATE users SET role='admin' WHERE email='admin@college.edu';
> ```

---

### Step 3 — Install Dependencies

```bash
cd course-registration
npm install
```

---

### Step 4 — Configure Environment

Edit `.env` file:

```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YourMySQLPassword
DB_NAME=course_registration_system

JWT_SECRET=YourSuperSecretKey_ChangeThis_InProduction
JWT_EXPIRES=7d

CLIENT_URL=http://localhost:5000
```

---

### Step 5 — Start the Server

```bash
# Development mode (auto-restarts on changes)
npm run dev

# Production mode
npm start
```

**You should see:**
```
✅ MySQL connected successfully
╔══════════════════════════════════════════════════════╗
║   COURSE REGISTRATION SYSTEM - SERVER STARTED       ║
╠══════════════════════════════════════════════════════╣
║   🚀 Port    : 5000                                 ║
║   📡 API     : http://localhost:5000/api            ║
╚══════════════════════════════════════════════════════╝
```

**Open browser:** http://localhost:5000

---

## 🖥️ Using the System

### Student Flow (Full Journey)

| Step | Action | Where |
|------|--------|-------|
| 1 | Register an account | Auth → Register tab |
| 2 | Complete profile | My Profile page |
| 3 | Browse programs | Programs & Courses |
| 4 | Enroll in a program | Course Enrollment |
| 5 | View registered courses | My Courses |
| 6 | Pay fees | Pay Fees |
| 7 | Download receipt | Payment History |
| 8 | Book counselling | Counselling |

### Admin Flow

| Feature | Location |
|---------|----------|
| Dashboard stats | Dashboard |
| View all students | All Students |
| View all payments | All Payments |
| Export CSV | Admin pages → Export button |
| Post announcements | Announcements |

**Default Admin Login:**
- Email: `admin@college.edu`
- Password: `admin123`

---

## 🔌 Complete API Reference

### Auth Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | ❌ | Register new student |
| POST | `/api/auth/login` | ❌ | Login and get JWT |
| GET | `/api/auth/me` | ✅ | Get current user info |
| PUT | `/api/auth/change-password` | ✅ | Change password |

### Student Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/students/profile` | ✅ | Get full student profile |
| PUT | `/api/students/profile` | ✅ | Update profile |
| POST | `/api/students/qualifications` | ✅ | Save 10th/12th/entrance details |
| GET | `/api/students/documents` | ✅ | Get uploaded documents |
| GET | `/api/students/notifications` | ✅ | Get notifications |

### Program Routes (Public)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/programs` | ❌ | List all programs |
| GET | `/api/programs/:id` | ❌ | Program + branches detail |
| GET | `/api/programs/courses` | ❌ | All courses (filter by branch_id, semester) |
| GET | `/api/programs/fee-structure` | ❌ | Fee structure (filter by program_id) |

### Enrollment Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/enrollment/register` | ✅ | Enroll in program |
| GET | `/api/enrollment/status` | ✅ | My enrollments |
| GET | `/api/enrollment/courses` | ✅ | My registered courses |

### Payment Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/payment/initiate` | ✅ | Initiate payment (get order id) |
| POST | `/api/payment/process` | ✅ | Process/confirm payment |
| GET | `/api/payment/history` | ✅ | Payment history |
| GET | `/api/payment/pending-fees` | ✅ | Pending fee amount |
| GET | `/api/payment/receipt/:payment_id` | ✅ | Get receipt |

### Counselling Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/counselling/counsellors` | ❌ | All counsellors |
| GET | `/api/counselling/slots?date=YYYY-MM-DD` | ❌ | Available time slots |
| POST | `/api/counselling/book` | ✅ | Book a session |
| GET | `/api/counselling/my-sessions` | ✅ | My sessions |
| PUT | `/api/counselling/cancel/:id` | ✅ | Cancel a session |

### Admin Routes (Admin only)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/dashboard` | 👑 | Dashboard stats |
| GET | `/api/admin/students` | 👑 | All students (paginated) |
| GET | `/api/admin/payments` | 👑 | All payments |
| GET | `/api/admin/export/csv?type=students` | 👑 | Export CSV |
| POST | `/api/admin/announcements` | 👑 | Create announcement |
| GET | `/api/admin/announcements` | 👑 | Get announcements |

**Auth headers:** `Authorization: Bearer <your_jwt_token>`

---

## 🔒 Security Features

- **Passwords** — bcrypt with 12 salt rounds
- **JWT** — signed with secret, expires in 7 days
- **Role-based access** — student / admin / faculty / counsellor
- **Transaction safety** — enrollment/payment use MySQL transactions
- **Input validation** — required field checks on all POST routes

---

## 💳 Integrating Real Payment Gateway (Razorpay)

1. Sign up at https://dashboard.razorpay.com
2. Add keys to `.env`:
```env
RAZORPAY_KEY_ID=rzp_test_XXXXXXXX
RAZORPAY_KEY_SECRET=XXXXXXXX
```
3. Install: `npm install razorpay`
4. In `paymentController.js → initiatePayment()`, create a Razorpay order:
```js
const Razorpay = require('razorpay');
const rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
const order = await rzp.orders.create({ amount: amount * 100, currency: 'INR', receipt: paymentId });
res.json({ order_id: order.id, key: process.env.RAZORPAY_KEY_ID, ... });
```
5. In the frontend, load Razorpay checkout script and handle the payment response.

---

## 📧 Enabling Email Notifications

1. Create a Gmail App Password: Google Account → Security → 2-Step → App Passwords
2. Add to `.env`:
```env
EMAIL_USER=your@gmail.com
EMAIL_PASSWORD=your_app_password
```
3. In controllers, use nodemailer (already in dependencies):
```js
const nodemailer = require('nodemailer');
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD }
});
await transporter.sendMail({ to: email, subject: '...', html: '...' });
```

---

## 🗄️ Database Tables Overview

| Table | Purpose |
|-------|---------|
| `users` | Authentication (email, password, role) |
| `students` | Personal info, address, guardian |
| `class_10th`, `class_12th` | Academic qualifications |
| `entrance_exams` | JEE/NATA/GATE scores |
| `programs` | B.Tech, M.Tech, BCA, etc. |
| `branches` | CSE, ECE, ME, etc. |
| `courses` | Individual subjects per semester |
| `faculty` | Teachers |
| `enrollments` | Student → Program mapping |
| `course_registrations` | Student → Course mapping |
| `fee_structure` | Fee amounts per program/semester |
| `payments` | All payment transactions |
| `payment_breakdown` | Fee-wise breakdown per payment |
| `counsellors` | Counsellor profiles |
| `counselling_sessions` | Booked sessions |
| `scholarships` | Available scholarships |
| `hostel_blocks`, `hostel_rooms` | Hostel management |
| `notifications` | Per-user alerts |
| `announcements` | College-wide announcements |
| `activity_logs` | System audit trail |

---

## 🚀 Production Deployment Checklist

- [ ] Change `JWT_SECRET` to a long random string (32+ chars)
- [ ] Change `DB_PASSWORD` to a strong password
- [ ] Set `NODE_ENV=production`
- [ ] Use a managed MySQL service (PlanetScale, AWS RDS, etc.)
- [ ] Set up HTTPS (Let's Encrypt or Cloudflare)
- [ ] Use PM2 or systemd to keep server running: `pm2 start server.js`
- [ ] Set up backups for MySQL database
- [ ] Configure `CLIENT_URL` to your actual domain
- [ ] Enable Razorpay live keys (replace test keys)

---

## 🛠️ Common Issues & Fixes

**❌ `ER_ACCESS_DENIED_ERROR` — DB connection fails**
→ Check `DB_USER`, `DB_PASSWORD`, `DB_HOST` in `.env`
→ Make sure MySQL is running: `sudo service mysql start`

**❌ `ER_NO_SUCH_TABLE` — Table not found**
→ You haven't run `schema.sql` yet. Run it in MySQL.

**❌ `JsonWebTokenError: invalid signature`**
→ JWT_SECRET in `.env` was changed. Log out and log back in.

**❌ Port already in use**
→ Change `PORT=5001` in `.env`, or kill the process: `lsof -i :5000`

**❌ CORS error on frontend**
→ Set `CLIENT_URL=http://localhost:3000` (or wherever your frontend runs)
→ Since the frontend is served from express itself, this is usually not an issue.

---

## 📞 API Testing with cURL

```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"pass123","full_name":"Test User","phone":"9876543210","dob":"2000-01-01","gender":"Male"}'

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"pass123"}'

# Get Programs (public)
curl http://localhost:5000/api/programs

# Enroll (with token)
curl -X POST http://localhost:5000/api/enrollment/register \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"program_id":1,"branch_id":1}'
```
