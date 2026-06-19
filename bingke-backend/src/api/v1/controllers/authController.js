const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../../config/db');

// @desc    Register new user
// @route   POST /api/v1/auth/register
exports.register = async (req, res) => {
    const { name, email, password, phone } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(
            "INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, 'member')",
            [name, email, hashedPassword, phone]
        );

        res.status(201).json({ success: true, message: "Registrasi berhasil" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
exports.login = async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: "User tidak ditemukan" });

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ success: false, message: "Password salah" });

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            success: true,
            message: "Login berhasil",
            token,
            user: { id: user.id, name: user.name, role: user.role }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

// @desc    Login/Register with Google ID Token
// @route   POST /api/v1/auth/google
exports.googleLogin = async (req, res) => {
    const { idToken } = req.body;

    if (!idToken) {
        return res.status(400).json({ success: false, message: 'ID Token diperlukan' });
    }

    try {
        // Verify the Google ID Token using Google's tokeninfo endpoint
        const https = require('https');
        const googleVerifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`;

        const googleUser = await new Promise((resolve, reject) => {
            https.get(googleVerifyUrl, (response) => {
                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        if (parsed.error_description) {
                            reject(new Error(parsed.error_description));
                        } else {
                            resolve(parsed);
                        }
                    } catch (e) {
                        reject(new Error('Gagal memverifikasi token Google'));
                    }
                });
            }).on('error', reject);
        });

        const { email, name, sub: googleId } = googleUser;

        if (!email) {
            return res.status(400).json({ success: false, message: 'Email tidak ditemukan di token Google' });
        }

        // Check if user already exists
        const [existingUsers] = await db.query("SELECT * FROM users WHERE email = ?", [email]);

        let user;
        if (existingUsers.length > 0) {
            // Existing user — just log them in
            user = existingUsers[0];
        } else {
            // New user — auto-register with a random secure password
            const crypto = require('crypto');
            const randomPassword = crypto.randomBytes(32).toString('hex');
            const hashedPassword = await bcrypt.hash(randomPassword, 10);

            const [result] = await db.query(
                "INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, 'member')",
                [name || 'Google User', email, hashedPassword, '']
            );

            user = {
                id: result.insertId,
                name: name || 'Google User',
                email,
                role: 'member'
            };
        }

        // Generate JWT token
        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            success: true,
            message: 'Login Google berhasil',
            token,
            user: { id: user.id, name: user.name, role: user.role }
        });
    } catch (err) {
        console.error('[Google Auth] Error:', err.message);
        res.status(500).json({ success: false, message: err.message || 'Login Google gagal' });
    }
};
