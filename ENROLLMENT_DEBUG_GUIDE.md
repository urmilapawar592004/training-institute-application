# Enrollment Modal - Debugging Guide

## What Was Fixed

The enrollment modal now:
1. Shows a loading spinner while fetching data
2. Fetches student data from the database
3. Fetches course data from the database
4. Displays all available courses
5. Allows you to select a course and enroll the student
6. Shows detailed error messages if something fails

## How to Test

### Step 1: Open Browser Developer Tools
1. Press **F12** to open Developer Tools
2. Go to the **Console** tab
3. Keep this open while testing

### Step 2: Click Enroll Button
1. Go to Admin Dashboard → Students
2. Click the **"Enroll"** button on any student
3. Watch the console for log messages

### Step 3: Check Console Output

You should see messages like:
```
Loading enrollment modal for student: 1
Student data: {students: [...]}
Courses data: {courses: [...]}
Found student: {id: 1, firstName: "Alice", ...}
Available courses: [{id: 1, name: "Web Development", ...}]
```

### Step 4: Verify Modal Appears

The modal should show:
- Student details (name, email, phone, join date)
- List of courses with radio buttons
- "Enroll Student" and "Cancel" buttons

## Troubleshooting

### Issue 1: Modal Shows "Loading data..." but never loads

**Possible Causes:**
- API server is not running
- Network connection issue
- API endpoints are not responding

**Solution:**
1. Check console for error messages
2. Verify all services are running: `npm run start-all`
3. Check that API Gateway is on port 3000
4. Verify Course Service is on port 3002

### Issue 2: Error "Failed to load student details"

**Possible Causes:**
- Students API endpoint not working
- Database not connected
- Authentication token is invalid

**Solution:**
1. Check console for detailed error
2. Verify token is valid: `localStorage.getItem('token')`
3. Check that Auth Service is running
4. Verify database connection

### Issue 3: Error "Failed to load courses"

**Possible Causes:**
- Courses API endpoint not working
- No courses in database
- Database query failed

**Solution:**
1. Check console for detailed error
2. Verify courses exist in database:
   ```sql
   SELECT COUNT(*) FROM courses WHERE is_active = TRUE;
   ```
3. Check that Course Service is running
4. Verify database connection

### Issue 4: Error "No courses available in the system"

**Possible Causes:**
- No courses created in database
- All courses are marked as inactive

**Solution:**
1. Create courses in the database:
   ```sql
   INSERT INTO courses (name, description, duration_weeks) 
   VALUES ('Test Course', 'Test Description', 4);
   ```
2. Or run the setup script: `mysql -u root -p < database/setup.sql`

### Issue 5: Modal appears but no courses shown

**Possible Causes:**
- Courses data not being parsed correctly
- API response format is different

**Solution:**
1. Check console for "Available courses:" message
2. Verify the courses array is not empty
3. Check API response format matches expected structure

## Console Debugging

### Check if Token is Valid
```javascript
console.log(localStorage.getItem('token'));
```

### Check User Info
```javascript
console.log(JSON.parse(localStorage.getItem('user')));
```

### Manually Test API Endpoints

**Test Students Endpoint:**
```javascript
fetch('/api/users/students', {
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    }
}).then(r => r.json()).then(d => console.log(d));
```

**Test Courses Endpoint:**
```javascript
fetch('/api/courses', {
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    }
}).then(r => r.json()).then(d => console.log(d));
```

## Database Verification

### Check Courses Exist
```sql
SELECT id, name, description, duration_weeks, is_active 
FROM courses 
WHERE is_active = TRUE;
```

### Check Students Exist
```sql
SELECT id, first_name, last_name, email, role 
FROM users 
WHERE role = 'student' AND is_active = TRUE;
```

### Check Database Connection
```sql
SELECT 'Database is connected' as status;
```

## API Response Format

### Expected Students Response
```json
{
  "students": [
    {
      "id": 1,
      "firstName": "Alice",
      "lastName": "Brown",
      "email": "student1@training.com",
      "phone": "+1234567893",
      "createdAt": "2025-10-18T...",
      ...
    }
  ]
}
```

### Expected Courses Response
```json
{
  "courses": [
    {
      "id": 1,
      "name": "Web Development",
      "description": "Complete web development course",
      "durationWeeks": 12,
      "createdAt": "2025-10-18T...",
      ...
    }
  ]
}
```

## Network Debugging

### Check Network Requests
1. Open Developer Tools (F12)
2. Go to **Network** tab
3. Click Enroll button
4. Look for requests to:
   - `/api/users/students`
   - `/api/courses`
5. Check response status (should be 200)
6. Check response body for data

### Check for CORS Issues
- If you see CORS errors, verify API Gateway is configured correctly
- Check that API Gateway is proxying requests to correct services

## Service Status

### Check if Services are Running
```bash
# Windows
netstat -ano | findstr :3000
netstat -ano | findstr :3001
netstat -ano | findstr :3002
netstat -ano | findstr :3003
netstat -ano | findstr :3004
netstat -ano | findstr :3005
```

### Restart Services
```bash
npm run start-all
```

## Log Messages

### What Each Log Message Means

| Message | Meaning |
|---------|---------|
| `Loading enrollment modal for student: 1` | Enrollment modal is starting to load |
| `Student data: {...}` | Student data was successfully fetched |
| `Courses data: {...}` | Course data was successfully fetched |
| `Found student: {...}` | Student was found in the data |
| `Available courses: [...]` | Courses are available and ready to display |

## Common Error Messages

| Error | Solution |
|-------|----------|
| `Failed to load student details` | Check Auth Service and database connection |
| `Failed to load courses` | Check Course Service and database connection |
| `No courses available in the system` | Create courses in database or run setup script |
| `Student not found` | Verify student ID is correct |
| `Error: Failed to fetch` | Check network connection and API Gateway |

## Next Steps

1. **If modal works**: Test enrolling a student
2. **If modal doesn't work**: Follow troubleshooting steps above
3. **If you see errors**: Check console and follow error-specific solutions
4. **If nothing works**: Restart all services and try again

## Support

For additional help:
1. Check browser console (F12) for error messages
2. Review this debugging guide
3. Check server logs in terminal
4. Verify database connectivity
5. Ensure all services are running

---

**Last Updated**: October 18, 2025
