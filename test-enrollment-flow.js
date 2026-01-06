// Test the new enrollment flow

async function testEnrollmentFlow() {
    try {
        // Login as admin
        console.log('🔐 Logging in as admin...');
        const loginResponse = await fetch('http://localhost:3001/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'admin1@training.com',
                password: 'urmila'
            })
        });

        if (!loginResponse.ok) {
            console.log('❌ Login failed');
            return;
        }

        const loginData = await loginResponse.json();
        const token = loginData.token;
        console.log('✅ Login successful');

        // Test 1: Get all students
        console.log('\n👨‍🎓 Testing Get All Students...');
        const studentsResponse = await fetch('http://localhost:3001/api/users/students', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (studentsResponse.ok) {
            const studentsData = await studentsResponse.json();
            console.log('✅ Students retrieved:', studentsData.students.length);
            console.log('Sample students:', studentsData.students.slice(0, 3).map(s => `${s.firstName} ${s.lastName} (${s.email})`));
        } else {
            console.log('❌ Failed to get students');
        }

        // Test 2: Get all courses
        console.log('\n📚 Testing Get All Courses...');
        const coursesResponse = await fetch('http://localhost:3002/api/courses');

        if (coursesResponse.ok) {
            const coursesData = await coursesResponse.json();
            console.log('✅ Courses retrieved:', coursesData.courses.length);
            console.log('Sample courses:', coursesData.courses.slice(0, 3).map(c => c.name));
        } else {
            console.log('❌ Failed to get courses');
        }

        // Test 3: Get course details
        console.log('\n📖 Testing Get Course Details...');
        const courseDetailResponse = await fetch('http://localhost:3002/api/courses/1');

        if (courseDetailResponse.ok) {
            const courseDetailData = await courseDetailResponse.json();
            console.log('✅ Course details retrieved:', courseDetailData.course.name);
        } else {
            console.log('❌ Failed to get course details');
        }

        // Test 4: Get enrollments for a course
        console.log('\n📋 Testing Get Course Enrollments...');
        const enrollmentsResponse = await fetch('http://localhost:3004/api/enrollments/course/1/students', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (enrollmentsResponse.ok) {
            const enrollmentsData = await enrollmentsResponse.json();
            console.log('✅ Course enrollments retrieved:', enrollmentsData.enrollments.length);
        } else {
            console.log('❌ Failed to get course enrollments');
        }

        // Test 5: Test bulk enrollment
        console.log('\n👥 Testing Bulk Enrollment...');
        const bulkEnrollResponse = await fetch('http://localhost:3004/api/enrollments/bulk', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                studentIds: [4, 5], // Test with some student IDs
                courseId: 1
            })
        });

        if (bulkEnrollResponse.ok) {
            const bulkEnrollData = await bulkEnrollResponse.json();
            console.log('✅ Bulk enrollment successful:', bulkEnrollData.message);
        } else {
            const errorData = await bulkEnrollResponse.json();
            console.log('❌ Bulk enrollment failed:', errorData.error);
        }

        console.log('\n🎉 Enrollment flow test completed!');

    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

testEnrollmentFlow();
