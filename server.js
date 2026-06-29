// ================================================
// COURSE REGISTRATION SYSTEM - MAIN SERVER FILE
// ================================================

const express  = require('express');
const cors     = require('cors');
const dotenv   = require('dotenv');
const path     = require('path');

dotenv.config();
require('./config/database');  // Initialize DB pool

const app = express();

// ================================================
// MIDDLEWARE
// ================================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true
}));
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Serve frontend static files from public/
app.use(express.static(path.join(__dirname, 'public')));

// ================================================
// API ROUTES
// ================================================
app.use('/api/auth',        require('./routes/authRoutes'));
app.use('/api/students',    require('./routes/studentRoutes'));
app.use('/api/programs',    require('./routes/programRoutes'));
app.use('/api/enrollment',  require('./routes/enrollmentRoutes'));
app.use('/api/payment',     require('./routes/paymentRoutes'));
app.use('/api/counselling', require('./routes/counsellingRoutes'));
app.use('/api/admin',       require('./routes/adminRoutes'));

// ================================================
// HEALTH CHECK & ROOT
// ================================================
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
    res.json({
        message: 'Course Registration System API v1.0',
        status: 'active',
        docs: 'See README.md for full documentation',
        endpoints: {
            health:     'GET  /api/health',
            register:   'POST /api/auth/register',
            login:      'POST /api/auth/login',
            me:         'GET  /api/auth/me',
            profile:    'GET  /api/students/profile',
            programs:   'GET  /api/programs',
            courses:    'GET  /api/programs/courses',
            slots:      'GET  /api/counselling/slots?date=YYYY-MM-DD',
            book:       'POST /api/counselling/book',
            enroll:     'POST /api/enrollment/register',
            payment:    'POST /api/payment/process',
            mentor:     'GET  /api/mentors/my-mentor',
            adminDash:  'GET  /api/admin/dashboard  [admin only]',
            adminExp:   'GET  /api/admin/export/csv [admin only]'
        }
    });
});

// Catch-all: serve frontend for any non-API route (SPA support)
app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'), (err) => {
        if (err) res.status(404).json({ success: false, message: 'Route not found' });
    });
});

// ================================================
// ERROR HANDLING
// ================================================
app.use(require('./middleware/errorHandler'));

app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.url} not found` });
});

// ================================================
// START SERVER
// ================================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════╗
║   COURSE REGISTRATION SYSTEM - SERVER STARTED       ║
╠══════════════════════════════════════════════════════╣
║   🚀 Port    : ${PORT}                                  ║
║   🌍 Mode    : ${(process.env.NODE_ENV || 'development').padEnd(30)}║
║   📡 API     : http://localhost:${PORT}/api             ║
║   🏥 Health  : http://localhost:${PORT}/api/health      ║
╚══════════════════════════════════════════════════════╝
`);
});

process.on('unhandledRejection', (err) => {
    console.error('[UnhandledRejection]', err.message);
    process.exit(1);
});

module.exports = app;
