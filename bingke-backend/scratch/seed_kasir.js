require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

(async () => {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'bingke_db'
    });

    // 1. Fix all empty/null roles -> 'member'
    const [fixResult] = await db.query("UPDATE users SET role = 'member' WHERE role = '' OR role IS NULL");
    console.log(`✅ Fixed ${fixResult.affectedRows} empty roles -> member`);

    // 2. Set role = 'kasir' for kasir@bingke.com (ID 7)
    const [kasirUpdate] = await db.query("UPDATE users SET role = 'kasir' WHERE id = 7");
    console.log(`✅ Updated ID 7 (kasir@bingke.com) role -> kasir`);

    // 3. Show final result
    const [rows] = await db.query('SELECT id, name, email, role FROM users ORDER BY id');
    console.log('\n📋 Daftar semua pengguna sekarang:');
    console.table(rows);

    await db.end();
    process.exit(0);
})().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
});
