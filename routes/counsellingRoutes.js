const router = require('express').Router();
const ctrl   = require('../controllers/counsellingController');
const { verifyToken, requireStudent, requireRole } = require('../middleware/auth');

router.get('/counsellors',     ctrl.getCounsellors);       // public
router.get('/slots',           ctrl.getAvailableSlots);    // public

router.use(verifyToken);

// Student endpoints
router.post('/book',           requireStudent, ctrl.bookSession);
router.get('/my-sessions',     requireStudent, ctrl.getMySessions);
router.put('/cancel/:id',      requireStudent, ctrl.cancelSession);

// Interactive messaging within sessions
router.post('/sessions/:sessionId/messages', ctrl.sendMessage);
router.get('/sessions/:sessionId/messages',  ctrl.getMessages);

// Goals & needs
router.post('/goals',          requireStudent, ctrl.saveGoals);
router.get('/goals',           requireStudent, ctrl.getGoals);

// Clearance
router.get('/clearance-status', requireStudent, ctrl.getClearanceStatus);
router.post('/clear/:studentId', requireRole('counsellor', 'admin'), ctrl.clearStudent);
router.put('/complete/:id',      requireRole('counsellor', 'admin'), ctrl.completeSession);

// AI Recommendation
router.post('/recommend',       requireStudent, ctrl.getRecommendations);

module.exports = router;
