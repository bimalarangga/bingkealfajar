const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config();

async function seed() {
    console.log("Menghubungkan ke database...");
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || ''
    });

    try {
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'bingke_alfajar_db'}\``);
        await connection.query(`USE \`${process.env.DB_NAME || 'bingke_alfajar_db'}\``);

        console.log("Menghapus tabel lama...");
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        await connection.query('DROP TABLE IF EXISTS order_items');
        await connection.query('DROP TABLE IF EXISTS orders');
        await connection.query('DROP TABLE IF EXISTS products');
        await connection.query('DROP TABLE IF EXISTS categories');
        await connection.query('DROP TABLE IF EXISTS users');
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');

        console.log("Membuat tabel baru...");

        await connection.query(`
            CREATE TABLE users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(100) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                phone VARCHAR(20),
                role ENUM('admin', 'kasir', 'member') DEFAULT 'member',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await connection.query(`
            CREATE TABLE categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                description TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await connection.query(`
            CREATE TABLE products (
                id INT AUTO_INCREMENT PRIMARY KEY,
                category_id INT,
                name VARCHAR(100) NOT NULL,
                description TEXT,
                price DECIMAL(10, 2) NOT NULL,
                stock INT DEFAULT 0,
                image_url VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
            )
        `);

        await connection.query(`
            CREATE TABLE orders (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT,
                total_amount DECIMAL(10, 2) NOT NULL,
                shipping_address TEXT,
                status ENUM('pending', 'processing', 'processed', 'completed', 'cancelled', 'failed') DEFAULT 'pending',
                snap_token VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        await connection.query(`
            CREATE TABLE order_items (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_id INT,
                product_id INT,
                quantity INT NOT NULL,
                price DECIMAL(10, 2) NOT NULL,
                FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )
        `);

        console.log("Menambahkan data dummy...");

        const adminPassword = await bcrypt.hash('admin123', 10);
        const kasirPassword = await bcrypt.hash('kasir123', 10);
        const memberPassword = await bcrypt.hash('member123', 10);
        
        const [users] = await connection.query(`
            INSERT INTO users (name, email, password, phone, role) VALUES 
            ('Admin Bingke', 'admin@bingke.com', ?, '081234567890', 'admin'),
            ('Kasir Bingke', 'kasir@bingke.com', ?, '081234567891', 'kasir'),
            ('Budi Santoso', 'budi@gmail.com', ?, '081298765432', 'member'),
            ('Siti Aminah', 'siti@gmail.com', ?, '085612345678', 'member')
        `, [adminPassword, kasirPassword, memberPassword, memberPassword]);
        
        const adminId = users.insertId;
        const kasirId = adminId + 1;
        const member1Id = adminId + 2;
        const member2Id = adminId + 3;

        const [categories] = await connection.query(`
            INSERT INTO categories (name, description) VALUES 
            ('Bingke Ori', 'Kue Bingke rasa original khas Pontianak'),
            ('Bingke Varian', 'Kue Bingke dengan berbagai pilihan rasa menarik')
        `);
        
        const catOriId = categories.insertId;
        const catVarId = catOriId + 1;

        const [products] = await connection.query(`
            INSERT INTO products (category_id, name, description, price, stock, image_url) VALUES 
            (?, 'Bingke Original', 'Bingke telur manis lembut dengan resep asli Pontianak', 20000, 50, 'https://via.placeholder.com/150'),
            (?, 'Bingke Berendam', 'Bingke original yang disajikan dengan kuah manis', 25000, 30, 'https://via.placeholder.com/150'),
            (?, 'Bingke Keju', 'Bingke dengan taburan keju melimpah', 25000, 20, 'https://via.placeholder.com/150'),
            (?, 'Bingke Coklat', 'Bingke dengan campuran coklat premium', 25000, 25, 'https://via.placeholder.com/150'),
            (?, 'Bingke Pandan', 'Bingke dengan aroma dan rasa pandan asli', 22000, 40, 'https://via.placeholder.com/150')
        `, [catOriId, catOriId, catVarId, catVarId, catVarId]);

        const prodOriId = products.insertId;
        const prodBerendamId = prodOriId + 1;
        const prodKejuId = prodOriId + 2;

        const [orders] = await connection.query(`
            INSERT INTO orders (user_id, total_amount, shipping_address, status) VALUES 
            (?, 45000, 'Jl. Jendral Sudirman No. 1, Pontianak', 'completed'),
            (?, 25000, 'Jl. Gajah Mada No. 10, Pontianak', 'processing'),
            (?, 42000, 'Jl. Ahmad Yani No. 5, Pontianak', 'pending')
        `, [member1Id, member2Id, member1Id]);

        const order1Id = orders.insertId;
        const order2Id = order1Id + 1;
        const order3Id = order1Id + 2;

        await connection.query(`
            INSERT INTO order_items (order_id, product_id, quantity, price) VALUES 
            (?, ?, 1, 20000),
            (?, ?, 1, 25000),
            (?, ?, 1, 25000),
            (?, ?, 1, 20000),
            (?, ?, 1, 22000)
        `, [
            order1Id, prodOriId,
            order1Id, prodKejuId,
            order2Id, prodKejuId,
            order3Id, prodOriId,
            order3Id, prodOriId + 4 // prodPandanId
        ]);

        console.log("Seeding data berhasil diselesaikan!");

    } catch (error) {
        console.error("Terjadi kesalahan saat seeding:", error);
    } finally {
        await connection.end();
    }
}

seed();
