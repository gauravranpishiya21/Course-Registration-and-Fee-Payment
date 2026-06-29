// ================================================
// UPLOAD CONTROLLER — Profile Photos & Documents
// Uses multer for file handling, stores in public/uploads/
// ================================================

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/database');

// ── Ensure upload directories exist ─────────────
const PHOTO_DIR = path.join(__dirname, '..', 'public', 'uploads', 'photos');
const DOC_DIR = path.join(__dirname, '..', 'public', 'uploads', 'documents');
[PHOTO_DIR, DOC_DIR].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

// ── Multer config for photos ────────────────────
const photoStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, PHOTO_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `photo_${req.user.id}_${Date.now()}${ext}`);
    }
});

const photoUpload = multer({
    storage: photoStorage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) cb(null, true);
        else cb(new Error('Only JPG, PNG, WEBP images allowed'));
    }
}).single('photo');

// ── Multer config for documents ─────────────────
const docStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, DOC_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `doc_${req.user.id}_${Date.now()}${ext}`);
    }
});

const docUpload = multer({
    storage: docStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.pdf', '.webp'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) cb(null, true);
        else cb(new Error('Only JPG, PNG, PDF, WEBP files allowed'));
    }
}).single('document');

// ── POST /api/upload/photo ──────────────────────
exports.uploadPhoto = (req, res, next) => {
    photoUpload(req, res, async (err) => {
        if (err) return res.status(400).json({ success: false, message: err.message });
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

        try {
            const photoUrl = `/uploads/photos/${req.file.filename}`;
            await db.query('UPDATE students SET photo_url = ? WHERE user_id = ?', [photoUrl, req.user.id]);

            res.json({
                success: true,
                message: 'Profile photo uploaded successfully!',
                photo_url: photoUrl
            });
        } catch (e) { next(e); }
    });
};

// ── POST /api/upload/document ───────────────────
exports.uploadDocument = (req, res, next) => {
    docUpload(req, res, async (err) => {
        if (err) return res.status(400).json({ success: false, message: err.message });
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

        try {
            const docType = req.body.document_type;
            if (!docType) return res.status(400).json({ success: false, message: 'document_type is required.' });

            const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
            if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

            const fileUrl = `/uploads/documents/${req.file.filename}`;

            const [result] = await db.query(
                `INSERT INTO documents (student_id, document_type, file_name, file_url, file_size, status)
                 VALUES (?, ?, ?, ?, ?, 'pending')`,
                [students[0].id, docType, req.file.originalname, fileUrl, req.file.size]
            );

            res.json({
                success: true,
                message: `${docType.replace(/_/g, ' ')} uploaded successfully!`,
                document: {
                    id: result.insertId,
                    document_type: docType,
                    file_name: req.file.originalname,
                    file_url: fileUrl,
                    status: 'pending'
                }
            });
        } catch (e) { next(e); }
    });
};

// ── GET /api/upload/documents ───────────────────
exports.getDocuments = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [docs] = await db.query(
            `SELECT id, document_type, file_name, file_url, file_size, status, remarks,
                    uploaded_at, verified_at
             FROM documents WHERE student_id = ? ORDER BY uploaded_at DESC`,
            [students[0].id]
        );

        res.json({ success: true, data: docs });
    } catch (e) { next(e); }
};

// ── DELETE /api/upload/document/:id ─────────────
exports.deleteDocument = async (req, res, next) => {
    try {
        const [students] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
        if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });

        const [docs] = await db.query(
            'SELECT id, file_url FROM documents WHERE id = ? AND student_id = ?',
            [req.params.id, students[0].id]
        );
        if (!docs.length) return res.status(404).json({ success: false, message: 'Document not found.' });

        // Delete file from disk
        const filePath = path.join(__dirname, '..', 'public', docs[0].file_url);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

        await db.query('DELETE FROM documents WHERE id = ?', [docs[0].id]);

        res.json({ success: true, message: 'Document deleted.' });
    } catch (e) { next(e); }
};

// ── PUT /api/admin/document/:id/verify (Admin) ──
exports.verifyDocument = async (req, res, next) => {
    try {
        const { status, remarks } = req.body; // status: 'approved' or 'rejected'
        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
        }

        const [docs] = await db.query('SELECT id FROM documents WHERE id = ?', [req.params.id]);
        if (!docs.length) return res.status(404).json({ success: false, message: 'Document not found.' });

        await db.query(
            'UPDATE documents SET status = ?, remarks = ?, verified_at = NOW(), verified_by = ? WHERE id = ?',
            [status, remarks || null, req.user.id, req.params.id]
        );

        res.json({ success: true, message: `Document ${status}.` });
    } catch (e) { next(e); }
};
