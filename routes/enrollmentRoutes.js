const router = require('express').Router();
const ctrl   = require('../controllers/enrollmentController');
const { verifyToken, requireStudent } = require('../middleware/auth');

router.use(verifyToken);

router.post('/register',          requireStudent, ctrl.registerEnrollment);
router.get('/status',             requireStudent, ctrl.getEnrollmentStatus);
router.get('/courses',            requireStudent, ctrl.getRegisteredCourses);
router.get('/history',            requireStudent, ctrl.getStudentHistory);
router.post('/register-courses',  requireStudent, ctrl.registerCourses);

module.exports = router;

