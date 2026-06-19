const db = require('../../../config/db');

// @desc    Get all products
// @route   GET /api/v1/products
exports.getProducts = async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM products");
        res.status(200).json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Get single product
// @route   GET /api/v1/products/:id
exports.getProductById = async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: "Produk tidak ditemukan" });
        res.status(200).json({ success: true, data: rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Create new product
// @route   POST /api/v1/products
exports.createProduct = async (req, res) => {
    const { category_id, name, description, price, stock, image_url } = req.body;
    try {
        const [result] = await db.query(
            "INSERT INTO products (category_id, name, description, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)",
            [category_id || null, name, description, price, stock, image_url || 'https://via.placeholder.com/150']
        );
        res.status(201).json({ success: true, id: result.insertId, message: "Produk berhasil dibuat" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Update product
// @route   PUT /api/v1/products/:id
exports.updateProduct = async (req, res) => {
    const { category_id, name, description, price, stock, image_url } = req.body;
    try {
        await db.query(
            "UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, stock = ?, image_url = ? WHERE id = ?",
            [category_id || null, name, description, price, stock, image_url || 'https://via.placeholder.com/150', req.params.id]
        );
        res.status(200).json({ success: true, message: "Produk berhasil diupdate" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Delete product
// @route   DELETE /api/v1/products/:id
exports.deleteProduct = async (req, res) => {
    try {
        await db.query("DELETE FROM products WHERE id = ?", [req.params.id]);
        res.status(200).json({ success: true, message: "Produk berhasil dihapus" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Get all categories
// @route   GET /api/v1/products/categories/list
exports.getCategories = async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM categories");
        res.status(200).json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};
