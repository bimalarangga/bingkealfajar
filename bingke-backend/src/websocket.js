const url = require('url');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const db = require('./config/db');
const { sendAdminChatNotification } = require('./services/fcmService');

function initWebSocket(server) {
    const wss = new WebSocket.Server({ noServer: true });

    // Store active connections: userId -> ws socket
    const clients = new Map();

    // Helper to broadcast updated customer list to all active admins
    async function broadcastChatUsersToAdmins() {
        try {
            const [chatUsers] = await db.query(`
                SELECT u.id, u.name, u.email, MAX(m.created_at) as latest_message_time
                FROM users u
                JOIN chat_messages m ON u.id = m.sender_id OR u.id = m.receiver_id
                WHERE u.role != 'admin'
                GROUP BY u.id, u.name, u.email
                ORDER BY latest_message_time DESC
            `);
            
            const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin'");
            admins.forEach(admin => {
                const adminSocket = clients.get(admin.id);
                if (adminSocket && adminSocket.readyState === WebSocket.OPEN) {
                    adminSocket.send(JSON.stringify({ type: 'chat_users', users: chatUsers }));
                }
            });
        } catch (err) {
            console.error('[WebSocket] Error broadcasting chat users:', err.message);
        }
    }

    // Listen to HTTP upgrade requests on the server
    server.on('upgrade', (request, socket, head) => {
        const parsedUrl = url.parse(request.url);
        if (parsedUrl.pathname === '/ws/chat') {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        } else {
            socket.destroy();
        }
    });

    wss.on('connection', async (ws, request) => {
        const query = url.parse(request.url, true).query;
        const userId = parseInt(query.userId);
        const requestedRole = query.role || 'member';
        const token = query.token;
        let role = requestedRole;

        if (!userId) {
            ws.close(1008, 'Missing userId in query parameters');
            return;
        }

        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                if (parseInt(decoded.id) !== userId) {
                    ws.close(1008, 'Invalid user token');
                    return;
                }
            } catch (err) {
                ws.close(1008, 'Invalid user token');
                return;
            }
        }

        try {
            const [users] = await db.query('SELECT role FROM users WHERE id = ?', [userId]);
            if (users.length === 0) {
                ws.close(1008, 'User not found');
                return;
            }
            role = users[0].role;
        } catch (err) {
            console.error('[WebSocket] Failed to verify user role:', err.message);
            ws.close(1011, 'Unable to verify user role');
            return;
        }

        console.log(`[WebSocket] Client connected: UserID=${userId}, Role=${role}`);
        clients.set(userId, ws);

        // Notify client connection success
        ws.send(JSON.stringify({ type: 'connected', userId, role }));

        try {
            // Find or default the admin's User ID
            const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
            const adminId = admins[0]?.id || 1;

            if (role === 'admin') {
                // Send list of all users who have chat history with the admin, ordered by latest message time
                const [chatUsers] = await db.query(`
                    SELECT u.id, u.name, u.email, MAX(m.created_at) as latest_message_time
                    FROM users u
                    JOIN chat_messages m ON u.id = m.sender_id OR u.id = m.receiver_id
                    WHERE u.role != 'admin'
                    GROUP BY u.id, u.name, u.email
                    ORDER BY latest_message_time DESC
                `);
                ws.send(JSON.stringify({ type: 'chat_users', users: chatUsers }));
            } else {
                // For member: Load ONLY this user's chat messages with the admin
                const [history] = await db.query(`
                    SELECT * FROM chat_messages 
                    WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
                    ORDER BY created_at ASC
                `, [userId, adminId, adminId, userId]);

                ws.send(JSON.stringify({ type: 'history', messages: history }));
            }
        } catch (err) {
            console.error('[WebSocket] Error during initial connection handling:', err.message);
        }

        ws.on('message', async (messageStr) => {
            try {
                const data = JSON.parse(messageStr);
                
                if (data.type === 'message') {
                    const { receiverId, message } = data;
                    if (!receiverId || !message || message.trim() === '') return;

                    if (requestedRole === 'admin' && role !== 'admin') {
                        ws.send(JSON.stringify({ type: 'error', message: 'Tidak diizinkan mengirim pesan sebagai admin.' }));
                        return;
                    }

                    // Save message to MySQL database for persistence
                    const [result] = await db.query(
                        "INSERT INTO chat_messages (sender_id, receiver_id, message) VALUES (?, ?, ?)",
                        [userId, receiverId, message]
                    );

                    const savedMessage = {
                        id: result.insertId,
                        sender_id: userId,
                        receiver_id: parseInt(receiverId),
                        message,
                        created_at: new Date().toISOString()
                    };

                    // Send confirmation back to the sender
                    ws.send(JSON.stringify({ type: 'message', message: savedMessage }));

                    // Deliver to receiver socket if they are online
                    const receiverSocket = clients.get(parseInt(receiverId));
                    if (receiverSocket && receiverSocket.readyState === WebSocket.OPEN) {
                        receiverSocket.send(JSON.stringify({ type: 'message', message: savedMessage }));
                    }

                    // If sender is a member, also broadcast to any connected admins to update their UI
                    if (role === 'member') {
                        const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin'");
                        admins.forEach(admin => {
                            if (admin.id !== parseInt(receiverId)) {
                                const adminSocket = clients.get(admin.id);
                                if (adminSocket && adminSocket.readyState === WebSocket.OPEN) {
                                    adminSocket.send(JSON.stringify({ type: 'message', message: savedMessage }));
                                }
                            }
                        });
                    }

                    // Auto refresh customer list for all connected admins
                    await broadcastChatUsersToAdmins();

                    if (role === 'admin') {
                        try {
                            await sendAdminChatNotification(parseInt(receiverId));
                        } catch (fcmError) {
                            console.error('[FCM] Admin chat notification failed:', fcmError.message);
                        }
                    }

                } else if (data.type === 'get_history_with') {
                    // Admin requesting chat history with a specific member
                    const targetUserId = parseInt(data.userId);
                    const [history] = await db.query(`
                        SELECT * FROM chat_messages 
                        WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
                        ORDER BY created_at ASC
                    `, [userId, targetUserId, targetUserId, userId]);

                    ws.send(JSON.stringify({ type: 'history', targetUserId, messages: history }));

                } else if (data.type === 'clear_chat') {
                    // Delete all messages between the user and the target user
                    const targetUserId = parseInt(data.targetUserId);
                    if (!targetUserId) return;

                    await db.query(`
                        DELETE FROM chat_messages 
                        WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
                    `, [userId, targetUserId, targetUserId, userId]);

                    console.log(`[WebSocket] Chat cleared between UserID=${userId} and UserID=${targetUserId}`);

                    const clearEvent = { type: 'chat_cleared', userId, targetUserId };

                    // Notify sender
                    ws.send(JSON.stringify(clearEvent));

                    // Notify the other party if online
                    const otherSocket = clients.get(targetUserId);
                    if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
                        otherSocket.send(JSON.stringify(clearEvent));
                    }

                    // If deleter is member, notify other admins
                    if (role === 'member') {
                        const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin'");
                        admins.forEach(admin => {
                            if (admin.id !== targetUserId) {
                                const adminSocket = clients.get(admin.id);
                                if (adminSocket && adminSocket.readyState === WebSocket.OPEN) {
                                    adminSocket.send(JSON.stringify(clearEvent));
                                }
                            }
                        });
                    }

                    // Auto refresh customer list for all connected admins
                    await broadcastChatUsersToAdmins();

                } else if (data.type === 'delete_message') {
                    // Delete a message by ID
                    const messageId = parseInt(data.messageId);
                    if (!messageId) return;

                    // Verify the user owns the message or is an admin
                    const [rows] = await db.query("SELECT * FROM chat_messages WHERE id = ?", [messageId]);
                    if (rows.length === 0) return;

                    const msg = rows[0];
                    const isOwner = msg.sender_id === userId;
                    const isAdmin = role === 'admin';

                    if (!isOwner && !isAdmin) {
                        ws.send(JSON.stringify({ type: 'error', message: 'Tidak diizinkan menghapus pesan ini.' }));
                        return;
                    }

                    // Delete from database
                    await db.query("DELETE FROM chat_messages WHERE id = ?", [messageId]);
                    console.log(`[WebSocket] Message ID=${messageId} deleted by UserID=${userId}`);

                    const deleteEvent = { type: 'message_deleted', messageId };

                    // Notify sender
                    ws.send(JSON.stringify(deleteEvent));

                    // Notify the other party
                    const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
                    const otherSocket = clients.get(otherUserId);
                    if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
                        otherSocket.send(JSON.stringify(deleteEvent));
                    }

                    // Also notify all admins if the deleter was a member
                    if (role === 'member') {
                        const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin'");
                        admins.forEach(admin => {
                            if (admin.id !== otherUserId) {
                                const adminSocket = clients.get(admin.id);
                                if (adminSocket && adminSocket.readyState === WebSocket.OPEN) {
                                    adminSocket.send(JSON.stringify(deleteEvent));
                                }
                            }
                        });
                    }

                    // Auto refresh customer list for all connected admins
                    await broadcastChatUsersToAdmins();
                }
            } catch (err) {
                console.error('[WebSocket] Error processing message payload:', err.message);
            }
        });

        ws.on('close', () => {
            console.log(`[WebSocket] Client disconnected: UserID=${userId}`);
            clients.delete(userId);
        });

        ws.on('error', (err) => {
            console.error(`[WebSocket] Error for client UserID=${userId}:`, err.message);
            clients.delete(userId);
        });
    });

    console.log('[WebSocket] Server listening for connections on path: /ws/chat');
}

module.exports = { initWebSocket };
