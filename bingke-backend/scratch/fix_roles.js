require('dotenv').config();
const mysql = require('mysql2/promise');

(async () => {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'bingke_db'
    });

    // Step 1: Add 'kasir' and 'superadmin' to ENUM
    await db.query(
        "ALTER TABLE users MODIFY COLUMN role ENUM('admin','member','kasir','superadmin') NOT NULL DEFAULT 'member'"
    );
    console.log("✅ ALTER TABLE: ENUM role sekarang mencakup 'admin', 'member', 'kasir', 'superadmin'");

    // Step 2: Set role kasir for user ID 7
    const [r] = await db.query("UPDATE users SET role = 'kasir' WHERE id = 7");
    console.log(`✅ User ID 7 (kasir@bingke.com) role -> kasir (affected: ${r.affectedRows})`);

    // Step 3: Show all users
    const [rows] = await db.query('SELECT id, name, email, role FROM users ORDER BY id');
    console.log('\n📋 Daftar pengguna setelah perbaikan:');
    console.table(rows);

    await db.end();
    process.exit(0);
})().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
});
