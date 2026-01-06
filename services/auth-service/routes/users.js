const express = require('express');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const xlsx = require('xlsx');
const csv = require('csv-parser');
const fs = require('fs');
const { pool } = require('../../../config/database');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = '../../uploads';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'text/csv' || 
            file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
            file.mimetype === 'application/vnd.ms-excel') {
            cb(null, true);
        } else {
            cb(new Error('Only CSV and Excel files are allowed'), false);
        }
    },
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 // 10MB default
    }
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// Middleware to check if user is admin
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
};

// Get all trainers (Admin only)
router.get('/trainers', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [trainers] = await pool.execute(
            `SELECT id, email, first_name, last_name, phone, address, created_at 
             FROM users 
             WHERE role = 'trainer' AND is_active = TRUE 
             ORDER BY first_name, last_name`
        );

        res.json({
            trainers: trainers.map(trainer => ({
                id: trainer.id,
                email: trainer.email,
                firstName: trainer.first_name,
                lastName: trainer.last_name,
                phone: trainer.phone,
                address: trainer.address,
                createdAt: trainer.created_at
            }))
        });
    } catch (error) {
        console.error('Get trainers error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all students (Admin only)
router.get('/students', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [students] = await pool.execute(
            `SELECT id, email, first_name, last_name, phone, address, created_at 
             FROM users 
             WHERE role = 'student' AND is_active = TRUE 
             ORDER BY first_name, last_name`
        );

        res.json({
            students: students.map(student => ({
                id: student.id,
                email: student.email,
                firstName: student.first_name,
                lastName: student.last_name,
                phone: student.phone,
                address: student.address,
                createdAt: student.created_at
            }))
        });
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Bulk upload students from CSV/Excel file
router.post('/bulk-upload', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const filePath = req.file.path;
        const fileExtension = req.file.originalname.split('.').pop().toLowerCase();
        
        let students = [];
        
        if (fileExtension === 'csv') {
            // Parse CSV file
            students = await new Promise((resolve, reject) => {
                const results = [];
                fs.createReadStream(filePath)
                    .pipe(csv())
                    .on('data', (data) => results.push(data))
                    .on('end', () => resolve(results))
                    .on('error', reject);
            });
        } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
            // Parse Excel file
            const workbook = xlsx.readFile(filePath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            students = xlsx.utils.sheet_to_json(worksheet);
        }

        if (students.length === 0) {
            return res.status(400).json({ error: 'No data found in file' });
        }

        // Validate required fields
        const requiredFields = ['email', 'firstName', 'lastName'];
        
        // Check if file has any data
        if (!students || students.length === 0) {
            return res.status(400).json({ error: 'No data found in file' });
        }
        
        // Check first row for required fields (case-insensitive)
        const firstRow = students[0];
        const availableFields = Object.keys(firstRow);
        const missingFields = requiredFields.filter(field => {
            const matchingField = availableFields.find(availableField => 
                availableField.toLowerCase() === field.toLowerCase()
            );
            return !matchingField;
        });
        
        if (missingFields.length > 0) {
            return res.status(400).json({ 
                error: `Missing required columns: ${missingFields.join(', ')}. Found columns: ${availableFields.join(', ')}` 
            });
        }

        // Process students data
        const processedStudents = [];
        const errors = [];

        for (let i = 0; i < students.length; i++) {
            const student = students[i];
            const rowNumber = i + 2; // +2 because of header row and 0-based index

            try {
                // Helper function to get field value case-insensitively
                const getFieldValue = (fieldName) => {
                    const key = Object.keys(student).find(k => k.toLowerCase() === fieldName.toLowerCase());
                    return key ? student[key] : undefined;
                };

                const email = getFieldValue('email');
                const firstName = getFieldValue('firstName');
                const lastName = getFieldValue('lastName');
                const phone = getFieldValue('phone');
                const address = getFieldValue('address');

                // Validate required fields
                if (!email || !firstName || !lastName) {
                    errors.push(`Row ${rowNumber}: Missing required fields (email, firstName, lastName)`);
                    continue;
                }

                // Validate email format
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    errors.push(`Row ${rowNumber}: Invalid email format: ${email}`);
                    continue;
                }

                // Check if user already exists
                const [existingUsers] = await pool.execute(
                    'SELECT id FROM users WHERE email = ?',
                    [email]
                );

                if (existingUsers.length > 0) {
                    errors.push(`Row ${rowNumber}: User with email ${email} already exists`);
                    continue;
                }

                // Hash password (default password: student123)
                const bcrypt = require('bcryptjs');
                const hashedPassword = await bcrypt.hash('student123', 10);

                processedStudents.push({
                    email: email,
                    password: hashedPassword,
                    first_name: firstName,
                    last_name: lastName,
                    role: 'student',
                    phone: phone || null,
                    address: address || null
                });
            } catch (error) {
                errors.push(`Row ${rowNumber}: ${error.message}`);
            }
        }

        if (processedStudents.length === 0) {
            return res.status(400).json({ 
                error: 'No valid students to process',
                errors: errors
            });
        }

        // Insert students into database
        const insertPromises = processedStudents.map(student => 
            pool.execute(
                'INSERT INTO users (email, password, first_name, last_name, role, phone, address) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [student.email, student.password, student.first_name, student.last_name, student.role, student.phone, student.address]
            )
        );

        await Promise.all(insertPromises);

        // Clean up uploaded file
        fs.unlinkSync(filePath);

        res.json({
            message: `Successfully processed ${processedStudents.length} students`,
            processed: processedStudents.length,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (error) {
        console.error('Bulk upload error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
    try {
        const [users] = await pool.execute(
            'SELECT id, email, first_name, last_name, role, phone, address, created_at FROM users WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = users[0];
        res.json({
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                role: user.role,
                phone: user.phone,
                address: user.address,
                createdAt: user.created_at
            }
        });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
    try {
        const { firstName, lastName, phone, address } = req.body;

        await pool.execute(
            'UPDATE users SET first_name = ?, last_name = ?, phone = ?, address = ? WHERE id = ?',
            [firstName, lastName, phone, address, req.user.id]
        );

        res.json({ message: 'Profile updated successfully' });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
