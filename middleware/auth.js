const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token.' });
    }
};

const requireAdmin = (req, res, next) => {
    if (req.user?.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access required.' });
    }
    next();
};

const requireVerified = (req, res, next) => {
    if (req.user?.role === 'student' && req.user?.is_verified === false) {
        return res.status(403).json({
            success: false,
            message: 'Please verify your email first.',
            requires_verification: true
        });
    }
    next();
};

const requireStudent = (req, res, next) => {
    if (!['student', 'admin'].includes(req.user?.role)) {
        return res.status(403).json({ success: false, message: 'Student access required.' });
    }
    next();
};

// requireRole('admin', 'faculty') — allow multiple roles
const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
        return res.status(403).json({ success: false, message: `Access denied. Required role: ${roles.join(' or ')}.` });
    }
    next();
};

module.exports = { verifyToken, requireAdmin, requireStudent, requireVerified, requireRole };
