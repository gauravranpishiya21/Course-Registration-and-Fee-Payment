const router = require('express').Router();
const ctrl   = require('../controllers/adminController');
const uploadCtrl = require('../controllers/uploadController');
const reportCtrl = require('../controllers/reportController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

router.use(verifyToken, requireAdmin);

router.get('/dashboard',              ctrl.getDashboard);
router.get('/students',               ctrl.getAllStudents);
router.get('/payments',               ctrl.getAllPayments);
router.get('/export/csv',             ctrl.exportCSV);
router.post('/announcements',         ctrl.createAnnouncement);
router.get('/announcements',          ctrl.getAnnouncements);

// Activity logs (now exposed to admin UI)
router.get('/activity-logs',          reportCtrl.getActivityLogs);

// Document verification (now wired to admin)
router.get('/documents/pending',      ctrl.getPendingDocuments);
router.put('/document/:id/verify',    uploadCtrl.verifyDocument);

module.exports = router;

