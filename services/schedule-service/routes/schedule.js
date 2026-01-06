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

// Create a blank schedule for a new week (Admin only)
router.post('/', authenticateToken, requireAdmin, [
    body('weekStartDate').isISO8601().withMessage('Valid week start date is required'),
    body('weekEndDate').isISO8601().withMessage('Valid week end date is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { weekStartDate, weekEndDate } = req.body;

        // Validate that start date is before end date
        const startDate = new Date(weekStartDate);
        const endDate = new Date(weekEndDate);
        
        if (startDate >= endDate) {
            return res.status(400).json({ error: 'Week start date must be before end date' });
        }

        // Check if schedule for this week already exists
        const [existingSchedules] = await pool.execute(
            'SELECT id FROM weekly_schedules WHERE week_start_date = ? AND week_end_date = ?',
            [weekStartDate, weekEndDate]
        );

        if (existingSchedules.length > 0) {
            return res.status(400).json({ error: 'Schedule for this week already exists' });
        }

        // Create new weekly schedule
        const [scheduleResult] = await pool.execute(
            'INSERT INTO weekly_schedules (week_start_date, week_end_date, created_by) VALUES (?, ?, ?)',
            [weekStartDate, weekEndDate, req.user.id]
        );

        const scheduleId = scheduleResult.insertId;

        // Create time slots for each day (Monday to Friday) with 4 slots per day
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
        const timeSlots = [
            { slot: 'morning', start: '08:00:00', end: '11:00:00' },
            { slot: 'late_morning', start: '11:00:00', end: '14:00:00' },
            { slot: 'afternoon', start: '14:00:00', end: '17:00:00' },
            { slot: 'evening', start: '17:00:00', end: '20:00:00' }
        ];

        const slotInserts = [];
        for (const day of days) {
            for (const timeSlot of timeSlots) {
                slotInserts.push([
                    scheduleId,
                    day,
                    timeSlot.slot,
                    timeSlot.start,
                    timeSlot.end
                ]);
            }
        }

        // Insert all time slots
        for (const slotData of slotInserts) {
            await pool.execute(
                'INSERT INTO time_slots (schedule_id, day_of_week, time_slot, start_time, end_time) VALUES (?, ?, ?, ?, ?)',
                slotData
            );
        }

        res.status(201).json({
            message: 'Weekly schedule created successfully',
            scheduleId: scheduleId,
            totalSlots: slotInserts.length
        });
    } catch (error) {
        console.error('Create schedule error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get schedule for a specific week
router.get('/:weekId', async (req, res) => {
    try {
        const weekId = req.params.weekId;

        // Get schedule details
        const [schedules] = await pool.execute(
            `SELECT id, week_start_date, week_end_date, created_by, created_at, updated_at
             FROM weekly_schedules 
             WHERE id = ?`,
            [weekId]
        );

        if (schedules.length === 0) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        const schedule = schedules[0];

        // Get time slots with trainer and module information
        const [timeSlots] = await pool.execute(
            `SELECT 
                ts.id,
                ts.day_of_week,
                ts.time_slot,
                ts.start_time,
                ts.end_time,
                ts.is_allocated,
                u.id as trainer_id,
                u.first_name as trainer_first_name,
                u.last_name as trainer_last_name,
                m.id as module_id,
                m.name as module_name,
                c.name as course_name
             FROM time_slots ts
             LEFT JOIN users u ON ts.trainer_id = u.id
             LEFT JOIN modules m ON ts.module_id = m.id
             LEFT JOIN courses c ON m.course_id = c.id
             WHERE ts.schedule_id = ?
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
            [weekId]
        );

        // Organize time slots by day
        const organizedSlots = {
            monday: [],
            tuesday: [],
            wednesday: [],
            thursday: [],
            friday: [],
            saturday: [],
            sunday: []
        };

        timeSlots.forEach(slot => {
            organizedSlots[slot.day_of_week].push({
                id: slot.id,
                timeSlot: slot.time_slot,
                startTime: slot.start_time,
                endTime: slot.end_time,
                isAllocated: slot.is_allocated,
                trainer: slot.trainer_id ? {
                    id: slot.trainer_id,
                    firstName: slot.trainer_first_name,
                    lastName: slot.trainer_last_name
                } : null,
                module: slot.module_id ? {
                    id: slot.module_id,
                    name: slot.module_name,
                    courseName: slot.course_name
                } : null
            });
        });

        res.json({
            schedule: {
                id: schedule.id,
                weekStartDate: schedule.week_start_date,
                weekEndDate: schedule.week_end_date,
                createdBy: schedule.created_by,
                createdAt: schedule.created_at,
                updatedAt: schedule.updated_at,
                timeSlots: organizedSlots
            }
        });
    } catch (error) {
        console.error('Get schedule error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Allocate a time slot (Admin only)
router.put('/slot/:slotId', authenticateToken, requireAdmin, [
    body('trainerId').isInt({ min: 1 }).withMessage('Valid trainer ID is required'),
    body('moduleId').isInt({ min: 1 }).withMessage('Valid module ID is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const slotId = req.params.slotId;
        const { trainerId, moduleId } = req.body;

        // Check if slot exists and is not already allocated
        const [slots] = await pool.execute(
            'SELECT id, is_allocated FROM time_slots WHERE id = ?',
            [slotId]
        );

        if (slots.length === 0) {
            return res.status(404).json({ error: 'Time slot not found' });
        }

        if (slots[0].is_allocated) {
            return res.status(400).json({ error: 'Time slot is already allocated' });
        }

        // Verify trainer exists and is active
        const [trainers] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role = "trainer" AND is_active = TRUE',
            [trainerId]
        );

        if (trainers.length === 0) {
            return res.status(400).json({ error: 'Invalid trainer' });
        }

        // Verify module exists and is active
        const [modules] = await pool.execute(
            'SELECT id FROM modules WHERE id = ? AND is_active = TRUE',
            [moduleId]
        );

        if (modules.length === 0) {
            return res.status(400).json({ error: 'Invalid module' });
        }

        // Check if trainer has conflicting time slots
        const [conflictingSlots] = await pool.execute(
            `SELECT ts.id, ws.week_start_date, ws.week_end_date, ts.day_of_week, ts.time_slot
             FROM time_slots ts
             JOIN weekly_schedules ws ON ts.schedule_id = ws.id
             WHERE ts.trainer_id = ? AND ts.is_allocated = TRUE AND ts.id != ?`,
            [trainerId, slotId]
        );

        // Get the current slot details to check for conflicts
        const [currentSlot] = await pool.execute(
            `SELECT ts.day_of_week, ts.time_slot, ws.week_start_date, ws.week_end_date
             FROM time_slots ts
             JOIN weekly_schedules ws ON ts.schedule_id = ws.id
             WHERE ts.id = ?`,
            [slotId]
        );

        // Check for same day and time slot conflicts
        const hasConflict = conflictingSlots.some(slot => 
            slot.day_of_week === currentSlot[0].day_of_week && 
            slot.time_slot === currentSlot[0].time_slot
        );

        if (hasConflict) {
            return res.status(400).json({ error: 'Trainer already has a class at this time' });
        }

        // Allocate the slot
        await pool.execute(
            'UPDATE time_slots SET trainer_id = ?, module_id = ?, is_allocated = TRUE WHERE id = ?',
            [trainerId, moduleId, slotId]
        );

        res.json({ message: 'Time slot allocated successfully' });
    } catch (error) {
        console.error('Allocate slot error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Deallocate a time slot (Admin only)
router.put('/slot/:slotId/deallocate', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const slotId = req.params.slotId;

        // Check if slot exists
        const [slots] = await pool.execute(
            'SELECT id, is_allocated FROM time_slots WHERE id = ?',
            [slotId]
        );

        if (slots.length === 0) {
            return res.status(404).json({ error: 'Time slot not found' });
        }

        if (!slots[0].is_allocated) {
            return res.status(400).json({ error: 'Time slot is not allocated' });
        }

        // Deallocate the slot
        await pool.execute(
            'UPDATE time_slots SET trainer_id = NULL, module_id = NULL, is_allocated = FALSE WHERE id = ?',
            [slotId]
        );

        res.json({ message: 'Time slot deallocated successfully' });
    } catch (error) {
        console.error('Deallocate slot error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all weekly schedules (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [schedules] = await pool.execute(
            `SELECT 
                ws.id,
                ws.week_start_date,
                ws.week_end_date,
                ws.created_by,
                ws.created_at,
                ws.updated_at,
                u.first_name as creator_first_name,
                u.last_name as creator_last_name,
                COUNT(ts.id) as total_slots,
                SUM(CASE WHEN ts.is_allocated = TRUE THEN 1 ELSE 0 END) as allocated_slots
             FROM weekly_schedules ws
             LEFT JOIN users u ON ws.created_by = u.id
             LEFT JOIN time_slots ts ON ws.id = ts.schedule_id
             GROUP BY ws.id
             ORDER BY ws.week_start_date DESC`
        );

        res.json({
            schedules: schedules.map(schedule => ({
                id: schedule.id,
                weekStartDate: schedule.week_start_date,
                weekEndDate: schedule.week_end_date,
                createdBy: {
                    id: schedule.created_by,
                    firstName: schedule.creator_first_name,
                    lastName: schedule.creator_last_name
                },
                createdAt: schedule.created_at,
                updatedAt: schedule.updated_at,
                totalSlots: schedule.total_slots,
                allocatedSlots: schedule.allocated_slots,
                utilizationPercentage: schedule.total_slots > 0 ? 
                    Math.round((schedule.allocated_slots / schedule.total_slots) * 100) : 0
            }))
        });
    } catch (error) {
        console.error('Get schedules error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get available time slots for a specific week (for allocation)
router.get('/:weekId/available-slots', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const weekId = req.params.weekId;

        // Check if schedule exists
        const [schedules] = await pool.execute(
            'SELECT id FROM weekly_schedules WHERE id = ?',
            [weekId]
        );

        if (schedules.length === 0) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        // Get available (unallocated) time slots
        const [availableSlots] = await pool.execute(
            `SELECT 
                ts.id,
                ts.day_of_week,
                ts.time_slot,
                ts.start_time,
                ts.end_time
             FROM time_slots ts
             WHERE ts.schedule_id = ? AND ts.is_allocated = FALSE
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
            [weekId]
        );

        res.json({
            availableSlots: availableSlots.map(slot => ({
                id: slot.id,
                dayOfWeek: slot.day_of_week,
                timeSlot: slot.time_slot,
                startTime: slot.start_time,
                endTime: slot.end_time
            }))
        });
    } catch (error) {
        console.error('Get available slots error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Auto-allocate schedule for a course in a given week (Admin only)
router.post('/auto-allocate', authenticateToken, requireAdmin, [
    body('weekId').isInt({ min: 1 }).withMessage('Valid week ID is required'),
    body('courseId').isInt({ min: 1 }).withMessage('Valid course ID is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { weekId, courseId } = req.body;

        // Verify schedule exists
        const [schedules] = await pool.execute(
            'SELECT id FROM weekly_schedules WHERE id = ?',
            [weekId]
        );
        if (schedules.length === 0) {
            return res.status(404).json({ error: 'Schedule (week) not found' });
        }

        // Verify course exists and active
        const [courses] = await pool.execute(
            'SELECT id, name FROM courses WHERE id = ? AND is_active = TRUE',
            [courseId]
        );
        if (courses.length === 0) {
            return res.status(400).json({ error: 'Invalid or inactive course' });
        }

        // Load active modules for the course (ordered)
        const [modules] = await pool.execute(
            `SELECT id, name FROM modules 
             WHERE course_id = ? AND is_active = TRUE 
             ORDER BY order_index, name`,
            [courseId]
        );
        if (modules.length === 0) {
            return res.status(400).json({ error: 'No active modules for this course' });
        }

        // Load available (unallocated) time slots for this week
        const [availableSlots] = await pool.execute(
            `SELECT id, day_of_week, time_slot 
             FROM time_slots 
             WHERE schedule_id = ? AND is_allocated = FALSE 
             ORDER BY 
                CASE day_of_week
                    WHEN 'monday' THEN 1
                    WHEN 'tuesday' THEN 2
                    WHEN 'wednesday' THEN 3
                    WHEN 'thursday' THEN 4
                    WHEN 'friday' THEN 5
                    WHEN 'saturday' THEN 6
                    WHEN 'sunday' THEN 7
                END,
                CASE time_slot
                    WHEN 'morning' THEN 1
                    WHEN 'late_morning' THEN 2
                    WHEN 'afternoon' THEN 3
                    WHEN 'evening' THEN 4
                END`,
            [weekId]
        );

        if (availableSlots.length === 0) {
            return res.status(400).json({ error: 'No available time slots for this week' });
        }

        const allocations = [];
        let slotIndex = 0;

        for (const module of modules) {
            // Find trainers assigned to this module
            const [moduleTrainers] = await pool.execute(
                'SELECT trainer_id FROM module_trainers WHERE module_id = ?',
                [module.id]
            );

            if (moduleTrainers.length === 0) {
                continue; // skip modules without assigned trainer
            }

            // Round-robin through available slots to find one where any assigned trainer has no conflict
            let allocated = false;
            while (slotIndex < availableSlots.length && !allocated) {
                const slot = availableSlots[slotIndex];

                // Try each trainer assigned to this module
                for (const t of moduleTrainers) {
                    // conflict if trainer already has class same day/time in this week
                    const [conflict] = await pool.execute(
                        `SELECT 1 FROM time_slots 
                         WHERE schedule_id = ? AND day_of_week = ? AND time_slot = ? 
                           AND trainer_id = ? AND is_allocated = TRUE LIMIT 1`,
                        [weekId, slot.day_of_week, slot.time_slot, t.trainer_id]
                    );
                    if (conflict.length === 0) {
                        await pool.execute(
                            'UPDATE time_slots SET trainer_id = ?, module_id = ?, is_allocated = TRUE WHERE id = ?',
                            [t.trainer_id, module.id, slot.id]
                        );
                        allocations.push({ slotId: slot.id, moduleId: module.id, trainerId: t.trainer_id });
                        allocated = true;
                        slotIndex++;
                        break;
                    }
                }

                if (!allocated) {
                    slotIndex++; // try next slot for this module
                }
            }

            if (!allocated) {
                // no slot found for this module/trainer set
                continue;
            }
            if (slotIndex >= availableSlots.length) {
                break; // no more slots left
            }
        }

        if (allocations.length === 0) {
            return res.status(400).json({ error: 'No allocations could be made (no free slots or trainer conflicts)' });
        }

        res.status(201).json({
            message: 'Auto-allocation completed',
            courseId,
            weekId,
            allocatedCount: allocations.length,
            allocations
        });
    } catch (error) {
        console.error('Auto-allocate error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete a weekly schedule (Admin only)
router.delete('/:scheduleId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const scheduleId = req.params.scheduleId;

        // Check if schedule exists
        const [schedules] = await pool.execute(
            'SELECT id, week_start_date, week_end_date FROM weekly_schedules WHERE id = ?',
            [scheduleId]
        );

        if (schedules.length === 0) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        const schedule = schedules[0];

        // Check if schedule has any allocated time slots
        const [allocatedSlots] = await pool.execute(
            'SELECT COUNT(*) as allocatedCount FROM time_slots WHERE schedule_id = ? AND is_allocated = TRUE',
            [scheduleId]
        );

        if (allocatedSlots[0].allocatedCount > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete schedule with allocated time slots. Please deallocate all time slots first.',
                allocatedCount: allocatedSlots[0].allocatedCount
            });
        }

        // Delete all time slots for this schedule (they should be unallocated at this point)
        await pool.execute(
            'DELETE FROM time_slots WHERE schedule_id = ?',
            [scheduleId]
        );

        // Delete the weekly schedule
        await pool.execute(
            'DELETE FROM weekly_schedules WHERE id = ?',
            [scheduleId]
        );

        res.json({
            message: 'Weekly schedule deleted successfully',
            schedule: {
                id: schedule.id,
                weekStartDate: schedule.week_start_date,
                weekEndDate: schedule.week_end_date
            }
        });
    } catch (error) {
        console.error('Delete schedule error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
