# CSP Error Fix - Content Security Policy

## Problem

The browser console showed a CSP (Content Security Policy) error:
```
Refused to execute inline event handler because it violates the following Content Security Policy directive: "script-src 'self'"
```

This error occurred because the code was using inline `onclick` handlers in HTML, which are not allowed by the CSP policy.

## Solution

Replaced all inline `onclick` handlers with proper event listeners using JavaScript.

### What Changed

**Before (Inline onclick - NOT ALLOWED):**
```html
<button onclick="adminDashboard.showEnrollStudentModal(${student.id})">Enroll</button>
```

**After (Event Listener - ALLOWED):**
```html
<button class="enroll-student-btn" data-student-id="${student.id}">Enroll</button>
```

```javascript
document.querySelectorAll('.enroll-student-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const studentId = e.currentTarget.dataset.studentId;
        this.showEnrollStudentModal(studentId);
    });
});
```

## Files Modified

### public/admin.js
- Updated `renderStudentsTable()` method
- Removed inline `onclick` handlers from student table buttons
- Added event listeners for "Enroll" and "View" buttons
- Updated `showEnrollStudentModal()` to use event listeners for modal buttons

## How It Works

1. **Data Attributes**: Store the ID in `data-student-id` attribute
2. **CSS Classes**: Use unique CSS classes to identify buttons
3. **Event Listeners**: Add click listeners that read the data attribute
4. **Callback**: Execute the appropriate function with the extracted ID

## Benefits

✅ **Security**: Complies with Content Security Policy
✅ **Performance**: Event listeners are more efficient than inline handlers
✅ **Maintainability**: Easier to debug and modify
✅ **Best Practice**: Follows modern JavaScript standards

## Testing

### Test Enrollment Button
1. Go to Admin Dashboard → Students
2. Click the "Enroll" button on any student
3. Modal should appear without CSP errors
4. Check browser console - no errors should appear

### Verify No CSP Errors
1. Open Developer Tools (F12)
2. Go to Console tab
3. Click Enroll button
4. Verify no red error messages appear

## CSP Policy

The application uses a strict CSP policy:
```
script-src 'self'
```

This means:
- ✅ Inline scripts in `<script>` tags are allowed
- ✅ External scripts from same domain are allowed
- ❌ Inline event handlers (onclick, onload, etc.) are NOT allowed
- ❌ Eval and similar dynamic code execution is NOT allowed

## Other Inline Handlers

The following inline handlers still exist in the code and should be fixed in future updates:
- Course card buttons (viewCourseModules, manageCourseTrainers, enrollStudentsInCourse)
- Schedule buttons (viewSchedule)
- Trainer management buttons (assignTrainerToModule, removeTrainerFromModule)
- Form cancel buttons
- Enrollment removal buttons

These can be fixed using the same pattern as the student table.

## Implementation Pattern

To fix other inline handlers, follow this pattern:

1. **Add CSS class and data attribute to button:**
```html
<button class="my-action-btn" data-id="${id}">Action</button>
```

2. **Add event listener in the render function:**
```javascript
document.querySelectorAll('.my-action-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        this.myActionFunction(id);
    });
});
```

## References

- [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [MDN: addEventListener](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [Best Practices: Inline vs Event Listeners](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Events)

## Status

✅ **FIXED** - Student enrollment button now works without CSP errors

---

**Last Updated**: October 18, 2025
