# Admin Dashboard - Quick Start Guide

## Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin1@training.com | admin123 |
| Trainer | trainer1@training.com | admin123 |
| Student | student1@training.com | admin123 |

---

## Main Features

### 📊 Dashboard
- View statistics: Total trainers, students, courses, enrollments
- See recent activities

### 👨‍🏫 Trainers Management
- **Add Trainer**: Click "Add Trainer" button
  - Enter email, password, first name, last name, phone
  - Click "Add Trainer"
  
- **View Trainers**: All trainers listed in table
  - Click "View" to see trainer details

- **Assign to Modules**: 
  - Go to Courses → Click "Trainers" button
  - Click "Assign Trainer" on any module
  - Select trainer from dropdown
  - Click "Assign Trainer"

### 👨‍🎓 Students Management
- **Add Student**: Click "Add Student" button
  - Enter email, password, first name, last name, phone, address
  - Click "Add Student"

- **Bulk Upload**: Click "Bulk Upload" button
  - Upload CSV/Excel file with student data
  - Columns: email, firstName, lastName, phone (optional), address (optional)

- **Enroll in Course**: Click "Enroll" button next to student
  - Select course from dropdown
  - Click "Enroll Student"

### 📚 Courses Management
- **Add Course**: Click "Add Course" button
  - Enter course name, description, duration
  - Click "Add Course"

- **View Modules**: Click "Modules" button on course card
  - See all modules for the course
  - Click "Assign Trainer" to assign trainers to modules
  - Click "Add Module" to add new modules

- **Manage Trainers**: Click "Trainers" button on course card
  - See all modules and their assigned trainers
  - Assign/remove trainers as needed

- **Enroll Students**: Click "Enroll" button on course card
  - Select students to enroll
  - Click "Enroll Selected Students"

### 📅 Schedule Management
- **Create Schedule**: Click "Create Weekly Schedule"
  - Select week start and end dates
  - Click "Create Schedule"

- **View Schedule**: Click "View Schedule" on any schedule
  - See time slots for each day
  - View allocated slots with trainer and module info

### 📋 Enrollments Management
- **View Enrollments**: Select course from dropdown
  - See all students enrolled in that course
  - View enrollment date and status

- **Remove Student**: Click "Remove" button next to student
  - Confirm removal
  - Student will be unenrolled

- **Bulk Enroll**: Click "Bulk Enroll" button
  - Select course
  - Enter student IDs (comma-separated)
  - Click "Enroll Students"

---

## Common Tasks

### Task 1: Add a New Trainer and Assign to a Module
1. Go to **Trainers** section
2. Click **"Add Trainer"**
3. Fill in trainer details and click **"Add Trainer"**
4. Go to **Courses** section
5. Click **"Trainers"** on a course
6. Click **"Assign Trainer"** on a module
7. Select the new trainer and click **"Assign Trainer"**

### Task 2: Enroll Multiple Students in a Course
1. Go to **Courses** section
2. Click **"Enroll"** on a course card
3. Check the students you want to enroll
4. Click **"Enroll Selected Students"**

### Task 3: Bulk Upload Students
1. Go to **Students** section
2. Click **"Bulk Upload"**
3. Prepare CSV/Excel file with columns: email, firstName, lastName, phone, address
4. Upload file and click **"Upload Students"**

### Task 4: Create a Weekly Schedule
1. Go to **Schedule** section
2. Click **"Create Weekly Schedule"**
3. Select start date (Monday) and end date (Friday)
4. Click **"Create Schedule"**
5. Click **"View Schedule"** to see time slots

### Task 5: View Student Enrollments in a Course
1. Go to **Enrollments** section
2. Select a course from dropdown
3. View all enrolled students
4. Click **"Remove"** to unenroll a student if needed

---

## Tips & Tricks

✅ **Use Bulk Upload** for adding many students at once
✅ **Assign Trainers** to modules before creating schedules
✅ **Check Dashboard** regularly for statistics and activities
✅ **Use Bulk Enroll** to enroll multiple students in a course
✅ **View Trainer Details** to see contact information

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Logout | Click "Logout" button in sidebar |
| Close Modal | Press ESC or click X button |
| Cancel Form | Click "Cancel" button |

---

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| Can't add trainer | Check email is unique and password is at least 6 characters |
| Course not showing | Verify course is active in database |
| Trainer not in dropdown | Verify trainer exists and is active |
| Enrollment failed | Check student and course IDs are valid |
| File upload failed | Verify CSV/Excel format matches requirements |

---

## Data Format Examples

### CSV File for Bulk Upload
```
email,firstName,lastName,phone,address
john@example.com,John,Doe,+1234567890,123 Main St
jane@example.com,Jane,Smith,,456 Oak Ave
```

### Student IDs for Bulk Enroll
```
1,2,3,4,5
```

---

## Support

For help or issues:
1. Check the **IMPLEMENTATION_GUIDE.md** for detailed information
2. Review browser console (F12) for error messages
3. Check server logs in terminal
4. Verify database connection

---

## Last Updated
October 18, 2025
