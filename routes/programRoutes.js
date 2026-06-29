const router = require('express').Router();
const ctrl   = require('../controllers/programController');

// Public routes - no auth needed
router.get('/',                        ctrl.getAllPrograms);
router.get('/courses',                 ctrl.getCourses);
router.get('/courses-by-semester',     ctrl.getCoursesBySemester);
router.get('/fee-structure',           ctrl.getFeeStructure);
router.get('/:id',                     ctrl.getProgramById);

module.exports = router;

