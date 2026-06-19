const db = require('../../../config/db');

// @desc    Update user role (Superadmin only)
// @route   PUT /api/v1/admin/update-role/:id
exports.updateUserRole = async (req, res) => {
    const { role } = req.body;
    const userId = req.params.id;

    try {
        await db.query("UPDATE users SET role = ? WHERE id = ?", [role, userId]);
        res.status(200).json({ success: true, message: "Role user berhasil diperbarui" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Get all users (Admin only)
// @route   GET /api/v1/admin/users
exports.getUsers = async (req, res) => {
    try {
        const [rows] = await db.query("SELECT id, name, email, phone, role, created_at FROM users");
        res.status(200).json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};
