const express = require('express');
const jwt = require('jsonwebtoken');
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

// Get student's weekly timetable
router.get('/student/:studentId', authenticateToken, async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const weekId = req.query.weekId; // Optional week ID, defaults to current week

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

        let targetWeekId = weekId;

        // If no week ID provided, get the most recent active week
        if (!targetWeekId) {
            const [recentWeek] = await pool.execute(
                `SELECT id FROM weekly_schedules 
                 WHERE week_start_date <= CURDATE() 
                 ORDER BY week_start_date DESC 
                 LIMIT 1`
            );

            if (recentWeek.length === 0) {
                return res.json({
                    student: {
                        id: students[0].id,
                        name: `${students[0].first_name} ${students[0].last_name}`
                    },
                    timetable: {
                        weekInfo: null,
                        classes: []
                    },
                    message: 'No active schedule found'
                });
            }

            targetWeekId = recentWeek[0].id;
        }

        // Get week information
        const [weekInfo] = await pool.execute(
            'SELECT id, week_start_date, week_end_date FROM weekly_schedules WHERE id = ?',
            [targetWeekId]
        );

        if (weekInfo.length === 0) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        // Get student's enrolled courses
        const [enrolledCourses] = await pool.execute(
            `SELECT DISTINCT c.id as course_id, c.name as course_name
             FROM enrollments e
             JOIN courses c ON e.course_id = c.id
             WHERE e.student_id = ? AND e.status = 'active' AND c.is_active = TRUE`,
            [studentId]
        );

        if (enrolledCourses.length === 0) {
            return res.json({
                student: {
                    id: students[0].id,
                    name: `${students[0].first_name} ${students[0].last_name}`
                },
                timetable: {
                    weekInfo: {
                        id: weekInfo[0].id,
                        weekStartDate: weekInfo[0].week_start_date,
                        weekEndDate: weekInfo[0].week_end_date
                    },
                    classes: []
                },
                message: 'No active course enrollments found'
            });
        }

        const courseIds = enrolledCourses.map(course => course.course_id);
        const placeholders = courseIds.map(() => '?').join(',');

        // Get student's classes for the week
        const [classes] = await pool.execute(
            `SELECT 
                ts.id as slot_id,
                ts.day_of_week,
                ts.time_slot,
                ts.start_time,
                ts.end_time,
                u.id as trainer_id,
                u.first_name as trainer_first_name,
                u.last_name as trainer_last_name,
                m.id as module_id,
                m.name as module_name,
                c.id as course_id,
                c.name as course_name
             FROM time_slots ts
             JOIN modules m ON ts.module_id = m.id
             JOIN courses c ON m.course_id = c.id
             JOIN users u ON ts.trainer_id = u.id
             WHERE ts.schedule_id = ? 
               AND ts.is_allocated = TRUE 
               AND c.id IN (${placeholders})
             ORDER BY 
                 CASE ts.day_of_week
                     WHEN 'monday' THEN 1
                     WHEN 'tuesday' THEN 2
                     WHEN 'wednesday' THEN 3
                     WHEN 'thursday' THEN 4
                     WHEN 'friday' THEN 5
                     WHEN 'saturday' THEN 6
                     WHEN 'sunday' THEN 7
                 END,
                 CASE ts.time_slot
                     WHEN 'morning' THEN 1
                     WHEN 'late_morning' THEN 2
                     WHEN 'afternoon' THEN 3
                     WHEN 'evening' THEN 4
                 END`,
            [targetWeekId, ...courseIds]
        );

        // Organize classes by day
        const organizedClasses = {
            monday: [],
            tuesday: [],
            wednesday: [],
            thursday: [],
            friday: [],
            saturday: [],
            sunday: []
        };

        classes.forEach(classItem => {
            organizedClasses[classItem.day_of_week].push({
                slotId: classItem.slot_id,
                timeSlot: classItem.time_slot,
                startTime: classItem.start_time,
                endTime: classItem.end_time,
                trainer: {
                    id: classItem.trainer_id,
                    firstName: classItem.trainer_first_name,
                    lastName: classItem.trainer_last_name
                },
                module: {
                    id: classItem.module_id,
                    name: classItem.module_name
                },
                course: {
                    id: classItem.course_id,
                    name: classItem.course_name
                }
            });
        });

        // Calculate total classes per week
        const totalClasses = classes.length;

        // Get summary statistics
        const courseSummary = enrolledCourses.map(course => {
            const courseClasses = classes.filter(classItem => classItem.course_id === course.course_id);
            return {
                courseId: course.course_id,
                courseName: course.course_name,
                totalClasses: courseClasses.length
            };
        });

        res.json({
            student: {
                id: students[0].id,
                name: `${students[0].first_name} ${students[0].last_name}`
            },
            timetable: {
                weekInfo: {
                    id: weekInfo[0].id,
                    weekStartDate: weekInfo[0].week_start_date,
                    weekEndDate: weekInfo[0].week_end_date
                },
                classes: organizedClasses,
                summary: {
                    totalClasses: totalClasses,
                    courseSummary: courseSummary
                }
            }
        });
    } catch (error) {
        console.error('Get student timetable error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get available weeks for a student
router.get('/student/:studentId/weeks', authenticateToken, async (req, res) => {
    try {
        const studentId = req.params.studentId;

        // Check if user is requesting their own data or is admin
        if (req.user.role !== 'admin' && req.user.id != studentId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Verify student exists
        const [students] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = "student" AND is_active = TRUE',
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        // Get all available weeks (with schedules)
        const [weeks] = await pool.execute(
            `SELECT DISTINCT 
                ws.id,
                ws.week_start_date,
                ws.week_end_date,
                COUNT(ts.id) as total_slots,
                SUM(CASE WHEN ts.is_allocated = TRUE THEN 1 ELSE 0 END) as allocated_slots
             FROM weekly_schedules ws
             LEFT JOIN time_slots ts ON ws.id = ts.schedule_id
             GROUP BY ws.id, ws.week_start_date, ws.week_end_date
             ORDER BY ws.week_start_date DESC`
        );

        res.json({
            weeks: weeks.map(week => ({
                id: week.id,
                weekStartDate: week.week_start_date,
                weekEndDate: week.week_end_date,
                totalSlots: week.total_slots,
                allocatedSlots: week.allocated_slots,
                utilizationPercentage: week.total_slots > 0 ? 
                    Math.round((week.allocated_slots / week.total_slots) * 100) : 0
            }))
        });
    } catch (error) {
        console.error('Get available weeks error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get available weeks for a trainer
router.get('/trainer/:trainerId/weeks', authenticateToken, async (req, res) => {
    try {
        const trainerId = req.params.trainerId;

        // Check if user is requesting their own data or is admin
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

        // Get all available weeks (with schedules)
        const [weeks] = await pool.execute(
            `SELECT DISTINCT 
                ws.id,
                ws.week_start_date,
                ws.week_end_date,
                COUNT(ts.id) as total_slots,
                SUM(CASE WHEN ts.is_allocated = TRUE THEN 1 ELSE 0 END) as allocated_slots
             FROM weekly_schedules ws
             LEFT JOIN time_slots ts ON ws.id = ts.schedule_id
             GROUP BY ws.id, ws.week_start_date, ws.week_end_date
             ORDER BY ws.week_start_date DESC`
        );

        res.json({
            weeks: weeks.map(week => ({
                id: week.id,
                weekStartDate: week.week_start_date,
                weekEndDate: week.week_end_date,
                totalSlots: week.total_slots,
                allocatedSlots: week.allocated_slots,
                utilizationPercentage: week.total_slots > 0 ? 
                    Math.round((week.allocated_slots / week.total_slots) * 100) : 0
            }))
        });
    } catch (error) {
        console.error('Get trainer available weeks error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get trainer's weekly schedule (for trainers and admins)
router.get('/trainer/:trainerId', authenticateToken, async (req, res) => {
    try {
        const trainerId = req.params.trainerId;
        const weekId = req.query.weekId;

        // Check if user is requesting their own data, is admin, or is the trainer
        if (req.user.role !== 'admin' && req.user.id != trainerId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Verify trainer exists
        const [trainers] = await pool.execute(
            'SELECT id, first_name, last_name FROM users WHERE id = ? AND role = "trainer" AND is_active = TRUE',
            [trainerId]
        );

        if (trainers.length === 0) {
            return res.status(404).json({ error: 'Trainer not found' });
        }

        let targetWeekId = weekId;

        // If no week ID provided, get the most recent active week
        if (!targetWeekId) {
            const [recentWeek] = await pool.execute(
                `SELECT id FROM weekly_schedules 
                 WHERE week_start_date <= CURDATE() 
                 ORDER BY week_start_date DESC 
                 LIMIT 1`
            );

            if (recentWeek.length === 0) {
                return res.json({
                    trainer: {
                        id: trainers[0].id,
                        name: `${trainers[0].first_name} ${trainers[0].last_name}`
                    },
                    schedule: {
                        weekInfo: null,
                        classes: []
                    },
                    message: 'No active schedule found'
                });
            }

            targetWeekId = recentWeek[0].id;
        }

        // Get week information
        const [weekInfo] = await pool.execute(
            'SELECT id, week_start_date, week_end_date FROM weekly_schedules WHERE id = ?',
            [targetWeekId]
        );

        if (weekInfo.length === 0) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        // Get trainer's classes for the week
        const [classes] = await pool.execute(
            `SELECT 
                ts.id as slot_id,
                ts.day_of_week,
                ts.time_slot,
                ts.start_time,
                ts.end_time,
                m.id as module_id,
                m.name as module_name,
                c.id as course_id,
                c.name as course_name,
                COUNT(e.id) as student_count
             FROM time_slots ts
             JOIN modules m ON ts.module_id = m.id
             JOIN courses c ON m.course_id = c.id
             LEFT JOIN enrollments e ON c.id = e.course_id AND e.status = 'active'
             WHERE ts.schedule_id = ? 
               AND ts.trainer_id = ? 
               AND ts.is_allocated = TRUE
             GROUP BY ts.id, m.id, c.id
             ORDER BY 
                 CASE ts.day_of_week
                     WHEN 'monday' THEN 1
                     WHEN 'tuesday' THEN 2
                     WHEN 'wednesday' THEN 3
                     WHEN 'thursday' THEN 4
                     WHEN 'friday' THEN 5
                     WHEN 'saturday' THEN 6
                     WHEN 'sunday' THEN 7
                 END,
                 CASE ts.time_slot
                     WHEN 'morning' THEN 1
                     WHEN 'late_morning' THEN 2
                     WHEN 'afternoon' THEN 3
                     WHEN 'evening' THEN 4
                 END`,
            [targetWeekId, trainerId]
        );

        // Organize classes by day
        const organizedClasses = {
            monday: [],
            tuesday: [],
            wednesday: [],
            thursday: [],
            friday: [],
            saturday: [],
            sunday: []
        };

        classes.forEach(classItem => {
            organizedClasses[classItem.day_of_week].push({
                slotId: classItem.slot_id,
                timeSlot: classItem.time_slot,
                startTime: classItem.start_time,
                endTime: classItem.end_time,
                module: {
                    id: classItem.module_id,
                    name: classItem.module_name
                },
                course: {
                    id: classItem.course_id,
                    name: classItem.course_name
                },
                studentCount: classItem.student_count
            });
        });

        res.json({
            trainer: {
                id: trainers[0].id,
                name: `${trainers[0].first_name} ${trainers[0].last_name}`
            },
            schedule: {
                weekInfo: {
                    id: weekInfo[0].id,
                    weekStartDate: weekInfo[0].week_start_date,
                    weekEndDate: weekInfo[0].week_end_date
                },
                classes: organizedClasses,
                summary: {
                    totalClasses: classes.length
                }
            }
        });
    } catch (error) {
        console.error('Get trainer schedule error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
