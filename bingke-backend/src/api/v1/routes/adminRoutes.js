const express = require('express');
const router = express.Router();
const { updateUserRole, getUsers } = require('../controllers/adminController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

router.put('/update-role/:id', verifyToken, authorizeRole('admin', 'superadmin'), updateUserRole);

// Admin & Superadmin: Mengambil daftar semua user
router.get('/users', verifyToken, authorizeRole('admin', 'superadmin'), getUsers);

module.exports = router;