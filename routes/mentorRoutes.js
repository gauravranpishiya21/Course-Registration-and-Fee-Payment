const router = require('express').Router();
const ctrl   = require('../controllers/mentorController');
const { verifyToken, requireStudent, requireRole } = require('../middleware/auth');

router.use(verifyToken);

// Student endpoints
router.get('/my-mentor',   requireStudent, ctrl.getMyMentor);
router.post('/messages',   requireStudent, ctrl.sendMessage);
router.get('/messages',    requireStudent, ctrl.getMessages);

// Admin endpoint
router.get('/list',        requireRole('admin'), ctrl.listMentors);

module.exports = router;
