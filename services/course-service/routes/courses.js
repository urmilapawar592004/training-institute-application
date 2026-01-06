const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { pool } = require('../../../config/database');

const router = express.Router();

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

// Get all courses
router.get('/', async (req, res) => {
    try {
        const [courses] = await pool.execute(
            `SELECT id, name, description, duration_weeks, created_at, updated_at, is_active 
             FROM courses 
             WHERE is_active = TRUE 
             ORDER BY name`
        );

        res.json({
            courses: courses.map(course => ({
                id: course.id,
                name: course.name,
                description: course.description,
                durationWeeks: course.duration_weeks,
                createdAt: course.created_at,
                updatedAt: course.updated_at,
                isActive: course.is_active
            }))
        });
    } catch (error) {
        console.error('Get courses error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Assign a trainer to ALL modules of a course (Admin only)
router.post('/:courseId/assign-trainer-to-course', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { courseId } = req.params;
        const { trainerId } = req.body;

        if (!trainerId) {
            return res.status(400).json({ error: 'trainerId is required' });
        }

        // Ensure course exists
        const [courses] = await pool.execute(
            'SELECT id FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );
        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Ensure trainer exists
        const [trainers] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = "trainer" AND is_active = TRUE',
            [trainerId]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ error: 'Trainer not found' });
        }

        // Get all active modules for the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE course_id = ? AND is_active = TRUE',
            [courseId]
        );

        if (modules.length === 0) {
            return res.status(400).json({ error: 'No active modules found for this course' });
        }

        // Assign trainer to each module if not already assigned
        let assignedCount = 0;
        for (const m of modules) {
            const [existing] = await pool.execute(
                'SELECT id FROM module_trainers WHERE module_id = ? AND trainer_id = ?',
                [m.id, trainerId]
            );
            if (existing.length === 0) {
                await pool.execute(
                    'INSERT INTO module_trainers (module_id, trainer_id) VALUES (?, ?)',
                    [m.id, trainerId]
                );
                assignedCount++;
            }
        }

        res.json({
            message: 'Trainer assigned to course modules successfully',
            assignedModules: assignedCount,
            totalModules: modules.length
        });
    } catch (error) {
        console.error('Assign trainer to course error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get courses assigned to a trainer (via module_trainers) - Admin only
router.get('/trainer/:trainerId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const trainerId = req.params.trainerId;

        // Verify trainer exists and is active
        const [trainers] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = "trainer" AND is_active = TRUE',
            [trainerId]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ error: 'Trainer not found' });
        }

        const [rows] = await pool.execute(
            `SELECT DISTINCT c.id, c.name, c.description, c.duration_weeks
             FROM courses c
             JOIN modules m ON m.course_id = c.id AND m.is_active = TRUE
             JOIN module_trainers mt ON mt.module_id = m.id
             WHERE mt.trainer_id = ? AND c.is_active = TRUE
             ORDER BY c.name`,
            [trainerId]
        );

        res.json({
            courses: rows.map(r => ({
                id: r.id,
                name: r.name,
                description: r.description,
                durationWeeks: r.duration_weeks
            }))
        });
    } catch (error) {
        console.error('Get trainer courses error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get course by ID
router.get('/:courseId', async (req, res) => {
    try {
        const courseId = req.params.courseId;

        const [courses] = await pool.execute(
            `SELECT id, name, description, duration_weeks, created_at, updated_at, is_active 
             FROM courses 
             WHERE id = ? AND is_active = TRUE`,
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const course = courses[0];
        res.json({
            course: {
                id: course.id,
                name: course.name,
                description: course.description,
                durationWeeks: course.duration_weeks,
                createdAt: course.created_at,
                updatedAt: course.updated_at,
                isActive: course.is_active
            }
        });
    } catch (error) {
        console.error('Get course error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get modules for a specific course
router.get('/:courseId/modules', async (req, res) => {
    try {
        const courseId = req.params.courseId;

        // First check if course exists
        const [courses] = await pool.execute(
            'SELECT id FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const [modules] = await pool.execute(
            `SELECT id, course_id, name, description, duration_hours, order_index, created_at, updated_at, is_active 
             FROM modules 
             WHERE course_id = ? AND is_active = TRUE 
             ORDER BY order_index, name`,
            [courseId]
        );

        res.json({
            modules: modules.map(module => ({
                id: module.id,
                courseId: module.course_id,
                name: module.name,
                description: module.description,
                durationHours: module.duration_hours,
                orderIndex: module.order_index,
                createdAt: module.created_at,
                updatedAt: module.updated_at,
                isActive: module.is_active
            }))
        });
    } catch (error) {
        console.error('Get modules error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create new course (Admin only)
router.post('/', authenticateToken, requireAdmin, [
    body('name').trim().isLength({ min: 1 }).withMessage('Course name is required'),
    body('description').optional().trim(),
    body('durationWeeks').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { name, description, durationWeeks } = req.body;

        const [result] = await pool.execute(
            'INSERT INTO courses (name, description, duration_weeks) VALUES (?, ?, ?)',
            [name, description || null, durationWeeks || null]
        );

        res.status(201).json({
            message: 'Course created successfully',
            courseId: result.insertId
        });
    } catch (error) {
        console.error('Create course error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Add module to a course (Admin only)
router.post('/:courseId/modules', authenticateToken, requireAdmin, [
    body('name').trim().isLength({ min: 1 }).withMessage('Module name is required'),
    body('description').optional().trim(),
    body('durationHours').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
    body('orderIndex').optional().isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const courseId = req.params.courseId;
        const { name, description, durationHours, orderIndex } = req.body;

        // Check if course exists
        const [courses] = await pool.execute(
            'SELECT id FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // If no order index provided, get the next available index
        let finalOrderIndex = orderIndex;
        if (finalOrderIndex === undefined) {
            const [maxOrder] = await pool.execute(
                'SELECT COALESCE(MAX(order_index), -1) + 1 as next_index FROM modules WHERE course_id = ?',
                [courseId]
            );
            finalOrderIndex = maxOrder[0].next_index;
        }

        const [result] = await pool.execute(
            'INSERT INTO modules (course_id, name, description, duration_hours, order_index) VALUES (?, ?, ?, ?, ?)',
            [courseId, name, description || null, durationHours || null, finalOrderIndex]
        );

        res.status(201).json({
            message: 'Module added successfully',
            moduleId: result.insertId
        });
    } catch (error) {
        console.error('Add module error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update course (Admin only)
router.put('/:courseId', authenticateToken, requireAdmin, [
    body('name').optional().trim().isLength({ min: 1 }).withMessage('Course name cannot be empty'),
    body('description').optional().trim(),
    body('durationWeeks').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const courseId = req.params.courseId;
        const { name, description, durationWeeks } = req.body;

        // Check if course exists
        const [courses] = await pool.execute(
            'SELECT id FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Build update query dynamically
        const updates = [];
        const values = [];

        if (name !== undefined) {
            updates.push('name = ?');
            values.push(name);
        }
        if (description !== undefined) {
            updates.push('description = ?');
            values.push(description);
        }
        if (durationWeeks !== undefined) {
            updates.push('duration_weeks = ?');
            values.push(durationWeeks);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        values.push(courseId);

        await pool.execute(
            `UPDATE courses SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        res.json({ message: 'Course updated successfully' });
    } catch (error) {
        console.error('Update course error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update module (Admin only)
router.put('/:courseId/modules/:moduleId', authenticateToken, requireAdmin, [
    body('name').optional().trim().isLength({ min: 1 }).withMessage('Module name cannot be empty'),
    body('description').optional().trim(),
    body('durationHours').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
    body('orderIndex').optional().isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { courseId, moduleId } = req.params;
        const { name, description, durationHours, orderIndex } = req.body;

        // Check if module exists and belongs to the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND course_id = ? AND is_active = TRUE',
            [moduleId, courseId]
        );

        if (modules.length === 0) {
            return res.status(404).json({ error: 'Module not found' });
        }

        // Build update query dynamically
        const updates = [];
        const values = [];

        if (name !== undefined) {
            updates.push('name = ?');
            values.push(name);
        }
        if (description !== undefined) {
            updates.push('description = ?');
            values.push(description);
        }
        if (durationHours !== undefined) {
            updates.push('duration_hours = ?');
            values.push(durationHours);
        }
        if (orderIndex !== undefined) {
            updates.push('order_index = ?');
            values.push(orderIndex);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        values.push(moduleId);

        await pool.execute(
            `UPDATE modules SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        res.json({ message: 'Module updated successfully' });
    } catch (error) {
        console.error('Update module error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete course (Admin only) - Soft delete
router.delete('/:courseId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const courseId = req.params.courseId;

        // Check if course exists
        const [courses] = await pool.execute(
            'SELECT id FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Soft delete course and its modules
        await pool.execute('UPDATE courses SET is_active = FALSE WHERE id = ?', [courseId]);
        await pool.execute('UPDATE modules SET is_active = FALSE WHERE course_id = ?', [courseId]);

        res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('Delete course error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete module (Admin only) - Soft delete
router.delete('/:courseId/modules/:moduleId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { courseId, moduleId } = req.params;

        // Check if module exists and belongs to the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND course_id = ? AND is_active = TRUE',
            [moduleId, courseId]
        );

        if (modules.length === 0) {
            return res.status(404).json({ error: 'Module not found' });
        }

        await pool.execute('UPDATE modules SET is_active = FALSE WHERE id = ?', [moduleId]);

        res.json({ message: 'Module deleted successfully' });
    } catch (error) {
        console.error('Delete module error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Assign trainer to module (Admin only)
router.post('/:courseId/modules/:moduleId/assign-trainer', authenticateToken, requireAdmin, [
    body('trainerId').isInt({ min: 1 }).withMessage('Valid trainer ID is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { courseId, moduleId } = req.params;
        const { trainerId } = req.body;

        // Check if module exists and belongs to the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND course_id = ? AND is_active = TRUE',
            [moduleId, courseId]
        );

        if (modules.length === 0) {
            return res.status(404).json({ error: 'Module not found' });
        }

        // Check if trainer exists
        const [trainers] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = ? AND is_active = TRUE',
            [trainerId, 'trainer']
        );

        if (trainers.length === 0) {
            return res.status(404).json({ error: 'Trainer not found' });
        }

        // Check if trainer is already assigned to this module
        const [existing] = await pool.execute(
            'SELECT id FROM module_trainers WHERE module_id = ? AND trainer_id = ?',
            [moduleId, trainerId]
        );

        if (existing.length > 0) {
            return res.status(400).json({ error: 'Trainer already assigned to this module' });
        }

        // Assign trainer to module
        await pool.execute(
            'INSERT INTO module_trainers (module_id, trainer_id) VALUES (?, ?)',
            [moduleId, trainerId]
        );

        res.status(201).json({ message: 'Trainer assigned to module successfully' });
    } catch (error) {
        console.error('Assign trainer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get trainers assigned to a module
router.get('/:courseId/modules/:moduleId/trainers', async (req, res) => {
    try {
        const { courseId, moduleId } = req.params;

        // Check if module exists and belongs to the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND course_id = ? AND is_active = TRUE',
            [moduleId, courseId]
        );

        if (modules.length === 0) {
            return res.status(404).json({ error: 'Module not found' });
        }

        // Get trainers assigned to this module
        const [trainers] = await pool.execute(
            `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, mt.id as assignment_id
             FROM module_trainers mt
             JOIN users u ON mt.trainer_id = u.id
             WHERE mt.module_id = ? AND u.is_active = TRUE`,
            [moduleId]
        );

        res.json({
            trainers: trainers.map(trainer => ({
                id: trainer.id,
                firstName: trainer.first_name,
                lastName: trainer.last_name,
                email: trainer.email,
                phone: trainer.phone,
                assignmentId: trainer.assignment_id
            }))
        });
    } catch (error) {
        console.error('Get module trainers error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Remove trainer from module (Admin only)
router.delete('/:courseId/modules/:moduleId/trainers/:trainerId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { courseId, moduleId, trainerId } = req.params;

        // Check if module exists and belongs to the course
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND course_id = ? AND is_active = TRUE',
            [moduleId, courseId]
        );

        if (modules.length === 0) {
            return res.status(404).json({ error: 'Module not found' });
        }

        // Remove trainer from module
        const [result] = await pool.execute(
            'DELETE FROM module_trainers WHERE module_id = ? AND trainer_id = ?',
            [moduleId, trainerId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Trainer not assigned to this module' });
        }

        res.json({ message: 'Trainer removed from module successfully' });
    } catch (error) {
        console.error('Remove trainer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get courses assigned to a trainer (via module_trainers) - Admin only

module.exports = router;
