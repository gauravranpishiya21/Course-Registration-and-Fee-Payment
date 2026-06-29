const router = require('express').Router();
const ctrl   = require('../controllers/paymentController');
const { verifyToken, requireStudent } = require('../middleware/auth');

router.use(verifyToken);

router.post('/initiate',              requireStudent, ctrl.initiatePayment);
router.post('/process',               requireStudent, ctrl.processPayment);
router.get('/history',                requireStudent, ctrl.getPaymentHistory);
router.get('/pending-fees',           requireStudent, ctrl.getPendingFees);
router.get('/fee-structure',          requireStudent, ctrl.getFeeStructure);
router.get('/receipt/:payment_id',    requireStudent, ctrl.getReceipt);

// Razorpay payment gateway
router.post('/create-order',          requireStudent, ctrl.createRazorpayOrder);
router.post('/verify',                requireStudent, ctrl.verifyRazorpayPayment);

module.exports = router;
