# Deployment Checklist

## Pre-Deployment

### Database Setup
- [ ] MySQL server is running
- [ ] Database credentials are correct in `.env`
- [ ] Run `mysql -u root -p < database/setup.sql`
- [ ] Verify `module_trainers` table exists: `SHOW TABLES;`
- [ ] Verify sample data is loaded: `SELECT COUNT(*) FROM module_trainers;`

### Environment Configuration
- [ ] `.env` file exists in project root
- [ ] `DB_HOST` is set correctly
- [ ] `DB_PORT` is set correctly (default: 3306)
- [ ] `DB_NAME` is set to `training_institute`
- [ ] `DB_USER` is set correctly
- [ ] `DB_PASSWORD` is set correctly
- [ ] `JWT_SECRET` is set to a strong value
- [ ] `GATEWAY_PORT` is set to 3000
- [ ] All service ports are configured (3001-3005)
- [ ] `CORS_ORIGIN` is set correctly

### Dependencies
- [ ] Node.js v14+ is installed: `node -v`
- [ ] npm is installed: `npm -v`
- [ ] All dependencies are installed: `npm install`
- [ ] All service dependencies are installed: `npm run install-all`

### File Verification
- [ ] `services/course-service/routes/courses.js` has new endpoints
- [ ] `public/admin.js` has new methods
- [ ] `public/styles.css` has new styles
- [ ] `database/setup.sql` has `module_trainers` table

---

## Deployment

### Start Services

#### Option 1: Start All Services at Once
```bash
npm run start-all
```
- [ ] Auth Service started on port 3001
- [ ] Course Service started on port 3002
- [ ] Schedule Service started on port 3003
- [ ] Enrollment Service started on port 3004
- [ ] Timetable Service started on port 3005
- [ ] API Gateway started on port 3000

#### Option 2: Start Services Individually
```bash
# Terminal 1
cd api-gateway && npm start

# Terminal 2
cd services/auth-service && npm start

# Terminal 3
cd services/course-service && npm start

# Terminal 4
cd services/schedule-service && npm start

# Terminal 5
cd services/enrollment-service && npm start

# Terminal 6
cd services/timetable-service && npm start
```

- [ ] All services started successfully
- [ ] No error messages in console
- [ ] All services are listening on correct ports

---

## Post-Deployment Testing

### Access Application
- [ ] Open http://localhost:3000 in browser
- [ ] Login page displays correctly
- [ ] No console errors (F12)

### Admin Login
- [ ] Login with admin1@training.com / admin123
- [ ] Dashboard loads successfully
- [ ] All menu items visible

### Test Trainer Management
- [ ] Go to Courses section
- [ ] Click "Trainers" button on a course
- [ ] Modal displays with modules and trainers
- [ ] Click "Assign Trainer" on a module
- [ ] Trainer dropdown shows available trainers
- [ ] Select a trainer and click "Assign Trainer"
- [ ] Trainer appears as badge in module
- [ ] Click X on trainer badge to remove
- [ ] Confirm removal dialog appears
- [ ] Trainer is removed successfully

### Test Student Enrollment
- [ ] Go to Enrollments section
- [ ] Select a course from dropdown
- [ ] Enrolled students display in table
- [ ] Student details show correctly
- [ ] Click "Remove" button on a student
- [ ] Confirm removal dialog appears
- [ ] Student is removed successfully
- [ ] Course selection still works after removal

### Test Other Features
- [ ] Dashboard statistics display
- [ ] Trainers section shows all trainers
- [ ] Students section shows all students
- [ ] Courses section shows all courses
- [ ] Schedule section works
- [ ] Add Trainer button works
- [ ] Add Student button works
- [ ] Add Course button works
- [ ] Bulk Upload button works
- [ ] Logout button works

---

## Database Verification

### Check Tables
```sql
SHOW TABLES;
```
- [ ] `users` table exists
- [ ] `courses` table exists
- [ ] `modules` table exists
- [ ] `module_trainers` table exists ⭐ NEW
- [ ] `enrollments` table exists
- [ ] `weekly_schedules` table exists
- [ ] `time_slots` table exists

### Check Data
```sql
SELECT COUNT(*) FROM module_trainers;
```
- [ ] Should return 9 (sample data)

```sql
SELECT COUNT(*) FROM users WHERE role = 'trainer';
```
- [ ] Should return 3 trainers

```sql
SELECT COUNT(*) FROM users WHERE role = 'student';
```
- [ ] Should return 3 students

### Check Indexes
```sql
SHOW INDEXES FROM module_trainers;
```
- [ ] `idx_module_trainers_module_id` exists
- [ ] `idx_module_trainers_trainer_id` exists

---

## API Testing

### Test Trainer Assignment Endpoint
```bash
curl -X POST http://localhost:3000/api/courses/1/modules/1/assign-trainer \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{"trainerId": 2}'
```
- [ ] Returns 201 status
- [ ] Returns success message

