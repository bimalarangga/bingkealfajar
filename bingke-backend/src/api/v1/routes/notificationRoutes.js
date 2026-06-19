const express = require('express');
const router = express.Router();
const { saveFcmToken } = require('../controllers/notificationController');
const { verifyToken } = require('../middlewares/auth');

router.post('/fcm-token', verifyToken, saveFcmToken);

module.exports = router;
