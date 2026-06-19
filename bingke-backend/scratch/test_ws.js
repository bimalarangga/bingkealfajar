const WebSocket = require('ws');

const wsUrl = 'wss://resident-pry-sitcom.ngrok-free.dev/ws/chat?userId=2&role=member';
console.log('Connecting to public URL:', wsUrl);

const ws = new WebSocket(wsUrl);

ws.on('open', () => {
    console.log('Connected successfully to Ngrok!');
    ws.close();
    process.exit(0);
});

ws.on('error', (err) => {
    console.error('Connection error via Ngrok:', err.message);
    process.exit(1);
});

ws.on('close', (code, reason) => {
    console.log('Connection closed via Ngrok:', code, reason.toString());
});

setTimeout(() => {
    console.log('Timeout trying to connect.');
    process.exit(1);
}, 5000);
