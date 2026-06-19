// Trigger reload to load new env variables
require('dotenv').config();
const ngrokUpdater = require('./ngrokUpdater');
const http = require('http');
const { initWebSocket } = require('./websocket');

// Synchronize all configs dynamically with the running Ngrok tunnel
(async () => {
    await ngrokUpdater.run();

    // Verify and create runtime-managed tables if not exists
    const db = require('./config/db');
    try {
        await db.query(`
            CREATE TABLE IF NOT EXISTS chat_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                sender_id INT NOT NULL,
                receiver_id INT NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('[Database] Table "chat_messages" verified/created successfully.');

        await db.query(`
            CREATE TABLE IF NOT EXISTS user_fcm_tokens (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                token TEXT NOT NULL,
                token_hash CHAR(64) GENERATED ALWAYS AS (SHA2(token, 256)) STORED,
                platform VARCHAR(50) NOT NULL DEFAULT 'android',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                last_used_at TIMESTAMP NULL DEFAULT NULL,
                UNIQUE KEY unique_user_token (user_id, token_hash),
                INDEX idx_user_fcm_tokens_user_id (user_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('[Database] Table "user_fcm_tokens" verified/created successfully.');

        await db.query(`
            CREATE TABLE IF NOT EXISTS notification_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NULL,
                token TEXT NULL,
                type VARCHAR(100) NULL,
                payload JSON NULL,
                error_message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_notification_logs_user_id (user_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            )
        `);
        console.log('[Database] Table "notification_logs" verified/created successfully.');

        await db.query(`
            ALTER TABLE orders
            MODIFY status ENUM('pending', 'processing', 'processed', 'completed', 'cancelled', 'failed') DEFAULT 'pending'
        `);
        console.log('[Database] Orders status enum verified successfully.');
    } catch (err) {
        console.error('[Database] Failed to verify runtime tables:', err.sqlMessage || err.message || err.code || err);
    }
})();

const express = require('express');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Initialize WebSocket support
initWebSocket(server);

const productRoutes = require('./api/v1/routes/productRoutes');
const authRoutes = require('./api/v1/routes/authRoutes');
const orderRoutes = require('./api/v1/routes/orderRoutes');
const adminRoutes = require('./api/v1/routes/adminRoutes');
const notificationRoutes = require('./api/v1/routes/notificationRoutes');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// Test Route
app.get('/', (req, res) => {
    res.json({ message: "Selamat datang di API Bingke Al-Fajar v1" });
});

// Setup Port
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server Bingke Al-Fajar berjalan di port ${PORT}`);
});
