# Admin Dashboard Setup Instructions

## 🚀 Quick Start

### 1. Fix Admin Login Issue

The admin password in the database needs to be properly hashed. Run this command to fix it:

```bash
node update-admin-password.js
```

**Note:** If you get a database connection error, update the MySQL password in the script (line 8).

### 2. Start All Services

Make sure all services are running:

```bash
# Terminal 1 - API Gateway
cd api-gateway
npm start

# Terminal 2 - Auth Service
cd services/auth-service
npm start

# Terminal 3 - Course Service
cd services/course-service
npm start

# Terminal 4 - Enrollment Service
cd services/enrollment-service
npm start

# Terminal 5 - Schedule Service
cd services/schedule-service
npm start

# Terminal 6 - Timetable Service
cd services/timetable-service
npm start
```

### 3. Access Admin Dashboard

1. Open your browser and go to: `http://localhost:3000`
2. Login with:
   - **Email:** `admin1@training.com`
   - **Password:** `urmila`

## 🎯 Admin Dashboard Features

### ✅ What's Working Now

1. **Dashboard Overview**
   - View total trainers, students, courses, and enrollments
   - Real-time statistics from database

2. **Trainers Management**
   - View all trainers in a table
   - Add new trainers
   - View trainer details

3. **Students Management**
   - View all students in a table
   - Add new students
   - Bulk upload students from CSV/Excel
   - View student details

4. **Courses Management**
   - View all courses in a grid layout
   - Add new courses
   - View course modules
   - Add new modules to courses

5. **Schedule Management**
   - View all weekly schedules
   - Create new weekly schedules
   - View detailed schedule with time slots

6. **Enrollments Management**
   - View enrollments by course
   - Bulk enroll students in courses
   - Remove enrollments

### 🔧 Key Features

- **Real-time Data:** All data is fetched from the MySQL database
- **Responsive Design:** Works on desktop and mobile
- **Modal Forms:** Clean UI for adding/editing data
- **Error Handling:** Proper error messages and validation
- **Authentication:** Secure admin-only access

## 📊 Database Structure

The system uses these main tables:
- `users` - Trainers, students, and admins
- `courses` - Course information
- `modules` - Course modules
- `enrollments` - Student course enrollments
- `weekly_schedules` - Weekly schedule templates
- `time_slots` - Individual time slots for scheduling

## 🛠️ Troubleshooting

### Login Issues
- Make sure you ran `node update-admin-password.js`
- Check that all services are running
- Verify database connection

### Data Not Loading
- Check browser console for errors
- Verify all microservices are running
- Check database connection

### Permission Errors
- Make sure you're logged in as admin
- Check JWT token in browser localStorage

## 🎨 UI Features

- **Modern Design:** Clean, professional interface
- **Color-coded Stats:** Different colors for different metrics
- **Interactive Tables:** Sortable and responsive
- **Modal Dialogs:** Non-intrusive forms
- **Notifications:** Success/error messages
- **Loading States:** Visual feedback during operations

## 📱 Mobile Support

The admin dashboard is fully responsive and works on:
- Desktop computers
- Tablets
- Mobile phones

## 🔐 Security

- JWT-based authentication
- Admin-only access to sensitive operations
- Password hashing with bcrypt
- Input validation and sanitization

## 🚀 Next Steps

The admin dashboard is now fully functional! You can:

1. **Add Trainers:** Use the "Add Trainer" button
2. **Add Students:** Use "Add Student" or "Bulk Upload"
3. **Create Courses:** Use "Add Course" button
4. **Add Modules:** Click "Modules" on any course
5. **Create Schedules:** Use "Create Weekly Schedule"
6. **Manage Enrollments:** Select courses to view/manage enrollments

All data is automatically saved to the database and will persist between sessions.
