// ================================================
// REPORT ROUTES — Admin CSV/data export
// ================================================

const router = require('express').Router();
const { verifyToken } = require('../middleware/auth');
const {
    getStudentReport,
    getPaymentReport,
    getFeeDefaulters,
    getActivityLogs
} = require('../controllers/reportController');

// All report routes require admin auth
router.get('/students',       verifyToken, getStudentReport);
router.get('/payments',       verifyToken, getPaymentReport);
router.get('/defaulters',     verifyToken, getFeeDefaulters);
router.get('/activity-logs',  verifyToken, getActivityLogs);

module.exports = router;
