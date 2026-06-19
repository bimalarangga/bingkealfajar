const db = require('../../../config/db');
const midtransClient = require('midtrans-client');
const { sendOrderStatusNotification } = require('../../../services/fcmService');

// Initialize Midtrans Snap
let snap = new midtransClient.Snap({
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    serverKey: process.env.MIDTRANS_SERVER_KEY,
    clientKey: process.env.MIDTRANS_CLIENT_KEY
});

// @desc    Create new order (Checkout with Midtrans)
// @route   POST /api/v1/orders/checkout
exports.checkout = async (req, res) => {
    const { items, shipping_address, total_amount, customer_details } = req.body;
    const userId = req.user.id;

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        // 1. Simpan ke tabel Orders
        const [orderResult] = await connection.query(
            "INSERT INTO orders (user_id, total_amount, shipping_address, status) VALUES (?, ?, ?, 'pending')",
            [userId, total_amount, shipping_address]
        );
        const orderId = orderResult.insertId;

        // 2. Simpan items & Update Stok
        for (let item of items) {
            const [product] = await connection.query("SELECT stock FROM products WHERE id = ?", [item.product_id]);

            if (product[0].stock < item.quantity) {
                throw new Error(`Stok untuk produk ID ${item.product_id} tidak mencukupi`);
            }

            await connection.query(
                "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)",
                [orderId, item.product_id, item.quantity, item.price]
            );

            await connection.query(
                "UPDATE products SET stock = stock - ? WHERE id = ?",
                [item.quantity, item.product_id]
            );
        }

        // 3. Integrasi Midtrans Snap
        let parameter = {
            "transaction_details": {
                "order_id": `ORDER-${orderId}-${Date.now()}`,
                "gross_amount": total_amount
            },
            "credit_card": {
                "secure": true
            },
            "customer_details": {
                "first_name": customer_details?.name || "Customer",
                "email": customer_details?.email || "",
                "phone": customer_details?.phone || ""
            }
        };

        const transaction = await snap.createTransaction(parameter);
        const snapToken = transaction.token;
        const snapRedirectUrl = transaction.redirect_url;

        // Simpan snap_token ke database
        await connection.query(
            "UPDATE orders SET snap_token = ? WHERE id = ?",
            [snapToken, orderId]
        );

        await connection.commit();
        res.status(201).json({ 
            success: true, 
            message: "Pesanan berhasil dibuat", 
            orderId,
            snapToken,
            snapRedirectUrl
        });

    } catch (err) {
        await connection.rollback();
        res.status(400).json({ success: false, error: err.message });
    } finally {
        connection.release();
    }
};

// @desc    Get all orders (Admin only)
// @route   GET /api/v1/orders/admin/list
exports.getAdminOrders = async (req, res) => {
    try {
        const [orders] = await db.query(`
            SELECT o.*, u.name as customer_name 
            FROM orders o 
            JOIN users u ON o.user_id = u.id 
            ORDER BY o.created_at DESC
        `);

        if (orders.length > 0) {
            const orderIds = orders.map(o => o.id);
            const [items] = await db.query(`
                SELECT oi.*, p.name as product_name, p.image_url 
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id IN (?)
            `, [orderIds]);

            // Map items to their respective orders
            orders.forEach(order => {
                order.items = items.filter(item => item.order_id === order.id);
            });
        } else {
            orders.forEach(order => {
                order.items = [];
            });
        }

        res.status(200).json({ success: true, data: orders });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Get user orders
// @route   GET /api/v1/orders/my-orders
exports.getMyOrders = async (req, res) => {
    const userId = req.user.id;
    try {
        const [orders] = await db.query(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC",
            [userId]
        );
        res.status(200).json({ success: true, data: orders });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Midtrans Notification Handler
// @route   POST /api/v1/orders/notification
exports.midtransNotification = async (req, res) => {
    try {
        // Intercept test notification from Midtrans dashboard
        if (req.body && req.body.order_id && req.body.order_id.includes('payment_notif_test')) {
            console.log("Menerima test notifikasi dari Midtrans. Mengembalikan status 200 OK.");
            return res.status(200).json({ status: "OK", message: "Test notification received successfully" });
        }

        const statusResponse = await snap.transaction.notification(req.body);
        const orderIdPart = statusResponse.order_id.split('-')[1]; // Ambil orderId asli dari ORDER-ID-TIMESTAMP
        const transactionStatus = statusResponse.transaction_status;
        const fraudStatus = statusResponse.fraud_status;

        let orderStatus = 'pending';

        if (transactionStatus == 'capture') {
            if (fraudStatus == 'challenge') {
                orderStatus = 'pending';
            } else if (fraudStatus == 'accept') {
                orderStatus = 'processing';
            }
        } else if (transactionStatus == 'settlement') {
            orderStatus = 'processing';
        } else if (transactionStatus == 'cancel' || transactionStatus == 'deny' || transactionStatus == 'expire') {
            orderStatus = 'cancelled';
        } else if (transactionStatus == 'pending') {
            orderStatus = 'pending';
        }

        await db.query("UPDATE orders SET status = ? WHERE id = ?", [orderStatus, orderIdPart]);

        res.status(200).json({ status: "OK" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// @desc    Update order status (Admin only)
// @route   PUT /api/v1/orders/:id/status
exports.updateOrderStatus = async (req, res) => {
    const { status } = req.body;
    const orderId = req.params.id;

    if (!['pending', 'processing', 'processed', 'completed', 'cancelled', 'failed'].includes(status)) {
        return res.status(400).json({ success: false, message: "Status tidak valid" });
    }

    try {
        const [orders] = await db.query("SELECT id, user_id FROM orders WHERE id = ?", [orderId]);
        if (orders.length === 0) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan" });
        }

        await db.query("UPDATE orders SET status = ? WHERE id = ?", [status, orderId]);

        let notification = { skipped: true };
        try {
            notification = await sendOrderStatusNotification(orders[0].user_id, orderId, status);
        } catch (fcmError) {
            console.error('[FCM] Order status notification failed:', fcmError.message);
        }

        res.status(200).json({
            success: true,
            message: `Status pesanan berhasil diperbarui menjadi ${status}`,
            notification
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Get order detail by ID (with items)
// @route   GET /api/v1/orders/:id
exports.getOrderById = async (req, res) => {
    const orderId = req.params.id;
    const userId = req.user.id;
    try {
        const [orders] = await db.query(
            "SELECT * FROM orders WHERE id = ? AND user_id = ?",
            [orderId, userId]
        );
        if (orders.length === 0) {
            return res.status(404).json({ success: false, error: "Pesanan tidak ditemukan" });
        }
        const order = orders[0];

        const [items] = await db.query(`
            SELECT oi.*, p.name as product_name, p.image_url 
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = ?
        `, [orderId]);

        order.items = items;

        res.status(200).json({ success: true, data: order });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Payment Finish Callback (for WebView interception)
// @route   GET /api/v1/orders/finish
exports.paymentFinishRedirect = (req, res) => {
    res.send(`
        <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Pembayaran Selesai</title>
                <style>
                    body { font-family: sans-serif; text-align: center; padding: 50px; }
                    h1 { color: #4CAF50; }
                </style>
            </head>
            <body>
                <h1>Pembayaran Selesai!</h1>
                <p>Silakan tutup halaman ini atau kembali ke aplikasi.</p>
                <script>
                    if (window.Android) {
                        window.Android.onPaymentComplete();
                    }
                </script>
            </body>
        </html>
    `);
};
