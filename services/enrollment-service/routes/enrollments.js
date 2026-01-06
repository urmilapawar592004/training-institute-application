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

// Enroll a single student in a course (Admin only)
router.post('/', authenticateToken, requireAdmin, [
    body('studentId').isInt({ min: 1 }).withMessage('Valid student ID is required'),
    body('courseId').isInt({ min: 1 }).withMessage('Valid course ID is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { studentId, courseId } = req.body;

        // Verify student exists and is active
        const [students] = await pool.execute(
            'SELECT id, first_name, last_name FROM users WHERE id = ? AND role = "student" AND is_active = TRUE',
            [studentId]
        );

        if (students.length === 0) {
            return res.status(400).json({ error: 'Invalid student' });
        }

        // Verify course exists and is active
        const [courses] = await pool.execute(
            'SELECT id, name FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(400).json({ error: 'Invalid course' });
        }

        // Check if student is already enrolled in this course
        const [existingEnrollments] = await pool.execute(
            'SELECT id FROM enrollments WHERE student_id = ? AND course_id = ?',
            [studentId, courseId]
        );

        if (existingEnrollments.length > 0) {
            return res.status(400).json({ error: 'Student is already enrolled in this course' });
        }

        // Create enrollment
        await pool.execute(
            'INSERT INTO enrollments (student_id, course_id, status) VALUES (?, ?, "active")',
            [studentId, courseId]
        );

        res.status(201).json({
            message: 'Student enrolled successfully',
            enrollment: {
                studentId: studentId,
                studentName: `${students[0].first_name} ${students[0].last_name}`,
                courseId: courseId,
                courseName: courses[0].name,
                status: 'active'
            }
        });
    } catch (error) {
        console.error('Enroll student error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Bulk enroll students in a course (Admin only)
router.post('/bulk', authenticateToken, requireAdmin, [
    body('studentIds').isArray({ min: 1 }).withMessage('At least one student ID is required'),
    body('courseId').isInt({ min: 1 }).withMessage('Valid course ID is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { studentIds, courseId } = req.body;

        // Verify course exists and is active
        const [courses] = await pool.execute(
            'SELECT id, name FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(400).json({ error: 'Invalid course' });
        }

        // Verify all students exist and are active
        const placeholders = studentIds.map(() => '?').join(',');
        const [students] = await pool.execute(
            `SELECT id, first_name, last_name FROM users WHERE id IN (${placeholders}) AND role = "student" AND is_active = TRUE`,
            studentIds
        );

        if (students.length !== studentIds.length) {
            return res.status(400).json({ error: 'One or more students are invalid' });
        }

        // Check for existing enrollments
        const [existingEnrollments] = await pool.execute(
            `SELECT student_id FROM enrollments WHERE student_id IN (${placeholders}) AND course_id = ?`,
            [...studentIds, courseId]
        );

        const existingStudentIds = existingEnrollments.map(enrollment => enrollment.student_id);
        const newStudentIds = studentIds.filter(id => !existingStudentIds.includes(id));

        if (newStudentIds.length === 0) {
            return res.status(400).json({ error: 'All students are already enrolled in this course' });
        }

        // Create bulk enrollments
        const enrollmentInserts = newStudentIds.map(studentId => [studentId, courseId, 'active']);
        
        for (const enrollment of enrollmentInserts) {
            await pool.execute(
                'INSERT INTO enrollments (student_id, course_id, status) VALUES (?, ?, ?)',
                enrollment
            );
        }

        const enrolledStudents = students.filter(student => newStudentIds.includes(student.id));

        res.status(201).json({
            message: `Successfully enrolled ${newStudentIds.length} students`,
            enrolled: enrolledStudents.map(student => ({
                studentId: student.id,
                studentName: `${student.first_name} ${student.last_name}`
            })),
            alreadyEnrolled: existingStudentIds.length,
            courseId: courseId,
            courseName: courses[0].name
        });
    } catch (error) {
        console.error('Bulk enroll students error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all courses a student is enrolled in
router.get('/student/:studentId/courses', authenticateToken, async (req, res) => {
    try {
        const studentId = req.params.studentId;

        // Check if user is requesting their own data or is admin
        if (req.user.role !== 'admin' && req.user.id != studentId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Verify student exists
        const [students] = await pool.execute(
            'SELECT id, first_name, last_name FROM users WHERE id = ? AND role = "student" AND is_active = TRUE',
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        // Get student's enrollments with course details
        const [enrollments] = await pool.execute(
            `SELECT 
                e.id,
                e.enrolled_at,
                e.status,
                c.id as course_id,
                c.name as course_name,
                c.description as course_description,
                c.duration_weeks,
                COUNT(m.id) as module_count
             FROM enrollments e
             JOIN courses c ON e.course_id = c.id
             LEFT JOIN modules m ON c.id = m.course_id AND m.is_active = TRUE
             WHERE e.student_id = ? AND c.is_active = TRUE
             GROUP BY e.id, c.id
             ORDER BY e.enrolled_at DESC`,
            [studentId]
        );

        res.json({
            student: {
                id: students[0].id,
                name: `${students[0].first_name} ${students[0].last_name}`
            },
            enrollments: enrollments.map(enrollment => ({
                id: enrollment.id,
                enrolledAt: enrollment.enrolled_at,
                status: enrollment.status,
                course: {
                    id: enrollment.course_id,
                    name: enrollment.course_name,
                    description: enrollment.course_description,
                    durationWeeks: enrollment.duration_weeks,
                    moduleCount: enrollment.module_count
                }
            }))
        });
    } catch (error) {
        console.error('Get student enrollments error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all students enrolled in a specific course (Admin only)
router.get('/course/:courseId/students', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const courseId = req.params.courseId;

        // Verify course exists
        const [courses] = await pool.execute(
            'SELECT id, name FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );

        if (courses.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Get all students enrolled in this course
        const [enrollments] = await pool.execute(
            `SELECT 
                e.id,
                e.enrolled_at,
                e.status,
                u.id as student_id,
                u.first_name,
                u.last_name,
                u.email,
                u.phone
             FROM enrollments e
             JOIN users u ON e.student_id = u.id
             WHERE e.course_id = ? AND u.is_active = TRUE
             ORDER BY e.enrolled_at DESC`,
            [courseId]
        );

        res.json({
            course: {
                id: courses[0].id,
                name: courses[0].name
            },
            enrollments: enrollments.map(enrollment => ({
                id: enrollment.id,
                enrolledAt: enrollment.enrolled_at,
                status: enrollment.status,
                student: {
                    id: enrollment.student_id,
                    firstName: enrollment.first_name,
                    lastName: enrollment.last_name,
                    email: enrollment.email,
                    phone: enrollment.phone
                }
            }))
        });
    } catch (error) {
        console.error('Get course enrollments error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update enrollment status (Admin only)
router.put('/:enrollmentId/status', authenticateToken, requireAdmin, [
    body('status').isIn(['active', 'completed', 'dropped']).withMessage('Valid status is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const enrollmentId = req.params.enrollmentId;
        const { status } = req.body;

        // Check if enrollment exists
        const [enrollments] = await pool.execute(
            'SELECT id FROM enrollments WHERE id = ?',
            [enrollmentId]
        );

        if (enrollments.length === 0) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        // Update enrollment status
        await pool.execute(
            'UPDATE enrollments SET status = ? WHERE id = ?',
            [status, enrollmentId]
        );

        res.json({ message: 'Enrollment status updated successfully' });
    } catch (error) {
        console.error('Update enrollment status error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Remove student from course (Admin only)
router.delete('/:enrollmentId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const enrollmentId = req.params.enrollmentId;

        // Check if enrollment exists
        const [enrollments] = await pool.execute(
            'SELECT id FROM enrollments WHERE id = ?',
            [enrollmentId]
        );

        if (enrollments.length === 0) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        // Delete enrollment
        await pool.execute(
            'DELETE FROM enrollments WHERE id = ?',
            [enrollmentId]
        );

        res.json({ message: 'Student removed from course successfully' });
    } catch (error) {
        console.error('Remove enrollment error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get enrollment statistics (Admin only)
router.get('/statistics', authenticateToken, requireAdmin, async (req, res) => {
    try {
        // Get total enrollments by status
        const [statusStats] = await pool.execute(
            `SELECT 
                status,
                COUNT(*) as count
             FROM enrollments 
             GROUP BY status`
        );

        // Get enrollments by course
        const [courseStats] = await pool.execute(
            `SELECT 
                c.id,
                c.name,
                COUNT(e.id) as enrollment_count
             FROM courses c
             LEFT JOIN enrollments e ON c.id = e.course_id
             WHERE c.is_active = TRUE
             GROUP BY c.id, c.name
             ORDER BY enrollment_count DESC`
        );

        // Get recent enrollments (last 30 days)
        const [recentEnrollments] = await pool.execute(
            `SELECT 
                COUNT(*) as count
             FROM enrollments 
             WHERE enrolled_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
        );

        res.json({
            statusStatistics: statusStats.map(stat => ({
                status: stat.status,
                count: stat.count
            })),
            courseStatistics: courseStats.map(stat => ({
                courseId: stat.id,
                courseName: stat.name,
                enrollmentCount: stat.enrollment_count
            })),
            recentEnrollments: recentEnrollments[0].count
        });
    } catch (error) {
        console.error('Get enrollment statistics error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get students for a trainer's assigned courses (trainer or admin)
router.get('/trainer/:trainerId/students', authenticateToken, async (req, res) => {
    try {
        const trainerId = req.params.trainerId;

        // Trainers can access their own data; admins can access any
        if (req.user.role !== 'admin' && req.user.id != trainerId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Verify trainer exists
        const [trainers] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = "trainer" AND is_active = TRUE',
            [trainerId]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ error: 'Trainer not found' });
        }

        // Fetch students enrolled in courses that this trainer teaches
        // We consider a course taught by trainer if the trainer is assigned to ANY module of that course (via module_trainers)
        const [rows] = await pool.execute(
            `SELECT 
                c.id AS course_id,
                c.name AS course_name,
                u.id AS student_id,
                u.first_name,
                u.last_name,
                u.email,
                u.phone,
                e.status AS enrollment_status,
                e.enrolled_at
             FROM enrollments e
             JOIN users u ON e.student_id = u.id AND u.is_active = TRUE
             JOIN courses c ON e.course_id = c.id AND c.is_active = TRUE
             WHERE EXISTS (
                 SELECT 1
                 FROM modules m
                 JOIN module_trainers mt ON mt.module_id = m.id
                 WHERE m.course_id = c.id AND mt.trainer_id = ?
             )
             ORDER BY c.name, u.first_name, u.last_name`,
            [trainerId]
        );

        // Group by course
        const courses = new Map();
        for (const r of rows) {
            if (!courses.has(r.course_id)) {
                courses.set(r.course_id, {
                    courseId: r.course_id,
                    courseName: r.course_name,
                    students: []
                });
            }
            courses.get(r.course_id).students.push({
                id: r.student_id,
                firstName: r.first_name,
                lastName: r.last_name,
                email: r.email,
                phone: r.phone,
                status: r.enrollment_status,
                enrolledAt: r.enrolled_at
            });
        }

        res.json({
            trainerId: Number(trainerId),
            courses: Array.from(courses.values())
        });
    } catch (error) {
        console.error('Get trainer students error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
