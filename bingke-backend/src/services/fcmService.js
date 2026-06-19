const db = require('../config/db');
const { getFirebaseAdmin } = require('../config/firebaseAdmin');

const ANDROID_CONFIG = {
    notification: {
        channelId: 'bingke_order_notifications',
        sound: 'default'
    }
};

const INVALID_TOKEN_CODES = new Set([
    'messaging/invalid-registration-token',
    'messaging/registration-token-not-registered',
    'messaging/invalid-argument'
]);

function stringifyData(data) {
    return Object.entries(data).reduce((payload, [key, value]) => {
        payload[key] = value === undefined || value === null ? '' : String(value);
        return payload;
    }, {});
}

async function logFcmError({ userId, token, type, payload, error }) {
    try {
        await db.query(
            `INSERT INTO notification_logs (user_id, token, type, payload, error_message)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, token, type, JSON.stringify(payload), error?.message || String(error)]
        );
    } catch (logError) {
        console.error('[FCM] Failed to write notification log:', logError.message);
    }
}

async function removeInvalidToken(token) {
    await db.query('DELETE FROM user_fcm_tokens WHERE token = ?', [token]);
}

async function sendDataMessageToUser(userId, data) {
    const [tokens] = await db.query(
        'SELECT token FROM user_fcm_tokens WHERE user_id = ?',
        [userId]
    );

    if (tokens.length === 0) {
        return { success: true, sent: 0, failed: 0 };
    }

    const admin = getFirebaseAdmin();
    const payloadData = stringifyData(data);
    let sent = 0;
    let failed = 0;

    for (const row of tokens) {
        const message = {
            token: row.token,
            data: payloadData,
            android: ANDROID_CONFIG
        };

        try {
            await admin.messaging().send(message);
            sent += 1;
            await db.query(
                'UPDATE user_fcm_tokens SET last_used_at = CURRENT_TIMESTAMP WHERE token = ?',
                [row.token]
            );
        } catch (error) {
            failed += 1;
            console.error('[FCM] Send failed:', error.code || error.message);
            await logFcmError({
                userId,
                token: row.token,
                type: payloadData.type,
                payload: message,
                error
            });

            if (INVALID_TOKEN_CODES.has(error.code)) {
                await removeInvalidToken(row.token);
            }
        }
    }

    return { success: failed === 0, sent, failed };
}

function getOrderStatusPayload(orderId, status) {
    const messages = {
        processed: `Pesanan #${orderId} sedang diproses.`,
        completed: `Pesanan #${orderId} sudah selesai.`,
        failed: `Pesanan #${orderId} gagal diproses.`
    };

    if (!messages[status]) {
        return null;
    }

    return {
        type: 'order_status',
        status,
        order_id: String(orderId),
        message: messages[status]
    };
}

async function sendOrderStatusNotification(userId, orderId, status) {
    const payload = getOrderStatusPayload(orderId, status);
    if (!payload) {
        return { success: true, sent: 0, failed: 0, skipped: true };
    }

    return sendDataMessageToUser(userId, payload);
}

async function sendAdminChatNotification(userId) {
    return sendDataMessageToUser(userId, {
        type: 'admin_chat',
        message: 'Admin mengirim pesan baru.'
    });
}

module.exports = {
    sendDataMessageToUser,
    sendOrderStatusNotification,
    sendAdminChatNotification
};
