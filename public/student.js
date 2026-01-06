// Student Portal JavaScript
class StudentPortal {
    constructor() {
        this.apiBase = '/api';
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user') || 'null');
        
        this.init();
    }
    
    init() {
        this.checkAuth();
        this.bindEvents();
        this.loadStudentData();
    }
    
    checkAuth() {
        if (!this.token || !this.user || this.user.role !== 'student') {
            window.location.href = '/';
            return;
        }
        
        // Ensure userId is set (could be 'id', 'userId', or other property)
        if (!this.user.userId) {
            if (this.user.id) {
                this.user.userId = this.user.id;
            } else {
                // Try to extract from token or use first available numeric ID
                console.warn('No userId found in user object, checking alternatives...');
                for (let key in this.user) {
                    if (typeof this.user[key] === 'number' && key !== 'role') {
                        this.user.userId = this.user[key];
                        break;
                    }
                }
            }
        }
        
        console.log('Student user object:', this.user);
        console.log('Using userId:', this.user.userId);
        document.getElementById('studentName').textContent = `${this.user.firstName} ${this.user.lastName}`;
    }
    
    bindEvents() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => this.showSection(e.target.closest('.nav-item').dataset.section));
        });
        
        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        
        // Timetable controls
        document.getElementById('weekSelect')?.addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadTimetable(e.target.value);
            }
        });
        
        document.getElementById('refreshTimetableBtn')?.addEventListener('click', () => {
            this.loadTimetable();
        });
        
        // Profile edit
        document.getElementById('editProfileBtn')?.addEventListener('click', () => this.showEditProfileModal());
        document.getElementById('changePasswordBtn')?.addEventListener('click', () => this.showChangePasswordModal());
        document.getElementById('cancelEditBtn')?.addEventListener('click', () => this.closeModal());
        document.getElementById('modalOverlay')?.addEventListener('click', (e) => {
            if (e.target === document.getElementById('modalOverlay')) {
                this.closeModal();
            }
        });
        
        // Profile form - bind with proper context
        const editForm = document.getElementById('editProfileForm');
        if (editForm) {
            console.log('Binding editProfileForm submit event');
            editForm.addEventListener('submit', (e) => {
                console.log('Edit profile form submitted');
                this.handleEditProfile(e);
            });
        } else {
            console.warn('editProfileForm not found');
        }
        
        const changeForm = document.getElementById('changePasswordForm');
        if (changeForm) {
            console.log('Binding changePasswordForm submit event');
            changeForm.addEventListener('submit', (e) => {
                console.log('Change password form submitted');
                this.handleChangePassword(e);
            });
        } else {
            console.warn('changePasswordForm not found');
        }
        
        document.getElementById('cancelChangePwdBtn')?.addEventListener('click', () => this.closeModal());
    }
    
    showSection(sectionName) {
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.style.display = 'none';
        });
        
        // Remove active class from all nav items
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        
        // Show selected section
        document.getElementById(`${sectionName}-section`).style.display = 'block';
        
        // Add active class to selected nav item
        document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');
        
        // Load section data
        this.loadSectionData(sectionName);
    }
    
    async loadSectionData(sectionName) {
        switch (sectionName) {
            case 'timetable':
                await this.loadTimetable();
                break;
            case 'courses':
                await this.loadStudentCourses();
                break;
            case 'profile':
                await this.loadProfile();
                break;
        }
    }
    
    async loadStudentData() {
        // Load available weeks for timetable
        await this.loadAvailableWeeks();
        
        // Load initial data
        await this.loadTimetable();
        await this.loadStudentCourses();
        await this.loadProfile();

        // Auto-refresh timetable every 2 minutes
        if (!this._timetableInterval) {
            this._timetableInterval = setInterval(() => {
                const select = document.getElementById('weekSelect');
                const weekId = select && select.value ? select.value : null;
                this.loadTimetable(weekId);
            }, 120000);
        }
    }
    
    async loadAvailableWeeks() {
        try {
            const response = await this.apiCall(`/timetable/student/${this.user.userId}/weeks`);
            if (response.success) {
                this.populateWeekSelect(response.data.weeks);
            }
        } catch (error) {
            console.error('Error loading available weeks:', error);
        }
    }
    
    populateWeekSelect(weeks) {
        const select = document.getElementById('weekSelect');
        select.innerHTML = '<option value="">Current Week</option>';
        
        weeks.forEach(week => {
            const option = document.createElement('option');
            option.value = week.id;
            option.textContent = `${new Date(week.weekStartDate).toLocaleDateString()} - ${new Date(week.weekEndDate).toLocaleDateString()}`;
            select.appendChild(option);
        });
    }
    
    async loadTimetable(weekId = null) {
        try {
            this.showLoading(true);
            
            const url = weekId ? 
                `/timetable/student/${this.user.userId}?weekId=${weekId}` : 
                `/timetable/student/${this.user.userId}`;
                
            const response = await this.apiCall(url);
            
            if (response.success) {
                this.renderTimetable(response.data);
            } else {
                this.showTimetableError(response.error);
            }
        } catch (error) {
            console.error('Error loading timetable:', error);
            this.showTimetableError('Failed to load timetable');
        } finally {
            this.showLoading(false);
        }
    }
    
    renderTimetable(data) {
        const content = document.getElementById('timetableContent');
        
        if (!data.timetable.weekInfo) {
            content.innerHTML = `
                <div class="alert alert-info">
                    <i class="fas fa-info-circle"></i>
                    ${data.message || 'No schedule available for this week.'}
                </div>
            `;
            return;
        }
        
        const { weekInfo, classes, summary } = data.timetable;
        
        // Create timetable HTML
        const timetableHtml = `
            <div class="timetable-header">
                <h3>Week of ${new Date(weekInfo.weekStartDate).toLocaleDateString()}</h3>
                <p class="text-muted">
                    ${new Date(weekInfo.weekStartDate).toLocaleDateString()} - ${new Date(weekInfo.weekEndDate).toLocaleDateString()}
                </p>
            </div>
            
            <div class="timetable-summary">
                <div class="summary-card">
                    <i class="fas fa-calendar-check"></i>
                    <span>${summary.totalClasses} Classes This Week</span>
                </div>
                ${summary.courseSummary.map(course => `
                    <div class="summary-card">
                        <i class="fas fa-book"></i>
                        <span>${course.totalClasses} classes in ${course.courseName}</span>
                    </div>
                `).join('')}
            </div>
            
            <div class="table-responsive">
                <table class="timetable">
                    <thead>
                        <tr>
                            <th class="time-header">Time</th>
                            <th>Monday</th>
                            <th>Tuesday</th>
                            <th>Wednesday</th>
                            <th>Thursday</th>
                            <th>Friday</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td class="time-header">8:00 - 11:00 AM</td>
                            ${this.renderTimeSlot(classes.monday, 'morning')}
                            ${this.renderTimeSlot(classes.tuesday, 'morning')}
                            ${this.renderTimeSlot(classes.wednesday, 'morning')}
                            ${this.renderTimeSlot(classes.thursday, 'morning')}
                            ${this.renderTimeSlot(classes.friday, 'morning')}
                        </tr>
                        <tr>
                            <td class="time-header">11:00 AM - 2:00 PM</td>
                            ${this.renderTimeSlot(classes.monday, 'late_morning')}
                            ${this.renderTimeSlot(classes.tuesday, 'late_morning')}
                            ${this.renderTimeSlot(classes.wednesday, 'late_morning')}
                            ${this.renderTimeSlot(classes.thursday, 'late_morning')}
                            ${this.renderTimeSlot(classes.friday, 'late_morning')}
                        </tr>
                        <tr>
                            <td class="time-header">2:00 - 5:00 PM</td>
                            ${this.renderTimeSlot(classes.monday, 'afternoon')}
                            ${this.renderTimeSlot(classes.tuesday, 'afternoon')}
                            ${this.renderTimeSlot(classes.wednesday, 'afternoon')}
                            ${this.renderTimeSlot(classes.thursday, 'afternoon')}
                            ${this.renderTimeSlot(classes.friday, 'afternoon')}
                        </tr>
                        <tr>
                            <td class="time-header">5:00 - 8:00 PM</td>
                            ${this.renderTimeSlot(classes.monday, 'evening')}
                            ${this.renderTimeSlot(classes.tuesday, 'evening')}
                            ${this.renderTimeSlot(classes.wednesday, 'evening')}
                            ${this.renderTimeSlot(classes.thursday, 'evening')}
                            ${this.renderTimeSlot(classes.friday, 'evening')}
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
        
        content.innerHTML = timetableHtml;
    }
    
    renderTimeSlot(dayClasses, timeSlot) {
        const classItem = dayClasses.find(cls => cls.timeSlot === timeSlot);
        
        if (classItem) {
            return `
                <td>
                    <div class="class-slot allocated">
                        <div class="module-name">${classItem.module.name}</div>
                        <div class="course-name">${classItem.course.name}</div>
                        <div class="trainer-name">${classItem.trainer.firstName} ${classItem.trainer.lastName}</div>
                        <div class="time">${classItem.startTime} - ${classItem.endTime}</div>
                    </div>
                </td>
            `;
        } else {
            return '<td><div class="class-slot">Free</div></td>';
        }
    }
    
    showTimetableError(message) {
        const content = document.getElementById('timetableContent');
        content.innerHTML = `
            <div class="alert alert-error">
                <i class="fas fa-exclamation-triangle"></i>
                ${message}
            </div>
        `;
    }
    
    async loadStudentCourses() {
        try {
            console.log('Loading student courses for user ID:', this.user.userId);
            
            if (!this.user.userId) {
                throw new Error('User ID is not available');
            }
            
            // Fetch enrollments with courses - correct endpoint
            const endpoint = `/enrollments/student/${this.user.userId}/courses`;
            console.log('Fetching from /api' + endpoint);
            const enrollRes = await fetch(`${this.apiBase}${endpoint}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            
            console.log('Enrollments response status:', enrollRes.status);
            const enrollData = await enrollRes.json();
            console.log('Enrollments data:', enrollData);
            
            if (!enrollRes.ok) {
                throw new Error(`Failed to load enrollments: ${enrollData.error || enrollRes.statusText}`);
            }
            
            if (!enrollData.enrollments || enrollData.enrollments.length === 0) {
                console.log('No enrollments found');
                this.renderStudentCourses({ enrollments: [] });
                return;
            }
            
            console.log('Final enrollments with courses:', enrollData.enrollments);
            this.renderStudentCourses(enrollData);
            
        } catch (error) {
            console.error('Error loading student courses:', error);
            const grid = document.getElementById('studentCoursesGrid');
            if (grid) {
                grid.innerHTML = `
                    <div class="alert alert-error">
                        <i class="fas fa-exclamation-triangle"></i>
                        Error loading courses: ${error.message}
                    </div>
                `;
            }
        }
    }
    
    renderStudentCourses(data) {
        const grid = document.getElementById('studentCoursesGrid');
        
        if (data.enrollments.length === 0) {
            grid.innerHTML = `
                <div class="alert alert-info">
                    <i class="fas fa-info-circle"></i>
                    You are not enrolled in any courses yet. Contact your administrator to get enrolled.
                </div>
            `;
            return;
        }
        
        grid.innerHTML = data.enrollments.map(enrollment => `
            <div class="course-card" data-course-id="${enrollment.course.id}">
                <div class="course-card-header">
                    <h3>${enrollment.course.name}</h3>
                    <span class="badge badge-${enrollment.status === 'active' ? 'success' : 'secondary'}">
                        ${enrollment.status}
                    </span>
                </div>
                <p class="course-description">${enrollment.course.description || 'No description available'}</p>
                <div class="course-info">
                    <div class="info-item">
                        <i class="fas fa-calendar"></i>
                        <span><strong>Duration:</strong> ${enrollment.course.durationWeeks || 'N/A'} weeks</span>
                    </div>
                    <div class="info-item">
                        <i class="fas fa-book"></i>
                        <span><strong>Modules:</strong> ${enrollment.course.moduleCount || 0}</span>
                    </div>
                    <div class="info-item">
                        <i class="fas fa-check-circle"></i>
                        <span><strong>Enrolled:</strong> ${new Date(enrollment.enrolledAt).toLocaleDateString()}</span>
                    </div>
                </div>
                <button class="btn btn-primary btn-sm view-course-details-btn" data-course-id="${enrollment.course.id}">
                    <i class="fas fa-arrow-right"></i> View Details
                </button>
            </div>
        `).join('');
        
        // Add event listeners for view details buttons
        document.querySelectorAll('.view-course-details-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const courseId = e.currentTarget.dataset.courseId;
                this.showCourseDetails(courseId);
            });
        });
    }
    
    async showCourseDetails(courseId) {
        try {
            console.log('Loading course details for ID:', courseId);
            
            // Show loading modal
            this.showCourseModal('Course Details', `
                <div style="text-align: center; padding: 20px;">
                    <i class="fas fa-spinner fa-spin"></i> Loading course details...
                </div>
            `);
            
            // Fetch course details
            const courseRes = await fetch(`${this.apiBase}/courses/${courseId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const courseData = await courseRes.json();
            console.log('Course data:', courseData);
            
            if (!courseRes.ok || !courseData.course) {
                this.showNotification('Failed to load course details', 'error');
                return;
            }
            
            const course = courseData.course;
            
            // Fetch course modules
            const modulesRes = await fetch(`${this.apiBase}/courses/${courseId}/modules`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const modulesData = await modulesRes.json();
            console.log('Modules data:', modulesData);
            
            let modules = [];
            if (modulesRes.ok && modulesData.modules) {
                // For each module, fetch trainers
                for (const module of modulesData.modules) {
                    try {
                        const trainersRes = await fetch(`${this.apiBase}/courses/${courseId}/modules/${module.id}/trainers`, {
                            headers: {
                                'Authorization': `Bearer ${this.token}`,
                                'Content-Type': 'application/json',
                            }
                        });
                        const trainersData = await trainersRes.json();
                        
                        modules.push({
                            ...module,
                            trainers: trainersData.trainers || []
                        });
                    } catch (err) {
                        console.error('Error fetching trainers for module:', err);
                        modules.push({
                            ...module,
                            trainers: []
                        });
                    }
                }
            }
            
            console.log('Modules with trainers:', modules);
            
            // Build modules HTML
            const modulesHtml = modules.length > 0
                ? modules.map(m => `
                    <div class="module-card">
                        <div class="module-header">
                            <h5>${m.name}</h5>
                            <span class="module-duration"><i class="fas fa-clock"></i> ${m.durationHours || 'N/A'} hours</span>
                        </div>
                        <p class="module-description">${m.description || 'No description'}</p>
                        <div class="trainers-section">
                            <strong>Assigned Trainers:</strong>
                            <div class="trainers-list">
                                ${m.trainers && m.trainers.length > 0
                                    ? m.trainers.map(t => `
                                        <div class="trainer-badge">
                                            <i class="fas fa-user-tie"></i>
                                            ${t.firstName} ${t.lastName}
                                        </div>
                                    `).join('')
                                    : '<p class="text-muted">No trainers assigned</p>'
                                }
                            </div>
                        </div>
                    </div>
                `).join('')
                : '<p class="text-muted"><i class="fas fa-info-circle"></i> No modules in this course</p>';
            
            // Show course details modal
            this.showCourseModal(`${course.name} - Course Details`, `
                <div class="course-details-modal">
                    <div class="course-header-section">
                        <h4><i class="fas fa-book"></i> Course Information</h4>
                        <div class="course-meta-info">
                            <div class="meta-item">
                                <label>Course Name</label>
                                <p>${course.name}</p>
                            </div>
                            <div class="meta-item">
                                <label>Duration</label>
                                <p>${course.durationWeeks || 'N/A'} weeks</p>
                            </div>
                            <div class="meta-item">
                                <label>Description</label>
                                <p>${course.description || 'No description'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="modules-section">
                        <h4><i class="fas fa-list"></i> Course Modules (${modules.length})</h4>
                        <div class="modules-container">
                            ${modulesHtml}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="courseCloseBtn">Close</button>
                    </div>
                </div>
            `);
            
            // Add close button listener
            document.getElementById('courseCloseBtn').addEventListener('click', () => this.closeCourseModal());
            
        } catch (error) {
            console.error('Error loading course details:', error);
            this.showNotification('Error: ' + error.message, 'error');
        }
    }
    
    showCourseModal(title, content) {
        const modal = document.getElementById('courseModal');
        if (!modal) {
            // Create modal if it doesn't exist
            const modalHtml = `
                <div id="courseModalOverlay" class="modal-overlay" style="display: none;">
                    <div class="modal" id="courseModal">
                        <div class="modal-header">
                            <h3 id="courseModalTitle">Modal Title</h3>
                            <button class="modal-close" id="courseModalClose">&times;</button>
                        </div>
                        <div class="modal-body" id="courseModalBody">
                            <!-- Modal content will be inserted here -->
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            
            // Bind close button
            document.getElementById('courseModalClose').addEventListener('click', () => this.closeCourseModal());
            document.getElementById('courseModalOverlay').addEventListener('click', (e) => {
                if (e.target === document.getElementById('courseModalOverlay')) {
                    this.closeCourseModal();
                }
            });
        }
        
        document.getElementById('courseModalTitle').textContent = title;
        document.getElementById('courseModalBody').innerHTML = content;
        document.getElementById('courseModalOverlay').style.display = 'flex';
    }
    
    closeCourseModal() {
        const overlay = document.getElementById('courseModalOverlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    }
    
    async loadProfile() {
        try {
            // First try to load from API
            const response = await this.apiCall('/users/profile');
            if (response.success) {
                this.renderProfile(response.data.user);
                return;
            }
        } catch (error) {
            console.error('Error loading profile from API:', error);
        }
        
        // Fallback: Load from localStorage
        try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            if (user && user.firstName) {
                console.log('Loading profile from localStorage:', user);
                this.renderProfile(user);
            }
        } catch (error) {
            console.error('Error loading profile from localStorage:', error);
        }
    }
    
    renderProfile(user) {
        console.log('Rendering profile with user data:', user);
        const content = document.getElementById('profileContent');
        
        if (!content) {
            console.error('profileContent element not found');
            return;
        }
        
        // Ensure we have valid data
        const firstName = user.firstName || 'N/A';
        const lastName = user.lastName || 'N/A';
        const email = user.email || 'N/A';
        const phone = user.phone || 'Not provided';
        const address = user.address || 'Not provided';
        const createdAt = user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A';
        
        content.innerHTML = `
            <div class="profile-info">
                <div class="profile-avatar">
                    <i class="fas fa-user-circle"></i>
                </div>
                <div class="profile-details">
                    <h3>${firstName} ${lastName}</h3>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Phone:</strong> ${phone}</p>
                    <p><strong>Address:</strong> ${address}</p>
                    <p><strong>Member since:</strong> ${createdAt}</p>
                </div>
            </div>
        `;
        console.log('Profile rendered successfully');
    }
    
    showEditProfileModal() {
        console.log('Opening edit profile modal');
        
        // Try to load from API first
        this.apiCall('/users/profile').then(response => {
            if (response.success) {
                const user = response.data.user;
                this.populateEditForm(user);
                return;
            }
            // If API fails, try localStorage
            this.loadEditFormFromLocalStorage();
        }).catch(error => {
            console.error('API call failed, trying localStorage:', error);
            this.loadEditFormFromLocalStorage();
        });
    }
    
    loadEditFormFromLocalStorage() {
        console.log('Loading edit form from localStorage');
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user && user.firstName) {
            this.populateEditForm(user);
        } else {
            console.error('No user data found in localStorage');
        }
    }
    
    populateEditForm(user) {
        console.log('Populating edit form with user data:', user);
        document.getElementById('editFirstName').value = user.firstName || '';
        document.getElementById('editLastName').value = user.lastName || '';
        document.getElementById('editPhone').value = user.phone || '';
        document.getElementById('editAddress').value = user.address || '';
        
        document.getElementById('modalTitle').textContent = 'Edit Profile';
        document.getElementById('editProfileForm').style.display = 'block';
        const changeForm = document.getElementById('changePasswordForm');
        if (changeForm) changeForm.style.display = 'none';
        document.getElementById('modalOverlay').style.display = 'flex';
        console.log('Edit form populated and modal opened');
    }

    showChangePasswordModal() {
        document.getElementById('modalTitle').textContent = 'Change Password';
        document.getElementById('editProfileForm').style.display = 'none';
        const changeForm = document.getElementById('changePasswordForm');
        if (changeForm) {
            changeForm.reset();
            changeForm.style.display = 'block';
        }
        document.getElementById('modalOverlay').style.display = 'flex';
    }
    
    async handleEditProfile(e) {
        e.preventDefault();
        
        try {
            console.log('Starting profile update...');
            this.showLoading(true);
            
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData);
            console.log('Form data:', data);
            
            // Update localStorage with new profile data
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            const existing = this.user || {};
            user.firstName = data.firstName;
            user.lastName = data.lastName;
            user.phone = data.phone;
            user.address = data.address;
            // Preserve identifiers and role to keep app state consistent
            user.userId = user.userId || existing.userId || user.id || existing.id;
            if (!user.id && existing.id) user.id = existing.id;
            if (!user.role && existing.role) user.role = existing.role;
            localStorage.setItem('user', JSON.stringify(user));
            console.log('Updated localStorage:', user);
            // Update in-memory user and header immediately so UI reflects changes
            this.user = user;
            const nameEl = document.getElementById('studentName');
            if (nameEl) {
                nameEl.textContent = `${user.firstName || ''} ${user.lastName || ''}`.trim();
            }
            
            // Try to update via API with shorter timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            
            try {
                const response = await fetch(`${this.apiBase}/users/profile`, {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(data),
                    signal: controller.signal
                });
                
                clearTimeout(timeoutId);
                console.log('Profile update response status:', response.status);
                
                const responseData = await response.json();
                console.log('Profile update response data:', responseData);
                
                if (response.ok) {
                    this.showNotification('Profile updated successfully!', 'success');
                    this.closeModal();
                    // Render from freshly updated local user to avoid stale API cache
                    this.renderProfile(user);
                } else {
                    // Even if API fails, we updated localStorage, so show success
                    this.showNotification('Profile updated (local)', 'success');
                    this.closeModal();
                    this.renderProfile(user);
                }
            } catch (fetchError) {
                clearTimeout(timeoutId);
                console.log('API call failed, but profile was updated locally');
                // API failed, but we already updated localStorage
                this.showNotification('Profile updated (local)', 'success');
                this.closeModal();
                this.renderProfile(user);
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            this.showNotification('Error: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async handleChangePassword(e) {
        e.preventDefault();
        try {
            this.showLoading(true);
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData);
            if (data.newPassword !== data.confirmPassword) {
                this.showNotification('New password and confirmation do not match', 'error');
                return;
            }
            const response = await this.apiCall('/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                    currentPassword: data.currentPassword,
                    newPassword: data.newPassword
                })
            });
            if (response.success) {
                this.showNotification('Password updated successfully', 'success');
                this.closeModal();
            } else {
                this.showNotification(response.error || 'Failed to update password', 'error');
            }
        } catch (error) {
            console.error('Error changing password:', error);
            this.showNotification('Failed to update password', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    closeModal() {
        console.log('Closing modal');
        const modal = document.getElementById('modalOverlay');
        if (modal) {
            modal.style.display = 'none';
            console.log('Modal closed successfully');
        } else {
            console.error('modalOverlay element not found');
        }
    }
    
    // API call helper
    async apiCall(endpoint, options = {}) {
        const defaultOptions = {
            headers: {
                'Authorization': `Bearer ${this.token}`,
                'Content-Type': 'application/json',
            }
        };
        
        const response = await fetch(`${this.apiBase}${endpoint}`, { ...defaultOptions, ...options });
        const data = await response.json();
        
        return {
            success: response.ok,
            data: data,
            error: response.ok ? null : data.error
        };
    }
    
    showLoading(show) {
        document.getElementById('loading').style.display = show ? 'flex' : 'none';
    }
    
    showNotification(message, type = 'info') {
        console.log(`Showing notification: ${message} (${type})`);
        const notification = document.getElementById('notification');
        if (!notification) {
            console.error('notification element not found');
            return;
        }
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.add('show');
        console.log('Notification displayed');
        
        setTimeout(() => {
            notification.classList.remove('show');
            console.log('Notification hidden');
        }, 5000);
    }
    
    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    }
}

// Initialize student portal
let studentPortal;
document.addEventListener('DOMContentLoaded', () => {
    studentPortal = new StudentPortal();
});