### Test Get Trainers Endpoint
```bash
curl http://localhost:3000/api/courses/1/modules/1/trainers
```
- [ ] Returns 200 status
- [ ] Returns list of trainers

### Test Remove Trainer Endpoint
```bash
curl -X DELETE http://localhost:3000/api/courses/1/modules/1/trainers/2 \
  -H "Authorization: Bearer {token}"
```
- [ ] Returns 200 status
- [ ] Returns success message

---

## Performance Testing

### Load Testing
- [ ] Application loads within 2 seconds
- [ ] Dashboard loads within 1 second
- [ ] Trainer assignment modal opens quickly
- [ ] Student enrollment list loads quickly
- [ ] No UI freezing or lag

### Memory Usage
- [ ] Node processes use reasonable memory
- [ ] No memory leaks after extended use
- [ ] Browser memory usage is acceptable

---

## Security Testing

### Authentication
- [ ] Cannot access admin dashboard without login
- [ ] Cannot access admin endpoints without token
- [ ] Invalid token is rejected
- [ ] Expired token is rejected

### Authorization
- [ ] Non-admin users cannot assign trainers
- [ ] Non-admin users cannot remove trainers
- [ ] Non-admin users cannot modify enrollments

### Input Validation
- [ ] Invalid trainer ID is rejected
- [ ] Invalid module ID is rejected
- [ ] Invalid course ID is rejected
- [ ] Empty fields are rejected

---

## Browser Compatibility

- [ ] Chrome/Chromium latest version
- [ ] Firefox latest version
- [ ] Safari latest version
- [ ] Edge latest version
- [ ] Mobile browsers (iOS Safari, Chrome Mobile)

---

## Responsive Design

- [ ] Desktop (1920x1080) - works correctly
- [ ] Tablet (768x1024) - works correctly
- [ ] Mobile (375x667) - works correctly
- [ ] All buttons are clickable on mobile
- [ ] All text is readable on mobile
- [ ] No horizontal scrolling on mobile

---

## Documentation

- [ ] IMPLEMENTATION_GUIDE.md is complete
- [ ] ADMIN_QUICK_START.md is complete
- [ ] CHANGES_SUMMARY.md is complete
- [ ] FEATURE_SUMMARY.txt is complete
- [ ] README.md is updated
- [ ] All links in documentation are valid

---

## Backup & Recovery

- [ ] Database backup created before deployment
- [ ] Backup file location documented
- [ ] Recovery procedure documented
- [ ] Rollback plan documented

---

## Production Readiness

### Security
- [ ] Change default admin password
- [ ] Use strong JWT secret
- [ ] Enable HTTPS in production
- [ ] Set up firewall rules
- [ ] Enable rate limiting

### Monitoring
- [ ] Set up error logging
- [ ] Set up performance monitoring
- [ ] Set up database monitoring
- [ ] Set up uptime monitoring

### Maintenance
- [ ] Document backup schedule
- [ ] Document update procedure
- [ ] Document troubleshooting steps
- [ ] Create runbook for operations team

---

## Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Developer | | | |
| QA | | | |
| DevOps | | | |
| Manager | | | |

---

## Notes

```
_____________________________________________________________________________
_____________________________________________________________________________
_____________________________________________________________________________
_____________________________________________________________________________
```

---

## Post-Deployment Monitoring

### First 24 Hours
- [ ] Monitor error logs
- [ ] Monitor performance metrics
- [ ] Monitor user feedback
- [ ] Check database growth
- [ ] Verify backups are working

### First Week
- [ ] Review usage statistics
- [ ] Check for any issues reported
- [ ] Verify all features working
- [ ] Monitor system stability
- [ ] Collect user feedback

### Ongoing
- [ ] Daily error log review
- [ ] Weekly performance review
- [ ] Monthly security audit
- [ ] Quarterly backup verification

---

## Rollback Plan

If issues occur after deployment:

1. **Stop Services**
   ```bash
   npm run stop-all
   ```

2. **Restore Database**
   ```bash
   mysql -u root -p training_institute < backup.sql
   ```

3. **Revert Code**
   ```bash
   git revert HEAD
   npm install
   ```

4. **Restart Services**
   ```bash
   npm run start-all
   ```

5. **Verify**
   - [ ] All services running
   - [ ] Database restored
   - [ ] Application accessible
   - [ ] All features working

---

## Contact Information

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Support Lead | | | |
| Database Admin | | | |
| System Admin | | | |
| Project Manager | | | |

---

**Deployment Date**: _______________

**Deployed By**: _______________

**Approved By**: _______________

---

## Completion Status

- [ ] All checklist items completed
- [ ] All tests passed
- [ ] Documentation complete
- [ ] Team trained
- [ ] Ready for production

**Status**: ✅ READY FOR PRODUCTION

---
