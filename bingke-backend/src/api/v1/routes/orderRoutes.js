const express = require('express');
const router = express.Router();
const { checkout, getAdminOrders, getMyOrders, getOrderById, midtransNotification, updateOrderStatus, paymentFinishRedirect } = require('../controllers/orderController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

router.post('/checkout', verifyToken, checkout);
router.get('/my-orders', verifyToken, getMyOrders);
router.get('/finish', paymentFinishRedirect);
router.post('/notification', midtransNotification);
router.get('/admin/list', verifyToken, authorizeRole('admin', 'kasir'), getAdminOrders);
router.put('/:id/status', verifyToken, authorizeRole('admin'), updateOrderStatus);
router.get('/:id', verifyToken, getOrderById);

module.exports = router;
