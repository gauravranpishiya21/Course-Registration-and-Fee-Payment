const router = require('express').Router();
const ctrl   = require('../controllers/studentController');
const { verifyToken, requireStudent } = require('../middleware/auth');

router.use(verifyToken);

router.get('/profile',              requireStudent, ctrl.getProfile);
router.put('/profile',              requireStudent, ctrl.updateProfile);
router.post('/qualifications',      requireStudent, ctrl.saveQualifications);
router.get('/documents',            requireStudent, ctrl.getDocuments);
router.get('/notifications',        requireStudent, ctrl.getNotifications);
router.get('/profile-completion',   requireStudent, ctrl.getProfileCompletion);

// Academic History
router.post('/academic-history',        requireStudent, ctrl.saveAcademicHistory);
router.put('/academic-history/:id',     requireStudent, ctrl.updateAcademicRecord);
router.get('/academic-history',         requireStudent, ctrl.getAcademicHistory);
router.delete('/academic-history/:id',  requireStudent, ctrl.deleteAcademicRecord);

module.exports = router;
