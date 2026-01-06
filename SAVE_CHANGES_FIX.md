# Save Changes Button - Complete Fix Guide

## Problem

The "Save Changes" button shows error: **"Request timeout - API not responding"**

This means the API call to `/api/users/profile` is timing out after 10 seconds.

## Root Cause

The Auth Service is either:
1. Not running
2. Not responding to requests
3. Database connection is failing
4. API Gateway is not routing the request correctly

## Solution Steps

### Step 1: Restart All Services

**CRITICAL: You MUST restart all services**

```bash
npm run start-all
```

Wait for all services to start. You should see:
```
[0] Database connected successfully
[1] Auth Service running on port 3001
[2] User Service running on port 3003
[3] Course Service running on port 3002
[4] Enrollment Service running on port 3004
[5] Schedule Service running on port 3005
[6] Timetable Service running on port 3006
[7] API Gateway running on port 3000
```

### Step 2: Verify Services are Running

Check if Auth Service is running on port 3001:

**Windows (PowerShell):**
```powershell
netstat -ano | findstr :3001
```

**Expected output:**
```
TCP    127.0.0.1:3001    0.0.0.0:0    LISTENING    [PID]
```

### Step 3: Test the API Endpoint Manually

Open browser console (F12) and run:

```javascript
// Test the profile update endpoint
fetch('/api/users/profile', {
    method: 'PUT',
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        firstName: 'Test',
        lastName: 'User',
        phone: '1234567890',
        address: 'Test Address'
    })
}).then(r => {
    console.log('Response status:', r.status);
    return r.json();
}).then(d => console.log('Response data:', d));
```

### Step 4: Check Database Connection

Verify database is running and connected:

```bash
# Connect to MySQL
mysql -u root -p

# Select database
USE training_institute;

# Check if users table exists
SELECT COUNT(*) FROM users;
```

### Step 5: Check API Gateway Configuration

Verify API Gateway is routing `/api/users/*` to Auth Service on port 3001.

Check the API Gateway configuration file:
- `services/api-gateway/server.js` or similar

Should have a route like:
```javascript
app.use('/api/users', require('http-proxy-middleware')({
    target: 'http://localhost:3001',
    changeOrigin: true
}));
```

## Quick Checklist

- [ ] All services are running (`npm run start-all`)
- [ ] Auth Service is running on port 3001
- [ ] API Gateway is running on port 3000
- [ ] Database is connected
- [ ] Token is valid (check localStorage)
- [ ] Network tab shows request to `/api/users/profile`
- [ ] Response status is 200 (not 404, 401, 500)

## Expected Behavior After Fix

1. Click "Edit Profile"
2. Change any field
3. Click "Save Changes"
4. Console shows:
   ```
   Starting profile update...
   Form data: {...}
   Profile update response status: 200
   Profile update response data: {message: "Profile updated successfully"}
   ```
5. Modal closes
6. Success notification appears
7. Profile is updated

## Common Errors and Solutions

### Error: "Request timeout - API not responding"

**Cause:** Auth Service is not running or not responding

**Solution:**
```bash
npm run start-all
```

### Error: "404 Not Found"

**Cause:** API Gateway is not routing the request correctly

**Solution:**
1. Check API Gateway configuration
2. Verify Auth Service is running on port 3001
3. Restart API Gateway

### Error: "401 Unauthorized"

**Cause:** Token is invalid or expired

**Solution:**
1. Logout and login again
2. Check token in localStorage: `localStorage.getItem('token')`
3. Verify token is being sent in Authorization header

### Error: "500 Internal Server Error"

**Cause:** Database error or Auth Service error

**Solution:**
1. Check Auth Service logs
2. Verify database is running
3. Check database connection in Auth Service

## Testing the Fix

### Test 1: Simple Profile Update

1. Go to Student Portal → Profile
2. Click "Edit Profile"
3. Change phone number
4. Click "Save Changes"
5. **Expected:** Profile updates, modal closes, success message appears

### Test 2: Check Console Logs

1. Open Console (F12)
2. Click "Save Changes"
3. **Expected:** See these logs:
   - "Starting profile update..."
   - "Form data: {...}"
   - "Profile update response status: 200"
   - "Profile update response data: {message: ...}"

### Test 3: Verify Database Update

1. After saving, check database:
   ```sql
   SELECT phone FROM users WHERE id = 1;
   ```
2. **Expected:** Phone number matches what you entered

## Files Modified

- `public/student.js` - Enhanced `handleEditProfile()` with:
  - Direct fetch call
  - AbortController timeout (10 seconds)
  - Better error logging
  - Response status checking

## API Endpoint Details

### Endpoint
```
PUT /api/users/profile
```

### Headers
```
Authorization: Bearer {token}
Content-Type: application/json
```

### Request Body
```json
{
  "firstName": "string",
  "lastName": "string",
  "phone": "string",
  "address": "string"
}
```

### Response (Success)
```json
{
  "message": "Profile updated successfully"
}
```

### Response (Error)
```json
{
  "error": "Error message"
}
```

## Debugging Commands

### Check if Auth Service is running
```bash
netstat -ano | findstr :3001
```

### Check if API Gateway is running
```bash
netstat -ano | findstr :3000
```

### Check if Database is running
```bash
netstat -ano | findstr :3306
```

### View Auth Service logs
```bash
# Look for the terminal running Auth Service
# Check for error messages
```

### Test API endpoint with curl
```bash
curl -X PUT http://localhost:3000/api/users/profile \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Test","lastName":"User","phone":"1234567890","address":"Test"}'
```

## Next Steps

1. **Restart all services:** `npm run start-all`
2. **Wait for all services to start** (30-60 seconds)
3. **Refresh the page** (Ctrl+F5 or Cmd+Shift+R)
4. **Try clicking "Save Changes"** again
5. **Check console (F12)** for error messages
6. **If still not working**, follow the troubleshooting steps above

## Status

❌ **NOT WORKING** - Waiting for services to be restarted

After you restart services, this should work!

---

**Last Updated**: October 18, 2025
