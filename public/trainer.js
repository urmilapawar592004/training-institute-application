'use strict';
(function(){
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if(!token || !user || user.role !== 'trainer'){
        window.location.href = '/';
        return;
    }
    const displayName = ((user.firstName || '') + ' ' + (user.lastName || '')).trim() || user.email;
    const trainerNameEl = document.getElementById('trainerName');
    const trainerEmailEl = document.getElementById('trainerEmail');
    if (trainerNameEl) trainerNameEl.textContent = displayName;
    if (trainerEmailEl) trainerEmailEl.textContent = user.email;
    const headerName = document.getElementById('trainerNameHeader');
    if (headerName) headerName.textContent = displayName;

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(){
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/';
        });
    }

    const weekSelect = document.getElementById('weekSelect');
    const timetableEl = document.getElementById('timetable');
    const scheduleInfo = document.getElementById('scheduleInfo');
    const notification = document.getElementById('notification');
    let lastSchedule = null;

    // Navigation
    function showSection(section){
        document.querySelectorAll('.content-section').forEach(s=>s.style.display='none');
        document.querySelectorAll('.nav-item').forEach(i=>i.classList.remove('active'));
        const sectionEl = document.getElementById(section+'-section');
        if (sectionEl) sectionEl.style.display = 'block';
        const nav = document.querySelector(`.nav-item[data-section="${section}"]`);
        if(nav) nav.classList.add('active');
    }
    document.querySelectorAll('.nav-item').forEach(i=>{
        i.addEventListener('click', (e)=>{
            const sec = e.currentTarget.getAttribute('data-section');
            showSection(sec);
            if (sec === 'students') {
                loadStudents();
            }
        });
    });

    function showNotification(message, type = 'info'){
        if(!notification) return;
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.add('show');
        setTimeout(()=>notification.classList.remove('show'), 3000);
    }

    function renderTimetable(classesByDay){
        const days = ['monday','tuesday','wednesday','thursday','friday'];
        const dayLabels = {monday:'Mon',tuesday:'Tue',wednesday:'Wed',thursday:'Thu',friday:'Fri'};
        const slots = [
            {key:'morning', label:'08:00 - 11:00'},
            {key:'late_morning', label:'11:00 - 14:00'},
            {key:'afternoon', label:'14:00 - 17:00'},
            {key:'evening', label:'17:00 - 20:00'}
        ];

        let html = '<thead><tr><th class="time-header">Time</th>' + days.map(d=>`<th>${dayLabels[d]}</th>`).join('') + '</tr></thead><tbody>';
        for(const slot of slots){
            html += `<tr><th class="time-header">${slot.label}</th>`;
            for(const d of days){
                const items = (classesByDay[d]||[]).filter(x=>x.timeSlot===slot.key);
                if(items.length){
                    const c = items[0];
                    html += `<td><div class="class-slot allocated"><div class="module-name">${c.module.name}</div><div class="trainer-name">${c.course.name}</div></div></td>`;
                } else {
                    html += '<td></td>';
                }
            }
            html += '</tr>';
        }
        html += '</tbody>';
        if (timetableEl) timetableEl.innerHTML = html;
    }

    function renderOverview(classesByDay, weekInfo){
        const quick = document.getElementById('quickStats');
        const days = ['monday','tuesday','wednesday','thursday','friday'];
        const all = days.flatMap(d => (classesByDay[d]||[]));
        const totalClasses = all.length;
        const courses = new Set(all.map(c=>c.course?.id || c.course?.name));
        const todayKey = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][new Date().getDay()];
        const todayCount = (classesByDay[todayKey]||[]).length;
        if (quick) quick.innerHTML = `
            <div class="summary-card"><i class="fas fa-calendar-check"></i><span>${totalClasses} Classes This Week</span></div>
            <div class="summary-card"><i class="fas fa-book"></i><span>${courses.size} Courses</span></div>
            <div class="summary-card"><i class="fas fa-clock"></i><span>${todayCount} Today</span></div>
            <div class="summary-card"><i class="fas fa-percent"></i><span>Attendance: N/A</span></div>
        `;

        const now = new Date();
        const upcomingEl = document.getElementById('upcomingClasses');
        const weekStart = weekInfo?.weekStartDate ? new Date(weekInfo.weekStartDate) : null;
        const mapDayToIndex = {monday:1,tuesday:2,wednesday:3,thursday:4,friday:5};
        const upcoming = [];
        for(const d of ['monday','tuesday','wednesday','thursday','friday']){
            for(const c of (classesByDay[d]||[])){
                if(!weekStart) continue;
                const date = new Date(weekStart);
                const dayOffset = mapDayToIndex[d]-1;
                date.setDate(date.getDate()+dayOffset);
                const [h,m] = String(c.startTime||'08:00:00').split(':');
                date.setHours(parseInt(h||'8',10), parseInt(m||'0',10), 0, 0);
                upcoming.push({dt: date, item: c});
            }
        }
        upcoming.sort((a,b)=>a.dt-b.dt);
        const nextThree = upcoming.filter(x=>x.dt>=now).slice(0,3);
        if (upcomingEl) upcomingEl.innerHTML = nextThree.length ? nextThree.map(x=>`
            <div class="class-slot allocated" style="margin-bottom:8px;">
                <div><strong>${x.item.module.name}</strong> • ${x.item.course.name}</div>
                <div class="text-muted">${x.dt.toLocaleString()}</div>
            </div>
        `).join('') : '<p class="text-muted">No upcoming classes.</p>';

        const todayEl = document.getElementById('todaySchedule');
        const todays = (classesByDay[todayKey]||[]);
        if (todayEl) todayEl.innerHTML = todays.length ? todays.map(c=>`
            <div class="class-slot allocated" style="margin-bottom:8px;">
                <div><strong>${c.module.name}</strong> • ${c.course.name}</div>
                <div class="text-muted">${c.startTime} - ${c.endTime}</div>
            </div>
        `).join('') : '<p class="text-muted">No classes today.</p>';
    }

    function renderCourses(classesByDay){
        const coursesEl = document.getElementById('coursesList');
        const uniqueMap = new Map();
        const days = ['monday','tuesday','wednesday','thursday','friday'];
        for(const d of days){
            for(const cls of (classesByDay[d]||[])){
                const ckey = cls.course.id || cls.course.name;
                if(!uniqueMap.has(ckey)) uniqueMap.set(ckey, { course: cls.course, modules: new Map() });
                const entry = uniqueMap.get(ckey);
                const mkey = cls.module.id || cls.module.name;
                if(!entry.modules.has(mkey)) entry.modules.set(mkey, cls.module);
            }
        }
        const items = Array.from(uniqueMap.values());
        if(!items.length){
            if (coursesEl) coursesEl.innerHTML = '<p class="text-muted">No assigned courses for the selected week.</p>';
            return;
        }
        if (coursesEl) coursesEl.innerHTML = items.map(it => `
            <div class="course-card">
                <div class="course-card-header">
                    <h3>${it.course.name}</h3>
                </div>
                <div class="course-info">
                    <div class="info-item"><i class="fas fa-list"></i><span><strong>Modules:</strong> ${Array.from(it.modules.values()).length}</span></div>
                </div>
                <div class="modules-section" style="margin-top:8px;">
                    ${Array.from(it.modules.values()).map(m=>`<div class="trainer-badge"><i class="fas fa-book"></i> ${m.name}</div>`).join('')}
                </div>
            </div>
        `).join('');
    }

    function loadWeeks(){
        return fetch('/api/timetable/trainer/' + user.id + '/weeks', { headers: { 'Authorization': 'Bearer ' + token }})
          .then(r => r.ok ? r.json() : Promise.reject())
          .then(data => {
              if (!weekSelect) return null;
              weekSelect.innerHTML = '';
              data.weeks.forEach(w => {
                  const opt = document.createElement('option');
                  opt.value = w.id;
                  opt.textContent = `${new Date(w.weekStartDate).toLocaleDateString()} - ${new Date(w.weekEndDate).toLocaleDateString()}`;
                  weekSelect.appendChild(opt);
              });
              return data.weeks?.[0]?.id || null;
          })
          .catch(() => null);
    }

    function loadSchedule(weekId){
        const url = '/api/timetable/trainer/' + user.id + (weekId ? ('?weekId='+weekId) : '');
        return fetch(url, { headers: { 'Authorization': 'Bearer ' + token }})
          .then(r => r.ok ? r.json() : Promise.reject())
          .then(data => {
              if(data.schedule?.weekInfo){
                  const s = data.schedule.weekInfo;
                  if (scheduleInfo) scheduleInfo.textContent = `Week: ${new Date(s.weekStartDate).toLocaleDateString()} - ${new Date(s.weekEndDate).toLocaleDateString()}`;
              } else {
                  if (scheduleInfo) scheduleInfo.textContent = 'No active schedule found';
              }
              const classes = data.schedule?.classes || {};
              lastSchedule = { classes, weekInfo: data.schedule?.weekInfo };
              renderTimetable(classes);
              renderCourses(classes);
              renderOverview(classes, data.schedule?.weekInfo || null);
          })
          .catch(() => {
              if (scheduleInfo) scheduleInfo.textContent = 'No schedule available.';
              if (timetableEl) timetableEl.innerHTML = '';
              const cEl = document.getElementById('coursesList');
              if (cEl) cEl.innerHTML = '';
          });
    }

    // Students
    function renderStudents(data){
        const container = document.getElementById('studentsContent');
        if(!data || !data.courses || data.courses.length === 0){
            if (container) container.innerHTML = '<p class="text-muted">No students found for your assigned courses.</p>';
            return;
        }
        if (container) container.innerHTML = data.courses.map(c => `
            <div class="course-card">
                <div class="course-card-header">
                    <h3>${c.courseName}</h3>
                    <span class="badge badge-secondary">${c.students.length} students</span>
                </div>
                <div class="table-responsive">
                    <table class="timetable">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Status</th>
                                <th>Enrolled</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${c.students.map(s => `
                                <tr>
                                    <td>${s.firstName} ${s.lastName}</td>
                                    <td>${s.email}</td>
                                    <td>${s.phone || '-'}</td>
                                    <td>${s.status}</td>
                                    <td>${s.enrolledAt ? new Date(s.enrolledAt).toLocaleDateString() : '-'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `).join('');
    }

    function loadStudents(){
        const el = document.getElementById('studentsContent');
        if (el) el.innerHTML = '<div class="text-muted">Loading students...</div>';
        return fetch('/api/enrollments/trainer/' + user.id + '/students', { headers: { 'Authorization': 'Bearer ' + token }})
          .then(r => r.ok ? r.json() : r.json().then(x=>Promise.reject(x)))
          .then(data => renderStudents(data))
          .catch(() => {
              if (el) el.innerHTML = '<p class="text-muted">Failed to load students.</p>';
          });
    }

    // Profile
    function renderProfile(profile){
        const el = document.getElementById('profileContent');
        if (!el) return;
        el.innerHTML = `
            <div class="profile-info">
                <div class="profile-avatar"><i class="fas fa-user-circle"></i></div>
                <div class="profile-details">
                    <h3>${profile.firstName || ''} ${profile.lastName || ''}</h3>
                    <p><strong>Email:</strong> ${profile.email}</p>
                    <p><strong>Phone:</strong> ${profile.phone || 'Not provided'}</p>
                    <p><strong>Member since:</strong> ${profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : '-'}</p>
                </div>
            </div>
        `;
    }

    function loadProfile(){
        return fetch('/api/users/profile', { headers: { 'Authorization': 'Bearer ' + token }})
          .then(r => r.ok ? r.json() : Promise.reject())
          .then(data => renderProfile(data.user || data.data?.user || {}))
          .catch(()=>{
              const el = document.getElementById('profileContent');
              if (el) el.innerHTML = '<div class="text-muted">Failed to load profile.</div>';
          });
    }

    function openEditProfile(){
        fetch('/api/users/profile', { headers: { 'Authorization': 'Bearer ' + token }})
          .then(r=>r.ok?r.json():Promise.reject())
          .then(data => {
              const u = data.user || data.data?.user || {};
              const ef = document.getElementById('editFirstName');
              const eln = document.getElementById('editLastName');
              const ep = document.getElementById('editPhone');
              if (ef) ef.value = u.firstName || '';
              if (eln) eln.value = u.lastName || '';
              if (ep) ep.value = u.phone || '';
              const overlay = document.getElementById('modalOverlay');
              if (overlay) overlay.style.display = 'flex';
          })
          .catch(()=> showNotification('Failed to open profile', 'error'));
    }

    function closeModal(){
        const overlay = document.getElementById('modalOverlay');
        if (overlay) overlay.style.display = 'none';
    }

    const editBtn = document.getElementById('editProfileBtn');
    if (editBtn) editBtn.addEventListener('click', openEditProfile);

    const changePwdBtn = document.getElementById('changePasswordBtn');
    if (changePwdBtn) changePwdBtn.addEventListener('click', function(){
        const title = document.getElementById('modalTitle');
        if (title) title.textContent = 'Change Password';
        const editForm = document.getElementById('editProfileForm');
        if (editForm) editForm.style.display = 'none';
        const form = document.getElementById('changePasswordForm');
        if (form) {
            form.reset();
            form.style.display = 'block';
        }
        const overlay = document.getElementById('modalOverlay');
        if (overlay) overlay.style.display = 'flex';
    });

    const cancelEditBtn = document.getElementById('cancelEditBtn');
    if (cancelEditBtn) cancelEditBtn.addEventListener('click', closeModal);
    const modalClose = document.getElementById('modalClose');
    if (modalClose) modalClose.addEventListener('click', closeModal);

    const editProfileForm = document.getElementById('editProfileForm');
    if (editProfileForm) editProfileForm.addEventListener('submit', function(e){
        e.preventDefault();
        const form = e.target;
        const payload = {
            firstName: form.firstName.value.trim(),
            lastName: form.lastName.value.trim(),
            phone: form.phone.value.trim()
        };
        fetch('/api/users/profile', {
            method: 'PUT',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(r => r.ok ? r.json() : r.json().then(x=>Promise.reject(x)))
          .then(() => {
              showNotification('Profile updated', 'success');
              closeModal();
              loadProfile();
          })
          .catch(()=> showNotification('Failed to update profile', 'error'));
    });

    const cancelChangePwdBtn = document.getElementById('cancelChangePwdBtn');
    if (cancelChangePwdBtn) cancelChangePwdBtn.addEventListener('click', closeModal);

    const changePasswordForm = document.getElementById('changePasswordForm');
    if (changePasswordForm) changePasswordForm.addEventListener('submit', function(e){
        e.preventDefault();
        const form = e.target;
        const currentPassword = form.currentPassword.value;
        const newPassword = form.newPassword.value;
        const confirmPassword = form.confirmPassword.value;
        if(newPassword !== confirmPassword){
            showNotification('New password and confirmation do not match', 'error');
            return;
        }
        fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentPassword, newPassword })
        }).then(r => r.ok ? r.json() : r.json().then(x=>Promise.reject(x)))
          .then(() => { showNotification('Password updated', 'success'); closeModal(); })
          .catch(() => showNotification('Failed to update password', 'error'));
    });

    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', function(){
        if (weekSelect) loadSchedule(weekSelect.value);
    });

    if (weekSelect) weekSelect.addEventListener('change', function(){
        loadSchedule(weekSelect.value);
    });

    let firstWeekIdCache = null;
    loadWeeks().then((firstWeekId) => {
        firstWeekIdCache = firstWeekId;
        return loadSchedule(weekSelect && weekSelect.value || firstWeekId);
    }).then(() => {
        loadProfile();
        if(lastSchedule){
            renderOverview(lastSchedule.classes, lastSchedule.weekInfo || null);
            renderCourses(lastSchedule.classes);
        }
    });

    setInterval(() => {
        loadSchedule(weekSelect && (weekSelect.value || firstWeekIdCache));
    }, 120000);
})();
