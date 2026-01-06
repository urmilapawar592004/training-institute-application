# Student Courses Loading - Debugging Guide

## Problem

The "My Courses" section shows "Loading your courses..." but never displays the courses.

## Root Causes

This can happen due to:
1. API endpoints not responding
2. Student not enrolled in any courses
3. User ID not being passed correctly
4. Database connection issues
5. Network/CORS issues

## How to Debug

### Step 1: Open Browser Console
1. Press **F12** to open Developer Tools
2. Go to the **Console** tab
3. Keep this open while testing

### Step 2: Refresh the Page
1. Go to Student Portal
2. Click on "My Courses" tab
3. Watch the console for log messages

### Step 3: Check Console Output

You should see messages like:
```
Student user object: {id: 1, userId: 1, firstName: "Alice", lastName: "Brown", ...}
Loading student courses for user ID: 1
Response from /enrollments/student/1/courses: {success: false, ...}
Trying direct fetch...
Enrollments data: {enrollments: [{id: 1, courseId: 1, studentId: 1, ...}]}
Course data: {course: {id: 1, name: "Full Stack Java", ...}}
Final enrollments with courses: [{...}]
```

### Step 4: Identify the Issue

**If you see "Response from /enrollments/student/1/courses: {success: false}":**
- The endpoint `/enrollments/student/{userId}/courses` doesn't exist or is failing
- The code will try the fallback endpoint

**If you see "Enrollments data: {enrollments: []}":**
- Student has no enrollments
- This is expected if student isn't enrolled in any courses

**If you see "Error loading courses:":**
- Check the error message
- Verify API is running
- Check network tab for failed requests

**If you see no console messages at all:**
- JavaScript might not be loading
- Check for errors in console
- Refresh the page

## Testing Steps

### Test 1: Verify Student is Enrolled
1. Go to Admin Dashboard
2. Go to Enrollments section
3. Select a course from dropdown
4. Verify student appears in the list
5. If not, enroll the student first

### Test 2: Check API Endpoints

**In browser console, run:**
```javascript
// Get user info
console.log(localStorage.getItem('user'));

// Test enrollments endpoint
fetch('/api/enrollments/student/1', {
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    }
}).then(r => r.json()).then(d => console.log('Enrollments:', d));

// Test courses endpoint
fetch('/api/courses', {
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    }
}).then(r => r.json()).then(d => console.log('Courses:', d));
```

### Test 3: Check Network Requests

1. Open Developer Tools (F12)
2. Go to **Network** tab
3. Click on "My Courses" tab
4. Look for requests to:
   - `/api/enrollments/student/1`
   - `/api/courses/1`
5. Check response status (should be 200)
6. Check response body for data

### Test 4: Verify Services are Running

```bash
# Check if API Gateway is running on port 3000
netstat -ano | findstr :3000

# Check if Enrollment Service is running on port 3004
netstat -ano | findstr :3004

# Check if Course Service is running on port 3002
netstat -ano | findstr :3002
```

## Common Issues and Solutions

### Issue 1: "Unable to load courses. Please try refreshing the page."

**Cause:** Both API endpoints failed

**Solution:**
1. Verify all services are running: `npm run start-all`
2. Check API Gateway is on port 3000
3. Check Enrollment Service is on port 3004
4. Check Course Service is on port 3002
5. Verify database is connected

### Issue 2: "You are not enrolled in any courses yet."

**Cause:** Student has no enrollments

**Solution:**
1. Go to Admin Dashboard
2. Go to Enrollments section
3. Select a course
4. Enroll the student
5. Refresh student portal

### Issue 3: Still shows "Loading..." after 10 seconds

**Cause:** API is hanging or not responding

**Solution:**
1. Check network tab in DevTools
2. Look for pending requests
3. Check server logs for errors
4. Restart services: `npm run start-all`

### Issue 4: "Error loading courses: Failed to fetch"

**Cause:** Network error or CORS issue

**Solution:**
1. Check network connection
2. Verify API Gateway is running
3. Check for CORS errors in console
4. Verify token is valid

## Database Verification

### Check if Student has Enrollments
```sql
SELECT * FROM enrollments WHERE student_id = 1;
```

### Check if Courses Exist
```sql
SELECT * FROM courses WHERE is_active = TRUE;
```

### Check if Courses are Linked to Enrollments
```sql
SELECT e.*, c.name FROM enrollments e
JOIN courses c ON e.course_id = c.id
WHERE e.student_id = 1;
```

## API Response Format

### Expected Enrollments Response
```json
{
  "enrollments": [
    {
      "id": 1,
      "studentId": 1,
      "courseId": 1,
      "enrolledAt": "2025-10-18T...",
      "status": "active"
    }
  ]
}
```

### Expected Course Response
```json
{
  "course": {
    "id": 1,
    "name": "Full Stack Java",
    "description": "Complete Java development course",
    "durationWeeks": 12,
    "isActive": true
  }
}
```

## Manual Testing

### Step 1: Enroll a Student (Admin)
1. Go to Admin Dashboard
2. Go to Enrollments section
3. Select a course
4. Click "Bulk Enroll"
5. Enter student ID and enroll

### Step 2: Login as Student
1. Logout from admin
2. Login with student credentials
3. Go to Student Portal
4. Click "My Courses"
5. Should see the enrolled course

### Step 3: Check Console
1. Open F12
2. Go to Console tab
3. Should see log messages showing course data being loaded

## Logs to Check

### Server Logs
Check terminal where services are running for errors:
```
[2] Error loading enrollments...
[3] Database query failed...
```

### Browser Console (F12)
Look for:
```
Error loading student courses: ...
Failed to fetch: ...
Enrollments data: ...
```

### Network Tab (F12)
Look for:
- Failed requests (red)
- 404 errors (endpoint not found)
- 401 errors (unauthorized)
- 500 errors (server error)

## Quick Fixes

### Fix 1: Restart Services
```bash
npm run stop-all
npm run start-all
```

### Fix 2: Clear Browser Cache
1. Press Ctrl+Shift+Delete
2. Select "All time"
3. Check "Cookies and other site data"
4. Click "Clear data"
5. Refresh page

### Fix 3: Verify Database Connection
```bash
# Connect to MySQL
mysql -u root -p

# Select database
USE training_institute;

# Check enrollments
SELECT COUNT(*) FROM enrollments;
```

### Fix 4: Check API Gateway Routes
Verify that API Gateway is correctly routing to:
- `/api/enrollments` → Enrollment Service (port 3004)
- `/api/courses` → Course Service (port 3002)

## Contact Support

If issue persists:
1. Check all console logs (F12)
2. Check all network requests (F12 Network tab)
3. Check server logs in terminal
4. Verify database connection
5. Restart all services

## Status Indicators

| Indicator | Meaning |
|-----------|---------|
| "Loading your courses..." | Fetching data from API |
| "You are not enrolled..." | No enrollments found |
| "Unable to load courses..." | API endpoints failed |
| "Error loading courses: ..." | Network or other error |
| Course cards displayed | Success! |

---

**Last Updated**: October 18, 2025
