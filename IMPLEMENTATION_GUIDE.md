# Admin Dashboard Implementation Guide

## Overview
This guide covers the new features added to the admin dashboard:
1. **Trainer Management** - Add, view, and assign trainers to course modules
2. **Fixed Student Enrollments** - Properly functioning course enrollment system

---

## Features Implemented

### 1. Trainer Management System

#### What's New
- **Manage Trainers Button**: View all trainers assigned to each module in a course
- **Assign Trainers**: Assign trainers to specific modules
- **Remove Trainers**: Remove trainer assignments from modules
- **View Assignments**: See all trainer-module relationships at a glance

#### How to Use

**Step 1: Access Trainer Management**
1. Go to Admin Dashboard → **Courses** section
2. Click the **"Trainers"** button on any course card
3. A modal will open showing all modules and their assigned trainers

**Step 2: Assign a Trainer to a Module**
1. In the trainer management modal, click **"Assign Trainer"** on any module
2. A dropdown will appear with all available trainers
3. Select a trainer and click **"Assign Trainer"**
4. The trainer will appear as a badge in the module's trainer list

**Step 3: Remove a Trainer**
1. Click the **X button** on any trainer badge to remove them
2. Confirm the removal when prompted
3. The trainer will be removed from the module

#### API Endpoints

**Assign Trainer to Module**
```
POST /api/courses/:courseId/modules/:moduleId/assign-trainer
Headers: Authorization: Bearer {token}
Body: { "trainerId": 2 }
Response: { "message": "Trainer assigned to module successfully" }
```

**Get Trainers for a Module**
```
GET /api/courses/:courseId/modules/:moduleId/trainers
Response: {
  "trainers": [
    {
      "id": 2,
      "firstName": "John",
      "lastName": "Smith",
      "email": "john@training.com",
      "phone": "+1234567890",
      "assignmentId": 1
    }
  ]
}
```

**Remove Trainer from Module**
```
DELETE /api/courses/:courseId/modules/:moduleId/trainers/:trainerId
Headers: Authorization: Bearer {token}
Response: { "message": "Trainer removed from module successfully" }
```

---

### 2. Student Enrollments System

#### What's Fixed
- Course selection dropdown now properly triggers enrollment list display
- Enrollments can be viewed and managed for each course
- Students can be removed from courses

#### How to Use

**Step 1: View Course Enrollments**
1. Go to Admin Dashboard → **Enrollments** section
2. Select a course from the dropdown
3. The enrolled students for that course will appear in a table

**Step 2: View Student Details**
- Each row shows:
  - Student name
  - Email address
  - Phone number
  - Enrollment date
  - Current status (active/completed/dropped)

**Step 3: Remove a Student**
1. Click the **"Remove"** button next to any student
2. Confirm the removal
3. The student will be unenrolled from the course

---

## Database Schema

### New Table: `module_trainers`
```sql
CREATE TABLE module_trainers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    module_id INT NOT NULL,
    trainer_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
    FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_module_trainer (module_id, trainer_id)
);
```

### Indexes Added
```sql
CREATE INDEX idx_module_trainers_module_id ON module_trainers(module_id);
CREATE INDEX idx_module_trainers_trainer_id ON module_trainers(trainer_id);
```

---

## Installation & Setup

### Step 1: Update Database
Run the updated `database/setup.sql` to create the `module_trainers` table:

```bash
mysql -u root -p < database/setup.sql
```

Or if you already have the database, run just the new table creation:

```sql
CREATE TABLE module_trainers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    module_id INT NOT NULL,
    trainer_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
    FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_module_trainer (module_id, trainer_id)
);

CREATE INDEX idx_module_trainers_module_id ON module_trainers(module_id);
CREATE INDEX idx_module_trainers_trainer_id ON module_trainers(trainer_id);
```

### Step 2: Restart Services
```bash
npm run start-all
```

Or restart individual services:
```bash
# Course Service
cd services/course-service && npm start

# API Gateway
cd api-gateway && npm start
```

---

## Files Modified

### Backend
- **`services/course-service/routes/courses.js`**
  - Added 4 new endpoints for trainer management
  - Includes validation and error handling

### Frontend
- **`public/admin.js`**
  - Added `manageCourseTrainers()` method
  - Added `assignTrainerToModule()` method
  - Added `handleAssignTrainer()` method
  - Added `removeTrainerFromModule()` method
  - Fixed `populateCourseSelect()` for enrollment dropdown

- **`public/styles.css`**
  - Added `.trainers-management` styles
  - Added `.module-trainer-card` styles
  - Added `.trainer-badge` styles
  - Added `.trainers-list` styles
  - Added responsive design for mobile

### Database
- **`database/setup.sql`**
  - Added `module_trainers` table
  - Added indexes for performance
  - Added sample trainer assignments

---

## Sample Data

The database setup includes sample trainer assignments:

| Module | Trainer |
|--------|---------|
| HTML Fundamentals | John Smith |
| CSS Styling | John Smith |
| JavaScript Basics | Sarah Johnson |
| Node.js Backend | Sarah Johnson |
| Database Integration | Mike Davis |
| React Frontend | John Smith |
| Python Basics | Sarah Johnson |
| Data Analysis with Pandas | Mike Davis |
| Data Visualization | Mike Davis |

---

## Testing

### Test Trainer Assignment
1. Login as admin (admin1@training.com / admin123)
2. Go to Courses section
3. Click "Trainers" button on "Web Development" course
4. You should see modules with assigned trainers
5. Try assigning a new trainer to a module
6. Try removing a trainer

### Test Student Enrollment
1. Go to Enrollments section
2. Select "Web Development" course
3. You should see enrolled students (Alice Brown, Bob Wilson)
4. Try removing a student
5. Try enrolling new students using the "Bulk Enroll" button

---

## Troubleshooting

### Issue: Trainer assignment endpoint returns 404
**Solution**: Ensure the `module_trainers` table exists in the database

### Issue: Trainers dropdown shows no trainers
**Solution**: 
- Verify trainers exist in the database
- Check that trainers have role = 'trainer'
- Verify trainers have is_active = TRUE

### Issue: Course enrollment dropdown not working
**Solution**:
- Clear browser cache
- Restart the API gateway service
- Check browser console for errors

### Issue: "Trainer already assigned to this module" error
**Solution**: This is expected behavior. Each trainer can only be assigned once per module.

---

## Security Considerations

- All trainer assignment endpoints require admin authentication
- Trainer removal requires admin authentication
- Database constraints prevent duplicate assignments
- Foreign key constraints ensure data integrity

---

## Performance Notes

- Indexes on `module_trainers` table ensure fast lookups
- Trainer list is loaded asynchronously to avoid blocking UI
- Modal operations are optimized for smooth user experience

---

## Future Enhancements

Potential improvements for future versions:
1. Bulk trainer assignments
2. Trainer availability calendar
3. Trainer workload analytics
4. Trainer performance metrics
5. Module prerequisites and dependencies
6. Trainer certification tracking

---

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review browser console for error messages
3. Check server logs in terminal
4. Verify database connectivity

---

## Version History

- **v1.0** (2025-10-18)
  - Initial implementation of trainer management
  - Fixed student enrollment system
  - Added database schema for trainer-module relationships
