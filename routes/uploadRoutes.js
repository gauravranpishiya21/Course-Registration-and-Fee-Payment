// ================================================
// UPLOAD ROUTES — File upload endpoints
// ================================================

const router = require('express').Router();
const { verifyToken } = require('../middleware/auth');
const { uploadPhoto, uploadDocument, getDocuments, deleteDocument, verifyDocument } = require('../controllers/uploadController');

// Student routes (require auth)
router.post('/photo', verifyToken, uploadPhoto);
router.post('/document', verifyToken, uploadDocument);
router.get('/documents', verifyToken, getDocuments);
router.delete('/document/:id', verifyToken, deleteDocument);

// Admin route for document verification
router.put('/admin/document/:id/verify', verifyToken, verifyDocument);

module.exports = router;
