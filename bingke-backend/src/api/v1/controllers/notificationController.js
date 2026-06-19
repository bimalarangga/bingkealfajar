const db = require('../../../config/db');

exports.saveFcmToken = async (req, res) => {
    const userId = req.user.id;
    const { token, platform = 'android' } = req.body;

    if (!token || typeof token !== 'string') {
        return res.status(400).json({ success: false, message: 'Token FCM diperlukan' });
    }

    try {
        await db.query(
            `INSERT INTO user_fcm_tokens (user_id, token, platform)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE
                platform = VALUES(platform),
                updated_at = CURRENT_TIMESTAMP`,
            [userId, token, platform]
        );

        res.status(200).json({
            success: true,
            message: 'FCM token saved'
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};
