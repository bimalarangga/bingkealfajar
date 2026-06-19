const WebSocket = require('ws');
const http = require('http');

async function getAdminToken() {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({ email: 'admin@bingke.com', password: 'admin123' });
        
        const req = http.request({
            hostname: 'localhost',
            port: 3000,
            path: '/api/v1/auth/login',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': payload.length
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.token) {
                        resolve(parsed);
                    } else {
                        reject(new Error('No token returned: ' + JSON.stringify(parsed)));
                    }
                } catch (err) {
                    reject(err);
                }
            });
        });

        req.on('error', (err) => reject(err));
        req.write(payload);
        req.end();
    });
}

async function run() {
    try {
        console.log('Logging in as admin...');
        const authData = await getAdminToken();
        const token = authData.token;
        const userId = authData.user.id;
        console.log('Login success! User ID:', userId, 'Token:', token.substring(0, 20) + '...');

        const wsUrl = `ws://localhost:3000/ws/chat?userId=${userId}&role=admin&token=${encodeURIComponent(token)}`;
        console.log('Connecting to WebSocket:', wsUrl);

        const ws = new WebSocket(wsUrl);

        ws.on('open', () => {
            console.log('Admin WebSocket connected successfully!');
        });

        ws.on('message', (data) => {
            console.log('Received message:', data.toString());
        });

        ws.on('close', (code, reason) => {
            console.log('Connection closed:', code, reason.toString());
            process.exit(0);
        });

        ws.on('error', (err) => {
            console.error('WebSocket Error:', err.message);
        });

        setTimeout(() => {
            console.log('Closing client after 3 seconds...');
            ws.close();
        }, 3000);

    } catch (err) {
        console.error('Run failed:', err.message);
    }
}

run();
