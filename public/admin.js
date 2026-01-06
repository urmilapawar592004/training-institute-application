// Admin Dashboard JavaScript
class AdminDashboard {
    constructor() {
        this.apiBase = '/api';
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user') || 'null');
        
        this.init();
    }
    
    init() {
        this.checkAuth();
        this.bindEvents();
        this.loadDashboard();
    }
    
    checkAuth() {
        if (!this.token || !this.user || this.user.role !== 'admin') {
            // Clear any invalid tokens and redirect to login
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/';
            return;
        }
        
        // Set admin name in the UI
        document.getElementById('adminName').textContent = `${this.user.firstName} ${this.user.lastName}`;
    }
    
    bindEvents() {
        // Navigation
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => this.showSection(e.target.closest('.menu-item').dataset.section));
        });
        
        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        
        // Buttons
        document.getElementById('addTrainerBtn')?.addEventListener('click', () => this.showAddTrainerModal());
        document.getElementById('addStudentBtn')?.addEventListener('click', () => this.showAddStudentModal());
        document.getElementById('bulkUploadBtn')?.addEventListener('click', () => this.showBulkUploadModal());
        document.getElementById('addCourseBtn')?.addEventListener('click', () => this.showAddCourseModal());
        document.getElementById('createScheduleBtn')?.addEventListener('click', () => this.showCreateScheduleModal());
        document.getElementById('bulkEnrollBtn')?.addEventListener('click', () => this.showBulkEnrollModal());
        
        // Modal events
        document.getElementById('modalClose')?.addEventListener('click', () => this.closeModal());
        document.getElementById('modalOverlay')?.addEventListener('click', (e) => {
            if (e.target === document.getElementById('modalOverlay')) {
                this.closeModal();
            }
        });
        
        // Global delegated event listener for all modal close/cancel buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-close-btn') || 
                (e.target.textContent.trim() === 'Cancel' && e.target.classList.contains('btn-secondary')) ||
                (e.target.textContent.trim() === 'Close' && e.target.classList.contains('btn-secondary'))) {
                this.closeModal();
            }
        });
    }
    
    showSection(sectionName) {
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.style.display = 'none';
        });
        
        // Remove active class from all menu items
        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.remove('active');
        });
        
        // Show selected section
        document.getElementById(`${sectionName}-section`).style.display = 'block';
        
        // Add active class to selected menu item
        document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');
        
        // Update page title
        document.getElementById('pageTitle').textContent = this.getSectionTitle(sectionName);
        
        // Load section data
        this.loadSectionData(sectionName);
    }
    
    getSectionTitle(sectionName) {
        const titles = {
            dashboard: 'Dashboard',
            trainers: 'Trainers',
            students: 'Students',
            courses: 'Courses',
            schedule: 'Schedule',
            enrollments: 'Enrollments'
        };
        return titles[sectionName] || 'Dashboard';
    }
    
    async loadSectionData(sectionName) {
        switch (sectionName) {
            case 'dashboard':
                await this.loadDashboard();
                break;
            case 'trainers':
                await this.loadTrainers();
                break;
            case 'students':
                await this.loadStudents();
                break;
            case 'courses':
                await this.loadCourses();
                break;
            case 'schedule':
                await this.loadSchedules();
                break;
            case 'enrollments':
                await this.loadEnrollments();
                break;
        }
    }
    
    async loadDashboard() {
        try {
            const [trainersRes, studentsRes, coursesRes, enrollmentsRes] = await Promise.all([
                this.apiCall('/users/trainers'),
                this.apiCall('/users/students'),
                this.apiCall('/courses'),
                this.apiCall('/enrollments/statistics')
            ]);
            
            if (trainersRes.success) {
                document.getElementById('totalTrainers').textContent = trainersRes.data.trainers.length;
            }
            
            if (studentsRes.success) {
                document.getElementById('totalStudents').textContent = studentsRes.data.students.length;
            }
            
            if (coursesRes.success) {
                document.getElementById('totalCourses').textContent = coursesRes.data.courses.length;
            }
            
            if (enrollmentsRes.success) {
                const activeEnrollments = enrollmentsRes.data.statusStatistics
                    .find(stat => stat.status === 'active')?.count || 0;
                document.getElementById('totalEnrollments').textContent = activeEnrollments;
            }
        } catch (error) {
            console.error('Error loading dashboard:', error);
        }
    }
    
    async loadTrainers() {
        try {
            const response = await this.apiCall('/users/trainers');
            if (response.success) {
                this.renderTrainersTable(response.data.trainers);
            }
        } catch (error) {
            console.error('Error loading trainers:', error);
        }
    }
    
    async loadStudents() {
        try {
            const response = await this.apiCall('/users/students');
            if (response.success) {
                this.renderStudentsTable(response.data.students);
            }
        } catch (error) {
            console.error('Error loading students:', error);
        }
    }
    
    async loadCourses() {
        try {
            const response = await this.apiCall('/courses');
            if (response.success) {
                this.renderCoursesGrid(response.data.courses);
            }
        } catch (error) {
            console.error('Error loading courses:', error);
        }
    }
    
    async loadSchedules() {
        try {
            const response = await this.apiCall('/schedule');
            if (response.success) {
                this.renderSchedules(response.data.schedules);
            }
        } catch (error) {
            console.error('Error loading schedules:', error);
        }
    }
    
    async loadEnrollments() {
        try {
            // Load courses for the dropdown
            const coursesResponse = await this.apiCall('/courses');
            if (coursesResponse.success) {
                this.populateCourseSelect(coursesResponse.data.courses);
            }

            // Add event listener for course selection
            const courseSelect = document.getElementById('courseSelect');
            if (courseSelect) {
                courseSelect.addEventListener('change', (e) => {
                    const courseId = e.target.value;
                    if (courseId) {
                        this.loadCourseEnrollments(courseId);
                    } else {
                        this.renderEnrollments([]);
                    }
                });
            }

            // Add event listener for bulk enroll button
            const bulkEnrollBtn = document.getElementById('bulkEnrollBtn');
            if (bulkEnrollBtn) {
                bulkEnrollBtn.addEventListener('click', () => {
                    this.showBulkEnrollModal();
                });
            }

        } catch (error) {
            console.error('Error loading enrollments:', error);
            this.showNotification('Failed to load enrollment data', 'error');
        }
    }

    async loadCourseEnrollments(courseId) {
        try {
            this.showNotification('Loading enrollments...', 'info');
            
            const response = await this.apiCall(`/enrollments/course/${courseId}`);
            if (response.success) {
                this.renderEnrollments(response.data.enrollments || []);
            } else {
                this.showNotification('Failed to load enrollments', 'error');
                this.renderEnrollments([]);
            }
        } catch (error) {
            console.error('Error loading course enrollments:', error);
            this.showNotification('Failed to load enrollments', 'error');
            this.renderEnrollments([]);
        }
    }

    renderEnrollments(enrollments) {
        const content = document.getElementById('enrollmentsContent');
        
        if (enrollments.length === 0) {
            content.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-user-graduate fa-3x text-muted"></i>
                    <h4>No enrollments found</h4>
                    <p class="text-muted">No students are enrolled in this course yet.</p>
                    <button type="button" class="btn btn-primary" id="emptyStateEnrollBtn">
                        <i class="fas fa-user-plus"></i> Enroll Students
                    </button>
                </div>
            `;
            
            // Add event listener for the empty state button
            document.getElementById('emptyStateEnrollBtn')?.addEventListener('click', () => {
                this.showBulkEnrollModal();
            });
            
            return;
        }

        content.innerHTML = `
            <div class="enrollments-header">
                <h4>Enrolled Students (${enrollments.length})</h4>
                <button type="button" class="btn btn-primary btn-sm" id="addMoreStudentsBtn">
                    <i class="fas fa-user-plus"></i> Add More Students
                </button>
            </div>
            <div class="table-responsive">
                <table class="table" id="enrollmentsTable">
                    <thead>
                        <tr>
                            <th>Student Name</th>
                            <th>Email</th>
                            <th>Enrollment Date</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${enrollments.map(enrollment => `
                            <tr>
                                <td>${enrollment.student.firstName} ${enrollment.student.lastName}</td>
                                <td>${enrollment.student.email}</td>
                                <td>${new Date(enrollment.enrolledAt).toLocaleDateString()}</td>
                                <td>
                                    <span class="badge badge-success">${enrollment.status || 'Active'}</span>
                                </td>
                                <td>
                                    <button class="btn btn-danger btn-sm remove-enrollment-btn" 
                                            data-enrollment-id="${enrollment.id}"
                                            data-student-name="${enrollment.student.firstName} ${enrollment.student.lastName}">
                                        <i class="fas fa-user-minus"></i> Remove
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        // Add event listener for "Add More Students" button
        document.getElementById('addMoreStudentsBtn')?.addEventListener('click', () => {
            this.showBulkEnrollModal();
        });

        // Add event listeners for remove enrollment buttons
        document.querySelectorAll('.remove-enrollment-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const enrollmentId = e.currentTarget.dataset.enrollmentId;
                const studentName = e.currentTarget.dataset.studentName;
                console.log('Remove button clicked:', { enrollmentId, studentName });
                this.removeEnrollment(enrollmentId, studentName);
            });
        });
    }

    async showBulkEnrollModal() {
        try {
            // Get current selected course
            const courseSelect = document.getElementById('courseSelect');
            const selectedCourseId = courseSelect.value;
            
            if (!selectedCourseId) {
                this.showNotification('Please select a course first', 'error');
                return;
            }

            // Load available students (not enrolled in this course)
            const [studentsRes, courseRes] = await Promise.all([
                this.apiCall('/users/students'),
                this.apiCall(`/courses/${selectedCourseId}`)
            ]);

            if (!studentsRes.success) {
                this.showNotification('Failed to load students', 'error');
                return;
            }

            if (!courseRes.success) {
                this.showNotification('Failed to load course details', 'error');
                return;
            }

            const course = courseRes.data.course;
            const allStudents = studentsRes.data.students;

            // Get current enrollments to exclude already enrolled students
            const enrollmentsRes = await this.apiCall(`/enrollments/course/${selectedCourseId}`);
            const enrolledStudentIds = enrollmentsRes.success ? 
                enrollmentsRes.data.enrollments.map(e => e.student.id) : [];

            // Filter available students
            const availableStudents = allStudents.filter(student => 
                !enrolledStudentIds.includes(student.id)
            );

            if (availableStudents.length === 0) {
                this.showNotification('All available students are already enrolled in this course', 'info');
                return;
            }

            this.showModal(`Bulk Enroll Students - ${course.name}`, `
                <div class="bulk-enroll-modal">
                    <div class="course-info">
                        <h4>Course: ${course.name}</h4>
                        <p class="text-muted">${course.description}</p>
                        <p><strong>Available Students:</strong> ${availableStudents.length}</p>
                    </div>
                    
                    <div class="students-selection">
                        <div class="selection-header">
                            <label class="checkbox-label">
                                <input type="checkbox" id="selectAllStudents">
                                <span>Select All Students</span>
                            </label>
                        </div>
                        
                        <div class="students-list" style="max-height: 300px; overflow-y: auto;">
                            ${availableStudents.map(student => `
                                <label class="checkbox-label student-item">
                                    <input type="checkbox" class="student-checkbox" value="${student.id}" 
                                           data-student-name="${student.firstName} ${student.lastName}"
                                           data-student-email="${student.email}">
                                    <div class="student-info">
                                        <strong>${student.firstName} ${student.lastName}</strong>
                                        <br>
                                        <small class="text-muted">${student.email}</small>
                                    </div>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="cancelBulkEnroll">Cancel</button>
                        <button type="button" class="btn btn-primary" id="confirmBulkEnroll">
                            <i class="fas fa-user-plus"></i> Enroll Selected Students
                        </button>
                    </div>
                </div>
            `);

            // Add event listeners for the modal buttons
            document.getElementById('selectAllStudents')?.addEventListener('change', () => {
                this.toggleAllStudents();
            });

            document.getElementById('cancelBulkEnroll')?.addEventListener('click', () => {
                this.closeModal();
            });

            document.getElementById('confirmBulkEnroll')?.addEventListener('click', () => {
                this.processBulkEnrollment(selectedCourseId);
            });

        } catch (error) {
            console.error('Error showing bulk enroll modal:', error);
            this.showNotification('Failed to load enrollment data', 'error');
        }
    }

    toggleAllStudents() {
        const selectAll = document.getElementById('selectAllStudents');
        const studentCheckboxes = document.querySelectorAll('.student-checkbox');
        
        studentCheckboxes.forEach(checkbox => {
            checkbox.checked = selectAll.checked;
        });
    }

    async processBulkEnrollment(courseId) {
        try {
            const selectedStudents = document.querySelectorAll('.student-checkbox:checked');
            
            if (selectedStudents.length === 0) {
                this.showNotification('Please select at least one student', 'error');
                return;
            }

            const studentIds = Array.from(selectedStudents).map(cb => parseInt(cb.value));
            
            this.showNotification(`Enrolling ${studentIds.length} students...`, 'info');

            // Enroll students one by one to handle individual errors
            let successCount = 0;
            let errorCount = 0;
            const errors = [];

            for (const studentId of studentIds) {
                try {
                    const response = await fetch(`${this.apiBase}/enrollments`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${this.token}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ studentId, courseId })
                    });

                    if (response.ok) {
                        successCount++;
                    } else {
                        const data = await response.json();
                        errorCount++;
                        errors.push(data.error || 'Enrollment failed');
                    }
                } catch (error) {
                    errorCount++;
                    errors.push('Network error');
                }
            }

            // Show results
            if (successCount > 0) {
                this.showNotification(
                    `Successfully enrolled ${successCount} student${successCount > 1 ? 's' : ''}` + 
                    (errorCount > 0 ? `. ${errorCount} failed.` : ''), 
                    errorCount > 0 ? 'warning' : 'success'
                );
                this.closeModal();
                await this.loadCourseEnrollments(courseId);
            } else {
                this.showNotification('Failed to enroll any students', 'error');
            }

        } catch (error) {
            console.error('Error processing bulk enrollment:', error);
            this.showNotification('Enrollment failed', 'error');
        }
    }

    async removeEnrollment(enrollmentId, studentName) {
        try {
            console.log('Removing enrollment:', { enrollmentId, studentName });
            
            const confirmed = confirm(`Are you sure you want to remove ${studentName} from this course?`);
            console.log('User confirmed removal:', confirmed);
            
            if (!confirmed) return;

            console.log('Sending DELETE request to:', `${this.apiBase}/enrollments/${enrollmentId}`);
            
            this.showNotification('Removing student from course...', 'info');

            const response = await fetch(`${this.apiBase}/enrollments/${enrollmentId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });

            console.log('Remove response status:', response.status);
            
            const data = await response.json();
            console.log('Remove response data:', data);

            if (response.ok) {
                this.showNotification('Student removed from course successfully', 'success');
                // Refresh the enrollments list
                const courseSelect = document.getElementById('courseSelect');
                if (courseSelect.value) {
                    await this.loadCourseEnrollments(courseSelect.value);
                }
            } else {
                console.error('Remove failed:', data);
                this.showNotification(data.error || 'Failed to remove student', 'error');
            }
        } catch (error) {
            console.error('Error removing enrollment:', error);
            this.showNotification('Failed to remove student: ' + error.message, 'error');
        }
    }

    renderTrainersTable(trainers) {
        const tbody = document.querySelector('#trainersTable tbody');
        tbody.innerHTML = '';
        
        trainers.forEach(trainer => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${trainer.firstName} ${trainer.lastName}</td>
                <td>${trainer.email}</td>
                <td>${trainer.phone || 'N/A'}</td>
                <td>${new Date(trainer.createdAt).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-secondary btn-sm view-trainer-btn" data-trainer-id="${trainer.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-primary btn-sm enroll-trainer-btn" data-trainer-id="${trainer.id}">
                        <i class="fas fa-user-plus"></i> Enroll
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        // Add event listeners for trainer view buttons
        document.querySelectorAll('.view-trainer-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const trainerId = e.currentTarget.dataset.trainerId;
                this.viewTrainer(trainerId);
            });
        });

        // Add event listeners for trainer enroll buttons
        document.querySelectorAll('.enroll-trainer-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const trainerId = e.currentTarget.dataset.trainerId;
                this.showEnrollForTrainerModal(trainerId);
            });
        });
    }
    
    renderStudentsTable(students) {
        const tbody = document.querySelector('#studentsTable tbody');
        tbody.innerHTML = '';
        
        students.forEach(student => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${student.firstName} ${student.lastName}</td>
                <td>${student.email}</td>
                <td>${student.phone || 'N/A'}</td>
                <td>${new Date(student.createdAt).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-primary btn-sm enroll-student-btn" data-student-id="${student.id}">
                        <i class="fas fa-user-plus"></i> Enroll
                    </button>
                    <button class="btn btn-secondary btn-sm view-student-btn" data-student-id="${student.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        // Add event listeners for student table buttons
        document.querySelectorAll('.enroll-student-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const studentId = e.currentTarget.dataset.studentId;
                this.showEnrollStudentModal(studentId);
            });
        });
        
        document.querySelectorAll('.view-student-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const studentId = e.currentTarget.dataset.studentId;
                this.viewStudent(studentId);
            });
        });
    }

    async showEnrollForTrainerModal(trainerId) {
        try {
            // Show ALL active courses to assign the trainer
            const coursesRes = await this.apiCall('/courses');
            if (!coursesRes.success || !coursesRes.data.courses || coursesRes.data.courses.length === 0) {
                this.showNotification('No courses available.', 'error');
                return;
            }

            // Filter to courses that have at least one active module (required for assignment)
            const allCourses = coursesRes.data.courses;
            const coursesWithModules = [];
            for (const c of allCourses) {
                const mods = await this.apiCall(`/courses/${c.id}/modules`);
                if (mods.success && Array.isArray(mods.data.modules) && mods.data.modules.length > 0) {
                    coursesWithModules.push(c);
                }
            }

            if (coursesWithModules.length === 0) {
                this.showNotification('No courses have modules yet. Add modules to a course first.', 'error');
                return;
            }

            const courseOptions = coursesWithModules.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

            this.showModal('Assign Trainer to Course', `
                <form id=\"assignTrainerToCourseForm\">
                    <div class=\"form-group\">
                        <label for=\"assignCourseSelect\">Select Course</label>
                        <select id=\"assignCourseSelect\" required>${courseOptions}</select>
                    </div>
                    <div class=\"form-actions\">
                        <button type=\"button\" class=\"btn btn-secondary\" onclick=\"adminDashboard.closeModal()\">Cancel</button>
                        <button type=\"submit\" class=\"btn btn-primary\"><i class=\"fas fa-chalkboard-teacher\"></i> Assign Trainer</button>
                    </div>
                </form>
            `);

            document.getElementById('assignTrainerToCourseForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const courseId = parseInt(document.getElementById('assignCourseSelect').value, 10);
                if (!courseId) {
                    this.showNotification('Select a course', 'error');
                    return;
                }
                const response = await fetch(`${this.apiBase}/courses/${courseId}/assign-trainer-to-course`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${this.token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ trainerId: parseInt(trainerId, 10) })
                });
                const data = await response.json();
                if (response.ok) {
                    this.showNotification(data.message || 'Trainer assigned to course', 'success');
                    this.closeModal();
                } else {
                    this.showNotification((data && (data.error || data.message)) || 'Failed to assign trainer', 'error');
                }
            });
        } catch (error) {
            console.error('Assign trainer modal error:', error);
            this.showNotification('Failed to load courses', 'error');
        }
    }

    async showEnrollStudentModal(studentId) {
        try {
            console.log('Loading enrollment modal for student:', studentId);
            
            // Show loading message
            this.showModal(`Enroll Student`, `
                <div class="enrollment-modal">
                    <p style="text-align: center; padding: 20px;">
                        <i class="fas fa-spinner fa-spin"></i> Loading data...
                    </p>
                </div>
            `);
            
            // Get student details using direct fetch
            const studentRes = await fetch(`${this.apiBase}/users/students`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const studentData = await studentRes.json();
            console.log('Student data:', studentData);
            
            if (!studentRes.ok || !studentData.students) {
                this.showNotification('Failed to load student details', 'error');
                this.closeModal();
                return;
            }

            // Get all courses using direct fetch
            const coursesRes = await fetch(`${this.apiBase}/courses`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const coursesData = await coursesRes.json();
            console.log('Courses data:', coursesData);
            
            if (!coursesRes.ok) {
                this.showNotification('Failed to load courses', 'error');
                this.closeModal();
                return;
            }

            const student = studentData.students.find(s => s.id == studentId);
            const courses = coursesData.courses || [];
            
            console.log('Found student:', student);
            console.log('Available courses:', courses);

            if (!student) {
                this.showNotification('Student not found', 'error');
                this.closeModal();
                return;
            }

            if (!courses || courses.length === 0) {
                this.showNotification('No courses available in the system', 'error');
                this.closeModal();
                return;
            }

            // Create modal with course selection
            const coursesHtml = courses.map(course => `
                <div class="course-item">
                    <label class="course-checkbox">
                        <input type="radio" 
                               name="courseSelect" 
                               value="${course.id}" 
                               class="course-select">
                        <div class="course-info">
                            <strong>${course.name}</strong>
                            <p>${course.description || 'No description'}</p>
                            <p><strong>Duration:</strong> ${course.durationWeeks || 'N/A'} weeks</p>
                        </div>
                    </label>
                </div>
            `).join('');

            this.showModal(`Enroll ${student.firstName} ${student.lastName} in Course`, `
                <div class="enrollment-modal">
                    <div class="student-info">
                        <h4>${student.firstName} ${student.lastName}</h4>
                        <p><strong>Email:</strong> ${student.email}</p>
                        <p><strong>Phone:</strong> ${student.phone || 'N/A'}</p>
                        <p><strong>Joined:</strong> ${new Date(student.createdAt).toLocaleDateString()}</p>
                    </div>
                    
                    <div class="courses-list">
                        <h5>Select Course to Enroll:</h5>
                        <div class="courses-grid">
                            ${coursesHtml}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="enrollCancelBtn">Cancel</button>
                        <button type="button" class="btn btn-primary" id="enrollConfirmBtn">
                            <i class="fas fa-user-plus"></i> Enroll Student
                        </button>
                    </div>
                </div>
            `);
            
            // Add event listeners instead of inline onclick
            document.getElementById('enrollCancelBtn').addEventListener('click', () => this.closeModal());
            document.getElementById('enrollConfirmBtn').addEventListener('click', () => this.processStudentEnrollmentSingle(studentId));
        } catch (error) {
            console.error('Error loading enrollment data:', error);
            this.showNotification('Error: ' + error.message, 'error');
            this.closeModal();
        }
    }
    
    renderCoursesGrid(courses) {
        const grid = document.getElementById('coursesGrid');
        grid.innerHTML = '';
        
        courses.forEach(course => {
            const card = document.createElement('div');
            card.className = 'course-card';
            card.innerHTML = `
                <h3>${course.name}</h3>
                <p>${course.description || 'No description available'}</p>
                <p><strong>Duration:</strong> ${course.durationWeeks || 'N/A'} weeks</p>
                <div class="course-actions">
                    <button class="btn btn-primary btn-sm view-modules-btn" data-course-id="${course.id}">
                        <i class="fas fa-list"></i> Modules
                    </button>
                    <button class="btn btn-info btn-sm manage-trainers-btn" data-course-id="${course.id}">
                        <i class="fas fa-chalkboard-teacher"></i> Trainers
                    </button>
                    <button class="btn btn-success btn-sm enroll-course-btn" data-course-id="${course.id}">
                        <i class="fas fa-user-plus"></i> Enroll
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });
        
        // Add event listeners for course action buttons
        document.querySelectorAll('.view-modules-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const courseId = e.currentTarget.dataset.courseId;
                this.viewCourseModules(courseId);
            });
        });
        
        document.querySelectorAll('.manage-trainers-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const courseId = e.currentTarget.dataset.courseId;
                this.manageCourseTrainers(courseId);
            });
        });
        
        document.querySelectorAll('.enroll-course-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const courseId = e.currentTarget.dataset.courseId;
                this.enrollStudentsInCourse(courseId);
            });
        });
    }
    
    renderSchedules(schedules) {
        const content = document.getElementById('scheduleContent');
        if (schedules.length === 0) {
            content.innerHTML = '<p class="text-muted">No schedules found. Create a new schedule to get started.</p>';
            return;
        }
        
        content.innerHTML = `
            <div class="schedules-list">
                ${schedules.map(schedule => `
                    <div class="card">
                        <div class="card-body">
                            <div class="schedule-header">
                                <div class="schedule-info">
                                    <h4>Week of ${new Date(schedule.weekStartDate).toLocaleDateString()}</h4>
                                    <p><strong>Period:</strong> ${new Date(schedule.weekStartDate).toLocaleDateString()} - ${new Date(schedule.weekEndDate).toLocaleDateString()}</p>
                                    <p><strong>Utilization:</strong> ${schedule.utilizationPercentage}% (${schedule.allocatedSlots}/${schedule.totalSlots} slots)</p>
                                </div>
                                <div class="schedule-actions">
                                    <button class="btn btn-primary view-schedule-btn" data-schedule-id="${schedule.id}">
                                        <i class="fas fa-calendar-alt"></i> View Schedule
                                    </button>
                                    <button class="btn btn-success auto-allocate-btn" data-schedule-id="${schedule.id}">
                                        <i class="fas fa-magic"></i> Auto Allocate
                                    </button>
                                    <button class="btn btn-danger delete-schedule-btn" data-schedule-id="${schedule.id}" 
                                            data-week-start="${schedule.weekStartDate}" 
                                            data-week-end="${schedule.weekEndDate}"
                                            data-allocated="${schedule.allocatedSlots}">
                                        <i class="fas fa-trash"></i> Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
        
        // Add event listeners for view schedule buttons
        document.querySelectorAll('.view-schedule-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const scheduleId = e.currentTarget.dataset.scheduleId;
                this.viewSchedule(scheduleId);
            });
        });

        // Auto-allocate action
        document.querySelectorAll('.auto-allocate-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const scheduleId = e.currentTarget.dataset.scheduleId;
                this.showAutoAllocateModal(scheduleId);
            });
        });

        // Delete schedule action
        document.querySelectorAll('.delete-schedule-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const scheduleId = e.currentTarget.dataset.scheduleId;
                const weekStart = e.currentTarget.dataset.weekStart;
                const weekEnd = e.currentTarget.dataset.weekEnd;
                const allocatedSlots = parseInt(e.currentTarget.dataset.allocated);
                this.deleteSchedule(scheduleId, weekStart, weekEnd, allocatedSlots);
            });
        });
    }

    async deleteSchedule(scheduleId, weekStart, weekEnd, allocatedSlots) {
        try {
            // Format dates for display
            const startDate = new Date(weekStart).toLocaleDateString();
            const endDate = new Date(weekEnd).toLocaleDateString();
            
            // Check if there are allocated slots and show appropriate warning
            let confirmMessage = `Are you sure you want to delete the schedule for ${startDate} - ${endDate}?`;
            
            if (allocatedSlots > 0) {
                confirmMessage += `\n\n⚠️ WARNING: This schedule has ${allocatedSlots} allocated time slot(s). You must deallocate all slots before deleting.`;
                this.showNotification('Cannot delete schedule with allocated slots. Please deallocate all time slots first.', 'error');
                return;
            } else {
                confirmMessage += '\n\nThis action cannot be undone.';
            }

            const confirmed = confirm(confirmMessage);
            if (!confirmed) return;

            // Show loading state
            this.showNotification('Deleting schedule...', 'info');

            const response = await fetch(`${this.apiBase}/schedule/${scheduleId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            
            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message || 'Schedule deleted successfully', 'success');
                // Refresh the schedules list
                await this.loadSchedules();
            } else {
                if (response.status === 400 && data.allocatedCount) {
                    this.showNotification(`Cannot delete schedule with ${data.allocatedCount} allocated slots. Please deallocate all time slots first.`, 'error');
                } else {
                    this.showNotification(data.error || 'Failed to delete schedule', 'error');
                }
            }
        } catch (error) {
            console.error('Error deleting schedule:', error);
            this.showNotification('Failed to delete schedule: ' + error.message, 'error');
        }
    }

    populateCourseSelect(courses) {
        const select = document.getElementById('courseSelect');
        select.innerHTML = '<option value="">Select a course</option>';
        
        courses.forEach(course => {
            const option = document.createElement('option');
            option.value = course.id;
            option.textContent = course.name;
            select.appendChild(option);
        });
        
        // Remove any existing listeners to avoid duplicates
        const newSelect = select.cloneNode(true);
        select.parentNode.replaceChild(newSelect, select);
        
        // Add the change listener to the new element
        document.getElementById('courseSelect').addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadCourseEnrollments(e.target.value);
            } else {
                document.getElementById('enrollmentsContent').innerHTML = '<p class="text-muted">Select a course to view enrollments</p>';
            }
        });
    }
    
    async loadCourseEnrollments(courseId) {
        try {
            const response = await this.apiCall(`/enrollments/course/${courseId}/students`);
            if (response.success) {
                this.renderCourseEnrollments(response.data);
            }
        } catch (error) {
            console.error('Error loading course enrollments:', error);
        }
    }
    
    renderCourseEnrollments(data) {
        const content = document.getElementById('enrollmentsContent');
        content.innerHTML = `
            <h3>${data.course.name} - Enrolled Students</h3>
            <div class="table-responsive">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Student Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Enrolled Date</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.enrollments.map(enrollment => `
                            <tr>
                                <td>${enrollment.student.firstName} ${enrollment.student.lastName}</td>
                                <td>${enrollment.student.email}</td>
                                <td>${enrollment.student.phone || 'N/A'}</td>
                                <td>${new Date(enrollment.enrolledAt).toLocaleDateString()}</td>
                                <td><span class="badge badge-${enrollment.status === 'active' ? 'success' : 'secondary'}">${enrollment.status}</span></td>
                                <td>
                                    <button class="btn btn-danger btn-sm remove-enrollment-btn" 
                                            data-enrollment-id="${enrollment.id}"
                                            data-student-name="${enrollment.student.firstName} ${enrollment.student.lastName}">
                                        <i class="fas fa-user-minus"></i> Remove
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        // Add event listeners for remove enrollment buttons
        document.querySelectorAll('.remove-enrollment-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const enrollmentId = e.currentTarget.dataset.enrollmentId;
                const studentName = e.currentTarget.dataset.studentName;
                console.log('Remove button clicked:', { enrollmentId, studentName });
                this.removeEnrollment(enrollmentId, studentName);
            });
        });
    }
    
    // Modal functions
    showAddTrainerModal() {
        this.showModal('Add New Trainer', `
            <form id="addTrainerForm">
                <div class="form-group">
                    <label for="trainerEmail">Email Address</label>
                    <input type="email" id="trainerEmail" name="email" required>
                </div>
                <div class="form-group">
                    <label for="trainerPassword">Password</label>
                    <input type="password" id="trainerPassword" name="password" required minlength="6">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="trainerFirstName">First Name</label>
                        <input type="text" id="trainerFirstName" name="firstName" required>
                    </div>
                    <div class="form-group">
                        <label for="trainerLastName">Last Name</label>
                        <input type="text" id="trainerLastName" name="lastName" required>
                    </div>
                </div>
                <div class="form-group">
                    <label for="trainerPhone">Phone</label>
                    <input type="tel" id="trainerPhone" name="phone">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Trainer</button>
                </div>
            </form>
        `);
        
        document.getElementById('addTrainerForm').addEventListener('submit', (e) => this.handleAddTrainer(e));
    }
    
    showAddStudentModal() {
        this.showModal('Add New Student', `
            <form id="addStudentForm">
                <div class="form-group">
                    <label for="studentEmail">Email Address</label>
                    <input type="email" id="studentEmail" name="email" required>
                </div>
                <div class="form-group">
                    <label for="studentPassword">Password</label>
                    <input type="password" id="studentPassword" name="password" required minlength="6">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="studentFirstName">First Name</label>
                        <input type="text" id="studentFirstName" name="firstName" required>
                    </div>
                    <div class="form-group">
                        <label for="studentLastName">Last Name</label>
                        <input type="text" id="studentLastName" name="lastName" required>
                    </div>
                </div>
                <div class="form-group">
                    <label for="studentPhone">Phone</label>
                    <input type="tel" id="studentPhone" name="phone">
                </div>
                <div class="form-group">
                    <label for="studentAddress">Address</label>
                    <textarea id="studentAddress" name="address" rows="3"></textarea>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Student</button>
                </div>
            </form>
        `);
        
        document.getElementById('addStudentForm').addEventListener('submit', (e) => this.handleAddStudent(e));
    }
    
    showBulkUploadModal() {
        this.showModal('Bulk Upload Students', `
            <form id="bulkUploadForm" enctype="multipart/form-data">
                <div class="form-group">
                    <label for="uploadFile">Select CSV or Excel File</label>
                    <input type="file" id="uploadFile" name="file" accept=".csv,.xlsx,.xls" required>
                    <small class="text-muted">File should contain columns: email, firstName, lastName, phone (optional), address (optional)</small>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Upload Students</button>
                </div>
            </form>
        `);
        
        document.getElementById('bulkUploadForm').addEventListener('submit', (e) => this.handleBulkUpload(e));
    }
    
    showAddCourseModal() {
        this.showModal('Add New Course', `
            <form id="addCourseForm">
                <div class="form-group">
                    <label for="courseName">Course Name</label>
                    <input type="text" id="courseName" name="name" required>
                </div>
                <div class="form-group">
                    <label for="courseDescription">Description</label>
                    <textarea id="courseDescription" name="description" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label for="courseDuration">Duration (weeks)</label>
                    <input type="number" id="courseDuration" name="durationWeeks" min="1">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Course</button>
                </div>
            </form>
        `);
        
        document.getElementById('addCourseForm').addEventListener('submit', (e) => this.handleAddCourse(e));
    }
    
    showCreateScheduleModal() {
        const today = new Date();
        // Get next Monday
        const nextMonday = new Date(today);
        const daysUntilMonday = (1 - today.getDay() + 7) % 7;
        nextMonday.setDate(today.getDate() + (daysUntilMonday === 0 ? 7 : daysUntilMonday));
        
        // Get next Friday (end of that week)
        const nextFriday = new Date(nextMonday);
        nextFriday.setDate(nextMonday.getDate() + 4);
        
        this.showModal('Create Weekly Schedule', `
            <form id="createScheduleForm">
                <div class="form-group">
                    <label for="weekStartDate">Week Start Date (Monday)</label>
                    <input type="date" id="weekStartDate" name="weekStartDate" required>
                </div>
                <div class="form-group">
                    <label for="weekEndDate">Week End Date (Friday)</label>
                    <input type="date" id="weekEndDate" name="weekEndDate" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Create Schedule</button>
                </div>
            </form>
        `);
        
        // Set default dates (next Monday to Friday)
        document.getElementById('weekStartDate').value = nextMonday.toISOString().split('T')[0];
        document.getElementById('weekEndDate').value = nextFriday.toISOString().split('T')[0];
        
        document.getElementById('createScheduleForm').addEventListener('submit', (e) => this.handleCreateSchedule(e));
    }
    
    showModal(title, content) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = content;
        document.getElementById('modalOverlay').style.display = 'flex';
    }
    
    closeModal() {
        document.getElementById('modalOverlay').style.display = 'none';
    }
    
    // ======= ACTION HANDLERS (implement SRS features) =======
    async handleAddTrainer(event) {
        event.preventDefault();
        const form = event.target;
        const payload = {
            email: form.email.value.trim(),
            password: form.password.value,
            firstName: form.firstName.value.trim(),
            lastName: form.lastName.value.trim(),
            role: 'trainer',
            phone: form.phone?.value?.trim() || undefined
        };
        const res = await this.apiCall('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
        if (res.success) {
            this.showNotification('Trainer added successfully', 'success');
            this.closeModal();
            await this.loadTrainers();
        } else {
            this.showNotification(res.error || 'Failed to add trainer', 'error');
        }
    }

    async handleAddStudent(event) {
        event.preventDefault();
        const form = event.target;
        const payload = {
            email: form.email.value.trim(),
            password: form.password.value,
            firstName: form.firstName.value.trim(),
            lastName: form.lastName.value.trim(),
            role: 'student',
            phone: form.phone?.value?.trim() || undefined,
            address: form.address?.value?.trim() || undefined
        };
        const res = await this.apiCall('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
        if (res.success) {
            this.showNotification('Student added successfully', 'success');
            this.closeModal();
            await this.loadStudents();
        } else {
            this.showNotification(res.error || 'Failed to add student', 'error');
        }
    }

    async handleBulkUpload(event) {
        event.preventDefault();
        const form = event.target;
        const fileInput = form.querySelector('#uploadFile');
        if (!fileInput.files.length) {
            this.showNotification('Choose a file to upload', 'error');
            return;
        }
        
        console.log('Uploading file:', fileInput.files[0].name);
        
        const formData = new FormData();
        formData.append('file', fileInput.files[0]);
        
        try {
            this.showNotification('Uploading and processing file...', 'info');
            
            const response = await fetch(`${this.apiBase}/users/bulk-upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${this.token}` },
                body: formData
            });
            
            console.log('Upload response status:', response.status);
            
            const data = await response.json();
            console.log('Upload response data:', data);
            
            if (response.ok) {
                let message = data.message || 'Bulk upload completed';
                if (data.errors && data.errors.length > 0) {
                    message += ` (${data.errors.length} errors occurred)`;
                }
                this.showNotification(message, data.errors && data.errors.length > 0 ? 'warning' : 'success');
                this.closeModal();
                await this.loadStudents();
            } else {
                console.error('Upload failed:', data);
                let errorMessage = data.error || 'Bulk upload failed';
                if (data.errors && data.errors.length > 0) {
                    errorMessage += `. First error: ${data.errors[0]}`;
                }
                this.showNotification(errorMessage, 'error');
            }
        } catch (error) {
            console.error('Bulk upload error:', error);
            this.showNotification('Upload failed: ' + error.message, 'error');
        }
    }

    async handleAddCourse(event) {
        event.preventDefault();
        const form = event.target;
        const payload = {
            name: form.name.value.trim(),
            description: form.description.value.trim(),
            durationWeeks: form.durationWeeks.value ? parseInt(form.durationWeeks.value, 10) : undefined
        };
        
        try {
            const response = await fetch(`${this.apiBase}/courses`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showNotification(data.message || 'Course created successfully', 'success');
                this.closeModal();
                await this.loadCourses();
            } else {
                this.showNotification(data.error || 'Failed to create course', 'error');
            }
        } catch (error) {
            console.error('Error creating course:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    async handleCreateSchedule(event) {
        event.preventDefault();
        const form = event.target;
        const payload = {
            weekStartDate: form.weekStartDate.value,
            weekEndDate: form.weekEndDate.value
        };
        
        try {
            const response = await fetch(`${this.apiBase}/schedule`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showNotification(data.message || 'Weekly schedule created', 'success');
                this.closeModal();
                await this.loadSchedules();
            } else {
                this.showNotification(data.error || 'Failed to create schedule', 'error');
            }
        } catch (error) {
            console.error('Error creating schedule:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    async enrollStudentsInCourse(courseId) {
        try {
            // Get course details
            const courseResponse = await this.apiCall(`/courses/${courseId}`);
            if (!courseResponse.success) {
                this.showNotification('Failed to load course details', 'error');
                return;
            }

            // Get all students
            const studentsResponse = await this.apiCall('/users/students');
            if (!studentsResponse.success) {
                this.showNotification('Failed to load students', 'error');
                return;
            }

            // Get already enrolled students for this course
            const enrolledResponse = await this.apiCall(`/enrollments/course/${courseId}/students`);
            const enrolledStudentIds = enrolledResponse.success ? 
                enrolledResponse.data.enrollments.map(e => e.student.id) : [];

            const course = courseResponse.data.course;
            const students = studentsResponse.data.students;

            // Create modal with student list
            this.showModal(`Enroll Students in ${course.name}`, `
                <div class="enrollment-modal">
                    <div class="course-info">
                        <h4>${course.name}</h4>
                        <p>${course.description || 'No description available'}</p>
                        <p><strong>Duration:</strong> ${course.durationWeeks || 'N/A'} weeks</p>
                    </div>
                    
                    <div class="students-list">
                        <h5>Select Students to Enroll:</h5>
                        <div class="students-grid">
                            ${students.map(student => {
                                const isEnrolled = enrolledStudentIds.includes(student.id);
                                return `
                                    <div class="student-item ${isEnrolled ? 'enrolled' : ''}">
                                        <label class="student-checkbox">
                                            <input type="checkbox" 
                                                   value="${student.id}" 
                                                   ${isEnrolled ? 'disabled checked' : ''}
                                                   class="student-select">
                                            <div class="student-info">
                                                <strong>${student.firstName} ${student.lastName}</strong>
                                                <p>${student.email}</p>
                                                <p>${student.phone || 'No phone'}</p>
                                                ${isEnrolled ? '<span class="enrolled-badge">Already Enrolled</span>' : ''}
                                            </div>
                                        </label>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                        <button type="button" class="btn btn-primary" id="enrollSelectedBtn">
                            <i class="fas fa-user-plus"></i> Enroll Selected Students
                        </button>
                    </div>
                </div>
            `);

            // Bind click via JS to satisfy CSP (no inline handlers)
            const enrollBtn = document.getElementById('enrollSelectedBtn');
            if (enrollBtn) {
                enrollBtn.addEventListener('click', () => this.processStudentEnrollment(courseId));
            }
        } catch (error) {
            console.error('Error loading enrollment data:', error);
            this.showNotification('Failed to load enrollment data', 'error');
        }
    }

    async processStudentEnrollment(courseId) {
        try {
            const selectedCheckboxes = document.querySelectorAll('.student-select:checked:not(:disabled)');
            const studentIds = Array.from(selectedCheckboxes).map(cb => parseInt(cb.value, 10));

            if (studentIds.length === 0) {
                this.showNotification('Please select at least one student', 'error');
                return;
            }

            const response = await fetch(`${this.apiBase}/enrollments/bulk`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ studentIds, courseId })
            });
            
            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message || `Successfully enrolled ${data.enrolled?.length || studentIds.length} students`, 'success');
                this.closeModal();
                // Refresh the courses view
                await this.loadCourses();
            } else {
                this.showNotification(data.error || 'Enrollment failed', 'error');
            }
        } catch (error) {
            console.error('Error processing enrollment:', error);
            this.showNotification('Failed to process enrollment', 'error');
        }
    }

    async processStudentEnrollmentSingle(studentId) {
        try {
            const selectedCourse = document.querySelector('.course-select:checked');
            if (!selectedCourse) {
                this.showNotification('Please select a course', 'error');
                return;
            }

            const courseId = parseInt(selectedCourse.value, 10);
            const payload = { studentId: parseInt(studentId, 10), courseId: courseId };
            
            const response = await fetch(`${this.apiBase}/enrollments`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showNotification(data.message || 'Student enrolled successfully', 'success');
                this.closeModal();
                await this.loadStudents();
            } else {
                this.showNotification(data.error || 'Enrollment failed', 'error');
            }
        } catch (error) {
            console.error('Error processing enrollment:', error);
            this.showNotification('Failed to process enrollment', 'error');
        }
    }

    async removeEnrollment(enrollmentId) {
        const confirmed = confirm('Remove this enrollment?');
        if (!confirmed) return;
        const res = await this.apiCall(`/enrollments/${enrollmentId}`, { method: 'DELETE' });
        if (res.success) {
            this.showNotification('Enrollment removed', 'success');
            // Refresh current enrollments view if a course is selected
            const currentCourseId = document.getElementById('courseSelect')?.value;
            if (currentCourseId) await this.loadCourseEnrollments(currentCourseId);
        } else {
            this.showNotification(res.error || 'Failed to remove enrollment', 'error');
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
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 8000); // Increased from 5000 to 8000ms (8 seconds)
    }
    
    // Additional methods for admin functionality
    async viewCourseModules(courseId) {
        try {
            const response = await this.apiCall(`/courses/${courseId}/modules`);
            if (response.success) {
                this.showModal('Course Modules', `
                    <div class="modules-list">
                        <h4>Modules for this course:</h4>
                        ${response.data.modules.map(module => `
                            <div class="module-item">
                                <h5>${module.name}</h5>
                                <p>${module.description || 'No description'}</p>
                                <p><strong>Duration:</strong> ${module.durationHours || 'N/A'} hours</p>
                                <p><strong>Order:</strong> ${module.orderIndex}</p>
                                <button class="btn btn-info btn-sm assign-trainer-inline" data-course-id="${courseId}" data-module-id="${module.id}">
                                    <i class="fas fa-user-tie"></i> Assign Trainer
                                </button>
                            </div>
                        `).join('')}
                        <div class="form-actions">
                            <button type="button" class="btn btn-primary" id="addModuleInlineBtn" data-course-id="${courseId}">
                                <i class="fas fa-plus"></i> Add Module
                            </button>
                            <button type="button" class="btn btn-secondary" id="modulesCloseBtn">Close</button>
                        </div>
                    </div>
                `);

                // Bind actions CSP-safe
                document.querySelectorAll('.assign-trainer-inline').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const cid = parseInt(e.currentTarget.dataset.courseId, 10);
                        const mid = parseInt(e.currentTarget.dataset.moduleId, 10);
                        this.assignTrainerToModule(cid, mid);
                    });
                });
                document.getElementById('addModuleInlineBtn')?.addEventListener('click', (e) => {
                    const cid = parseInt(e.currentTarget.dataset.courseId, 10);
                    this.showAddModuleModal(cid);
                });
                document.getElementById('modulesCloseBtn')?.addEventListener('click', () => this.closeModal());
            }
        } catch (error) {
            console.error('Error loading course modules:', error);
            this.showNotification('Failed to load modules', 'error');
        }
    }

    async manageCourseTrainers(courseId) {
        try {
            const courseResponse = await this.apiCall(`/courses/${courseId}`);
            const modulesResponse = await this.apiCall(`/courses/${courseId}/modules`);
            
            if (!courseResponse.success || !modulesResponse.success) {
                this.showNotification('Failed to load course data', 'error');
                return;
            }

            const course = courseResponse.data.course;
            const modules = modulesResponse.data.modules;

            let modulesHtml = '';
            for (const module of modules) {
                const trainersResponse = await this.apiCall(`/courses/${courseId}/modules/${module.id}/trainers`);
                const trainers = trainersResponse.success ? trainersResponse.data.trainers : [];
                
                modulesHtml += `
                    <div class="module-trainer-card">
                        <h5>${module.name}</h5>
                        <div class="trainers-list">
                            ${trainers.length > 0 ? trainers.map(trainer => `
                                <div class=\"trainer-badge\">
                                    <span>${trainer.firstName} ${trainer.lastName}</span>
                                    <button class=\"btn-remove remove-trainer-btn\" data-course-id=\"${courseId}\" data-module-id=\"${module.id}\" data-trainer-id=\"${trainer.id}\">
                                        <i class=\"fas fa-times\"></i>
                                    </button>
                                </div>
                            `).join('') : '<p class=\"text-muted\">No trainers assigned</p>'}
                        </div>
                        <button class=\"btn btn-info btn-sm assign-trainer-btn\" data-course-id=\"${courseId}\" data-module-id=\"${module.id}\">
                            <i class=\"fas fa-plus\"></i> Assign Trainer
                        </button>
                    </div>
                `;
            }

            this.showModal(`Manage Trainers - ${course.name}`, `
                <div class="trainers-management">
                    <h4>${course.name}</h4>
                    <div class="modules-trainers">
                        ${modulesHtml}
                    </div>
                    <div class="form-actions">
                        <button type=\"button\" class=\"btn btn-secondary\" id=\"closeTrainersModalBtn\">Close</button>
                    </div>
                </div>
            `);

            // Bind actions (CSP-safe)
            document.querySelectorAll('.assign-trainer-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const cid = parseInt(e.currentTarget.dataset.courseId, 10);
                    const mid = parseInt(e.currentTarget.dataset.moduleId, 10);
                    this.assignTrainerToModule(cid, mid);
                });
            });
            document.querySelectorAll('.remove-trainer-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const cid = parseInt(e.currentTarget.dataset.courseId, 10);
                    const mid = parseInt(e.currentTarget.dataset.moduleId, 10);
                    const tid = parseInt(e.currentTarget.dataset.trainerId, 10);
                    this.removeTrainerFromModule(cid, mid, tid);
                });
            });
            document.getElementById('closeTrainersModalBtn')?.addEventListener('click', () => this.closeModal());
        } catch (error) {
            console.error('Error managing course trainers:', error);
            this.showNotification('Failed to manage trainers', 'error');
        }
    }

    async assignTrainerToModule(courseId, moduleId) {
        try {
            const trainersResponse = await this.apiCall('/users/trainers');
            const moduleResponse = await this.apiCall(`/courses/${courseId}/modules/${moduleId}/trainers`);
            
            if (!trainersResponse.success) {
                this.showNotification('Failed to load trainers', 'error');
                return;
            }

            const allTrainers = trainersResponse.data.trainers;
            const assignedTrainerIds = moduleResponse.success ? 
                moduleResponse.data.trainers.map(t => t.id) : [];

            this.showModal('Assign Trainer to Module', `
                <form id="assignTrainerForm">
                    <div class="form-group">
                        <label for="trainerSelect">Select Trainer</label>
                        <select id="trainerSelect" name="trainerId" required>
                            <option value="">-- Select a trainer --</option>
                            ${allTrainers.map(trainer => `
                                <option value="${trainer.id}" ${assignedTrainerIds.includes(trainer.id) ? 'disabled' : ''}>
                                    ${trainer.firstName} ${trainer.lastName} ${assignedTrainerIds.includes(trainer.id) ? '(Already assigned)' : ''}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="assignTrainerCancel">Cancel</button>
                        <button type="submit" class="btn btn-primary">Assign Trainer</button>
                    </div>
                </form>
            `);

            document.getElementById('assignTrainerForm').addEventListener('submit', (e) => this.handleAssignTrainer(e, courseId, moduleId));
            document.getElementById('assignTrainerCancel')?.addEventListener('click', () => this.closeModal());
        } catch (error) {
            console.error('Error loading trainers:', error);
            this.showNotification('Failed to load trainers', 'error');
        }
    }

    async handleAssignTrainer(event, courseId, moduleId) {
        event.preventDefault();
        const form = event.target;
        const trainerId = parseInt(form.trainerId.value, 10);

        if (!trainerId) {
            this.showNotification('Please select a trainer', 'error');
            return;
        }

        try {
            const response = await fetch(`${this.apiBase}/courses/${courseId}/modules/${moduleId}/assign-trainer`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ trainerId })
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification('Trainer assigned successfully', 'success');
                this.closeModal();
                // Refresh the trainers view
                await this.manageCourseTrainers(courseId);
            } else {
                this.showNotification(data.error || 'Failed to assign trainer', 'error');
            }
        } catch (error) {
            console.error('Error assigning trainer:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    async removeTrainerFromModule(courseId, moduleId, trainerId) {
        const confirmed = confirm('Remove this trainer from the module?');
        if (!confirmed) return;

        try {
            const response = await fetch(`${this.apiBase}/courses/${courseId}/modules/${moduleId}/trainers/${trainerId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification('Trainer removed successfully', 'success');
                await this.manageCourseTrainers(courseId);
            } else {
                this.showNotification(data.error || 'Failed to remove trainer', 'error');
            }
        } catch (error) {
            console.error('Error removing trainer:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    showAddModuleModal(courseId) {
        this.showModal('Add New Module', `
            <form id="addModuleForm">
                <input type="hidden" id="moduleCourseId" value="${courseId}">
                <div class="form-group">
                    <label for="moduleName">Module Name</label>
                    <input type="text" id="moduleName" name="name" required>
                </div>
                <div class="form-group">
                    <label for="moduleDescription">Description</label>
                    <textarea id="moduleDescription" name="description" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label for="moduleDuration">Duration (hours)</label>
                    <input type="number" id="moduleDuration" name="durationHours" min="1">
                </div>
                <div class="form-group">
                    <label for="moduleOrder">Order Index</label>
                    <input type="number" id="moduleOrder" name="orderIndex" min="0">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" id="addModuleCancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Module</button>
                </div>
            </form>
        `);
        
        document.getElementById('addModuleForm').addEventListener('submit', (e) => this.handleAddModule(e));
        document.getElementById('addModuleCancel')?.addEventListener('click', () => this.closeModal());
    }

    async handleAddModule(event) {
        event.preventDefault();
        const form = event.target;
        const courseId = form.querySelector('#moduleCourseId').value;
        const payload = {
            name: form.name.value.trim(),
            description: form.description.value.trim(),
            durationHours: form.durationHours.value ? parseInt(form.durationHours.value, 10) : undefined,
            orderIndex: form.orderIndex.value ? parseInt(form.orderIndex.value, 10) : undefined
        };
        
        try {
            const response = await fetch(`${this.apiBase}/courses/${courseId}/modules`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showNotification(data.message || 'Module added successfully', 'success');
                this.closeModal();
                await this.viewCourseModules(courseId);
            } else {
                this.showNotification(data.error || 'Failed to add module', 'error');
            }
        } catch (error) {
            console.error('Error adding module:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    async viewTrainer(trainerId) {
        try {
            console.log('Loading trainer details for ID:', trainerId);
            
            // Show loading message
            this.showModal('Trainer Details', `
                <div style="text-align: center; padding: 20px;">
                    <i class="fas fa-spinner fa-spin"></i> Loading trainer details...
                </div>
            `);
            
            // Fetch trainer details
            const trainerRes = await fetch(`${this.apiBase}/users/trainers`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const trainerData = await trainerRes.json();
            console.log('Trainer data:', trainerData);
            
            if (!trainerRes.ok || !trainerData.trainers) {
                this.showNotification('Failed to load trainer details', 'error');
                this.closeModal();
                return;
            }
            
            const trainer = trainerData.trainers.find(t => t.id == trainerId);
            if (!trainer) {
                this.showNotification('Trainer not found', 'error');
                this.closeModal();
                return;
            }
            
            // Fetch trainer's assigned modules
            let assignedModules = [];
            try {
                const modulesRes = await fetch(`${this.apiBase}/courses`, {
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json',
                    }
                });
                const coursesData = await modulesRes.json();
                console.log('Courses data:', coursesData);
                
                if (modulesRes.ok && coursesData.courses) {
                    // For each course, get modules and check if this trainer is assigned
                    for (const course of coursesData.courses) {
                        try {
                            const moduleRes = await fetch(`${this.apiBase}/courses/${course.id}/modules`, {
                                headers: {
                                    'Authorization': `Bearer ${this.token}`,
                                    'Content-Type': 'application/json',
                                }
                            });
                            const moduleData = await moduleRes.json();
                            
                            if (moduleRes.ok && moduleData.modules) {
                                for (const module of moduleData.modules) {
                                    // Fetch trainers for this module
                                    const trainersRes = await fetch(`${this.apiBase}/courses/${course.id}/modules/${module.id}/trainers`, {
                                        headers: {
                                            'Authorization': `Bearer ${this.token}`,
                                            'Content-Type': 'application/json',
                                        }
                                    });
                                    const trainersData = await trainersRes.json();
                                    
                                    if (trainersRes.ok && trainersData.trainers) {
                                        const isAssigned = trainersData.trainers.some(t => t.id == trainerId);
                                        if (isAssigned) {
                                            assignedModules.push({
                                                courseId: course.id,
                                                courseName: course.name,
                                                moduleId: module.id,
                                                moduleName: module.name,
                                                description: module.description,
                                                duration: module.durationHours
                                            });
                                        }
                                    }
                                }
                            }
                        } catch (err) {
                            console.error('Error fetching modules for course:', err);
                        }
                    }
                }
            } catch (err) {
                console.error('Error fetching assigned modules:', err);
            }
            
            console.log('Assigned modules:', assignedModules);
            
            // Build assigned modules HTML
            const modulesHtml = assignedModules.length > 0 
                ? assignedModules.map(m => `
                    <div class="module-item">
                        <strong>${m.courseName}</strong> → ${m.moduleName}
                        <p>${m.description || 'No description'}</p>
                        <small>Duration: ${m.duration || 'N/A'} hours</small>
                    </div>
                `).join('')
                : '<p class="text-muted">No modules assigned yet</p>';
            
            // Show trainer details modal
            this.showModal(`Trainer Details - ${trainer.firstName} ${trainer.lastName}`, `
                <div class="trainer-details-modal">
                    <div class="trainer-info-section">
                        <h4><i class="fas fa-user-tie"></i> Personal Information</h4>
                        <div class="info-grid">
                            <div class="info-item">
                                <label>Full Name</label>
                                <p>${trainer.firstName} ${trainer.lastName}</p>
                            </div>
                            <div class="info-item">
                                <label>Email</label>
                                <p>${trainer.email}</p>
                            </div>
                            <div class="info-item">
                                <label>Phone</label>
                                <p>${trainer.phone || 'N/A'}</p>
                            </div>
                            <div class="info-item">
                                <label>Joined Date</label>
                                <p>${new Date(trainer.createdAt).toLocaleDateString()}</p>
                            </div>
                            <div class="info-item">
                                <label>Address</label>
                                <p>${trainer.address || 'N/A'}</p>
                            </div>
                            <div class="info-item">
                                <label>Status</label>
                                <p><span class="badge badge-success">Active</span></p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="trainer-modules-section">
                        <h4><i class="fas fa-book"></i> Assigned Modules</h4>
                        <div class="modules-list">
                            ${modulesHtml}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="trainerCloseBtn">Close</button>
                    </div>
                </div>
            `);
            
            // Add close button listener
            document.getElementById('trainerCloseBtn').addEventListener('click', () => this.closeModal());
            
        } catch (error) {
            console.error('Error loading trainer details:', error);
            this.showNotification('Error: ' + error.message, 'error');
            this.closeModal();
        }
    }

    async viewStudent(studentId) {
        try {
            console.log('Loading student details for ID:', studentId);
            
            // Show loading message
            this.showModal('Student Details', `
                <div style="text-align: center; padding: 20px;">
                    <i class="fas fa-spinner fa-spin"></i> Loading student details...
                </div>
            `);
            
            // Fetch student details
            const studentRes = await fetch(`${this.apiBase}/users/students`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });
            const studentData = await studentRes.json();
            console.log('Student data:', studentData);
            
            if (!studentRes.ok || !studentData.students) {
                this.showNotification('Failed to load student details', 'error');
                this.closeModal();
                return;
            }
            
            const student = studentData.students.find(s => s.id == studentId);
            if (!student) {
                this.showNotification('Student not found', 'error');
                this.closeModal();
                return;
            }
            
            // Fetch student's enrolled courses
            let enrolledCourses = [];
            try {
                const enrollmentsRes = await fetch(`${this.apiBase}/enrollments/student/${studentId}`, {
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json',
                    }
                });
                const enrollmentsData = await enrollmentsRes.json();
                console.log('Enrollments data:', enrollmentsData);
                
                if (enrollmentsRes.ok && enrollmentsData.enrollments) {
                    // For each enrollment, get course details
                    for (const enrollment of enrollmentsData.enrollments) {
                        try {
                            const courseRes = await fetch(`${this.apiBase}/courses/${enrollment.courseId}`, {
                                headers: {
                                    'Authorization': `Bearer ${this.token}`,
                                    'Content-Type': 'application/json',
                                }
                            });
                            const courseData = await courseRes.json();
                            
                            if (courseRes.ok && courseData.course) {
                                enrolledCourses.push({
                                    enrollmentId: enrollment.id,
                                    courseId: enrollment.courseId,
                                    courseName: courseData.course.name,
                                    description: courseData.course.description,
                                    duration: courseData.course.durationWeeks,
                                    enrolledAt: enrollment.enrolledAt,
                                    status: enrollment.status
                                });
                            }
                        } catch (err) {
                            console.error('Error fetching course details:', err);
                        }
                    }
                }
            } catch (err) {
                console.error('Error fetching enrollments:', err);
            }
            
            console.log('Enrolled courses:', enrolledCourses);
            
            // Build enrolled courses HTML
            const coursesHtml = enrolledCourses.length > 0 
                ? enrolledCourses.map(c => `
                    <div class="course-enrollment-item">
                        <div class="course-header">
                            <strong>${c.courseName}</strong>
                            <span class="badge badge-${c.status === 'active' ? 'success' : 'secondary'}">${c.status}</span>
                        </div>
                        <p class="course-description">${c.description || 'No description'}</p>
                        <div class="course-meta">
                            <span><i class="fas fa-calendar"></i> Duration: ${c.duration || 'N/A'} weeks</span>
                            <span><i class="fas fa-check-circle"></i> Enrolled: ${new Date(c.enrolledAt).toLocaleDateString()}</span>
                        </div>
                    </div>
                `).join('')
                : '<p class="text-muted"><i class="fas fa-info-circle"></i> No courses enrolled yet</p>';
            
            // Show student details modal
            this.showModal(`Student Details - ${student.firstName} ${student.lastName}`, `
                <div class="student-details-modal">
                    <div class="student-info-section">
                        <h4><i class="fas fa-user-graduate"></i> Personal Information</h4>
                        <div class="info-grid">
                            <div class="info-item">
                                <label>Full Name</label>
                                <p>${student.firstName} ${student.lastName}</p>
                            </div>
                            <div class="info-item">
                                <label>Email</label>
                                <p>${student.email}</p>
                            </div>
                            <div class="info-item">
                                <label>Phone</label>
                                <p>${student.phone || 'N/A'}</p>
                            </div>
                            <div class="info-item">
                                <label>Joined Date</label>
                                <p>${new Date(student.createdAt).toLocaleDateString()}</p>
                            </div>
                            <div class="info-item">
                                <label>Address</label>
                                <p>${student.address || 'N/A'}</p>
                            </div>
                            <div class="info-item">
                                <label>Status</label>
                                <p><span class="badge badge-success">Active</span></p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="student-courses-section">
                        <h4><i class="fas fa-book"></i> Enrolled Courses (${enrolledCourses.length})</h4>
                        <div class="courses-list">
                            ${coursesHtml}
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" id="studentCloseBtn">Close</button>
                    </div>
                </div>
            `);
            
            // Add close button listener
            document.getElementById('studentCloseBtn').addEventListener('click', () => this.closeModal());
            
        } catch (error) {
            console.error('Error loading student details:', error);
            this.showNotification('Error: ' + error.message, 'error');
            this.closeModal();
        }
    }

    async viewSchedule(scheduleId) {
        try {
            const response = await this.apiCall(`/schedule/${scheduleId}`);
            if (response.success) {
                const schedule = response.data.schedule;
                this.showModal('Schedule Details', `
                    <div class="schedule-details">
                        <h4>Week of ${new Date(schedule.weekStartDate).toLocaleDateString()}</h4>
                        <p><strong>Period:</strong> ${new Date(schedule.weekStartDate).toLocaleDateString()} - ${new Date(schedule.weekEndDate).toLocaleDateString()}</p>
                        <div class="actions" style="margin: 8px 0 16px; display:flex; gap:8px;">
                            <button class="btn btn-success" id="autoAllocateFromView" data-schedule-id="${schedule.id}"><i class="fas fa-magic"></i> Auto Allocate by Course</button>
                            <button class="btn btn-secondary" id="refreshScheduleBtn"><i class="fas fa-sync"></i> Refresh</button>
                        </div>
                        <div class="schedule-grid">
                            ${Object.entries(schedule.timeSlots).map(([day, slots]) => `
                                <div class="day-column">
                                    <h5>${day.charAt(0).toUpperCase() + day.slice(1)}</h5>
                                    ${slots.map(slot => `
                                        <div class="time-slot ${slot.isAllocated ? 'allocated' : 'available'}">
                                            <div class="slot-header">
                                                <strong>${slot.startTime} - ${slot.endTime}</strong>
                                                ${slot.isAllocated ? `
                                                    <button class="btn btn-danger btn-sm deallocate-btn" data-slot-id="${slot.id}" title="Deallocate this slot">
                                                        <i class="fas fa-times"></i>
                                                    </button>
                                                ` : `
                                                    <button class="btn btn-primary btn-sm allocate-btn" data-slot-id="${slot.id}" title="Allocate this slot">
                                                        <i class="fas fa-plus"></i> Allocate
                                                    </button>
                                                `}
                                            </div>
                                            ${slot.isAllocated ? `
                                                <div class="slot-details">
                                                    <p><strong>Trainer:</strong> ${slot.trainer.firstName} ${slot.trainer.lastName}</p>
                                                    <p><strong>Module:</strong> ${slot.module.name}</p>
                                                    <p><strong>Course:</strong> ${slot.module.courseName}</p>
                                                </div>
                                            ` : `
                                                <div class="slot-available">
                                                    <p class="available-text">Available for allocation</p>
                                                </div>
                                            `}
                                        </div>
                                    `).join('')}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Close</button>
                    </div>
                `);

                // Bind actions
                document.getElementById('autoAllocateFromView')?.addEventListener('click', (e) => {
                    const sid = e.currentTarget.dataset.scheduleId;
                    this.showAutoAllocateModal(sid);
                });
                document.getElementById('refreshScheduleBtn')?.addEventListener('click', () => this.viewSchedule(scheduleId));
                
                // Bind allocation buttons
                document.querySelectorAll('.allocate-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const slotId = e.currentTarget.dataset.slotId;
                        this.showAllocateSlotModal(slotId, scheduleId);
                    });
                });
                
                // Bind deallocation buttons
                document.querySelectorAll('.deallocate-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const slotId = e.currentTarget.dataset.slotId;
                        this.deallocateTimeSlot(slotId, scheduleId);
                    });
                });
            }
        } catch (error) {
            console.error('Error loading schedule details:', error);
            this.showNotification('Failed to load schedule details', 'error');
        }
    }

    async showAllocateSlotModal(slotId, scheduleId) {
        try {
            // Load trainers and modules for selection
            const [trainersRes, coursesRes] = await Promise.all([
                this.apiCall('/users/trainers'),
                this.apiCall('/courses')
            ]);

            if (!trainersRes.success) {
                this.showNotification('Failed to load trainers', 'error');
                return;
            }

            if (!coursesRes.success) {
                this.showNotification('Failed to load courses', 'error');
                return;
            }

            const trainers = trainersRes.data.trainers;
            const courses = coursesRes.data.courses;

            // Create trainer options
            const trainerOptions = trainers.map(trainer => 
                `<option value="${trainer.id}">${trainer.firstName} ${trainer.lastName}</option>`
            ).join('');

            // Create course and module options
            let courseModuleOptions = '';
            for (const course of courses) {
                const modulesRes = await this.apiCall(`/courses/${course.id}/modules`);
                if (modulesRes.success && modulesRes.data.modules.length > 0) {
                    const moduleOptions = modulesRes.data.modules.map(module =>
                        `<option value="${module.id}">${module.name}</option>`
                    ).join('');
                    courseModuleOptions += `
                        <optgroup label="${course.name}">
                            ${moduleOptions}
                        </optgroup>
                    `;
                }
            }

            this.showModal('Allocate Time Slot', `
                <form id="allocateSlotForm">
                    <div class="form-group">
                        <label for="trainerSelect">Select Trainer</label>
                        <select id="trainerSelect" required>
                            <option value="">Choose a trainer...</option>
                            ${trainerOptions}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="moduleSelect">Select Module</label>
                        <select id="moduleSelect" required>
                            <option value="">Choose a module...</option>
                            ${courseModuleOptions}
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                        <button type="submit" class="btn btn-primary">
                            <i class="fas fa-check"></i> Allocate Slot
                        </button>
                    </div>
                </form>
            `);

            // Handle form submission
            document.getElementById('allocateSlotForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const trainerId = parseInt(document.getElementById('trainerSelect').value, 10);
                const moduleId = parseInt(document.getElementById('moduleSelect').value, 10);

                if (!trainerId || !moduleId) {
                    this.showNotification('Please select both trainer and module', 'error');
                    return;
                }

                await this.allocateTimeSlot(slotId, trainerId, moduleId, scheduleId);
            });

        } catch (error) {
            console.error('Error showing allocation modal:', error);
            this.showNotification('Failed to load allocation data', 'error');
        }
    }

    async allocateTimeSlot(slotId, trainerId, moduleId, scheduleId) {
        try {
            const response = await fetch(`${this.apiBase}/schedule/slot/${slotId}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ trainerId, moduleId })
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message || 'Time slot allocated successfully', 'success');
                this.closeModal();
                // Refresh the schedule view
                await this.viewSchedule(scheduleId);
            } else {
                this.showNotification(data.error || 'Failed to allocate time slot', 'error');
            }
        } catch (error) {
            console.error('Error allocating time slot:', error);
            this.showNotification('Failed to allocate time slot', 'error');
        }
    }

    async deallocateTimeSlot(slotId, scheduleId) {
        try {
            const confirmed = confirm('Are you sure you want to deallocate this time slot?');
            if (!confirmed) return;

            const response = await fetch(`${this.apiBase}/schedule/slot/${slotId}/deallocate`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message || 'Time slot deallocated successfully', 'success');
                // Refresh the schedule view
                await this.viewSchedule(scheduleId);
            } else {
                this.showNotification(data.error || 'Failed to deallocate time slot', 'error');
            }
        } catch (error) {
            console.error('Error deallocating time slot:', error);
            this.showNotification('Failed to deallocate time slot', 'error');
        }
    }

    async showAutoAllocateModal(weekId) {
        try {
            // Load all courses and filter to those with modules
            const coursesRes = await this.apiCall('/courses');
            if (!coursesRes.success || !Array.isArray(coursesRes.data.courses) || coursesRes.data.courses.length === 0) {
                this.showNotification('No courses available.', 'error');
                return;
            }

            const courses = coursesRes.data.courses;
            const coursesWithModules = [];
            for (const c of courses) {
                const mods = await this.apiCall(`/courses/${c.id}/modules`);
                if (mods.success && Array.isArray(mods.data.modules) && mods.data.modules.length > 0) {
                    coursesWithModules.push(c);
                }
            }

            if (coursesWithModules.length === 0) {
                this.showNotification('No courses have modules to allocate.', 'error');
                return;
            }

            const options = coursesWithModules.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
            this.showModal('Auto Allocate by Course', `
                <form id="autoAllocateForm">
                    <div class="form-group">
                        <label for="autoCourseSelect">Select Course</label>
                        <select id="autoCourseSelect" required>${options}</select>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                        <button type="submit" class="btn btn-success"><i class="fas fa-magic"></i> Auto Allocate</button>
                    </div>
                </form>
            `);

            document.getElementById('autoAllocateForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const courseId = parseInt(document.getElementById('autoCourseSelect').value, 10);
                if (!courseId) { this.showNotification('Select a course', 'error'); return; }

                try {
                    const resp = await fetch(`${this.apiBase}/schedule/auto-allocate`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${this.token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ weekId: parseInt(weekId, 10), courseId })
                    });
                    const data = await resp.json();
                    if (resp.ok) {
                        this.showNotification(data.message || 'Auto allocation done', 'success');
                        this.closeModal();
                        await this.loadSchedules();
                        // If schedule modal open, refresh it
                        this.viewSchedule(weekId);
                    } else {
                        this.showNotification(data.error || 'Auto allocation failed', 'error');
                    }
                } catch (err) {
                    console.error('Auto allocate error:', err);
                    this.showNotification('Network error', 'error');
                }
            });
        } catch (error) {
            console.error('Auto allocate modal error:', error);
            this.showNotification('Failed to load courses', 'error');
        }
    }

    showBulkEnrollModal() {
        this.showModal('Bulk Enroll Students', `
            <form id="bulkEnrollForm">
                <div class="form-group">
                    <label for="enrollCourseId">Select Course</label>
                    <select id="enrollCourseId" name="courseId" required>
                        <option value="">Select a course</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="studentIds">Student IDs (comma-separated)</label>
                    <textarea id="studentIds" name="studentIds" rows="5" placeholder="Enter student IDs separated by commas, e.g., 1,2,3,4" required></textarea>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Enroll Students</button>
                </div>
            </form>
        `);
        
        // Populate course select
        this.populateBulkEnrollCourseSelect();
        
        document.getElementById('bulkEnrollForm').addEventListener('submit', (e) => this.handleBulkEnroll(e));
    }

    async populateBulkEnrollCourseSelect() {
        try {
            const response = await this.apiCall('/courses');
            if (response.success) {
                const select = document.getElementById('enrollCourseId');
                select.innerHTML = '<option value="">Select a course</option>';
                
                response.data.courses.forEach(course => {
                    const option = document.createElement('option');
                    option.value = course.id;
                    option.textContent = course.name;
                    select.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error loading courses for bulk enroll:', error);
        }
    }

    async handleBulkEnroll(event) {
        event.preventDefault();
        const form = event.target;
        const courseId = parseInt(form.courseId.value, 10);
        const studentIds = form.studentIds.value.split(',').map(id => parseInt(id.trim(), 10)).filter(id => !isNaN(id));
        
        if (studentIds.length === 0) {
            this.showNotification('Please enter valid student IDs', 'error');
            return;
        }
        
        const payload = { studentIds, courseId };
        
        try {
            const response = await fetch(`${this.apiBase}/enrollments/bulk`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showNotification(data.message || `Successfully enrolled ${data.enrolled?.length || studentIds.length} students`, 'success');
                this.closeModal();
            } else {
                this.showNotification(data.error || 'Bulk enroll failed', 'error');
            }
        } catch (error) {
            console.error('Error processing bulk enrollment:', error);
            this.showNotification('Network error. Please try again.', 'error');
        }
    }

    showModal(title, content) {
        const modalOverlay = document.getElementById('modalOverlay');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');
        
        modalTitle.textContent = title;
        modalBody.innerHTML = content;
        modalOverlay.style.display = 'flex';
    }

    closeModal() {
        const modalOverlay = document.getElementById('modalOverlay');
        modalOverlay.style.display = 'none';
    }

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    }
}

// Initialize admin dashboard
let adminDashboard;
document.addEventListener('DOMContentLoaded', () => {
    adminDashboard = new AdminDashboard();
});
