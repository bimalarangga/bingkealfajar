const express = require('express');
const router = express.Router();
const { getProducts, getProductById, createProduct, updateProduct, deleteProduct, getCategories } = require('../controllers/productController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

router.get('/', getProducts);
router.get('/categories/list', getCategories);
router.get('/:id', getProductById);

// Hanya Admin dan Superadmin yang bisa akses route di bawah ini
router.post('/', verifyToken, authorizeRole('admin', 'superadmin'), createProduct);
router.put('/:id', verifyToken, authorizeRole('admin', 'superadmin'), updateProduct);
router.delete('/:id', verifyToken, authorizeRole('admin', 'superadmin'), deleteProduct);

module.exports = router;
