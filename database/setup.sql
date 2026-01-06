-- Training Institute Database Setup
-- Run this script in MySQL to create the database and tables

-- Create database
CREATE DATABASE IF NOT EXISTS training_institute;
USE training_institute;

-- Users table (for authentication and user management)
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role ENUM('admin', 'trainer', 'student') NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Courses table
CREATE TABLE courses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    duration_weeks INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Modules table
CREATE TABLE modules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    duration_hours INT,
    order_index INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

-- Module Trainers table (many-to-many relationship between modules and trainers)
CREATE TABLE module_trainers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    module_id INT NOT NULL,
    trainer_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
    FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_module_trainer (module_id, trainer_id)
);

-- Weekly schedules table
CREATE TABLE weekly_schedules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    week_start_date DATE NOT NULL,
    week_end_date DATE NOT NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- Time slots table (4 slots per day: 8-11, 11-14, 14-17, 17-20)
CREATE TABLE time_slots (
    id INT PRIMARY KEY AUTO_INCREMENT,
    schedule_id INT NOT NULL,
    day_of_week ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday') NOT NULL,
    time_slot ENUM('morning', 'late_morning', 'afternoon', 'evening') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    trainer_id INT,
    module_id INT,
    is_allocated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (schedule_id) REFERENCES weekly_schedules(id) ON DELETE CASCADE,
    FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE SET NULL
);

-- Student enrollments table
CREATE TABLE enrollments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('active', 'completed', 'dropped') DEFAULT 'active',
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    UNIQUE KEY unique_enrollment (student_id, course_id)
);

-- Password reset tokens table
CREATE TABLE password_reset_tokens (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    token VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_modules_course_id ON modules(course_id);
CREATE INDEX idx_module_trainers_module_id ON module_trainers(module_id);
CREATE INDEX idx_module_trainers_trainer_id ON module_trainers(trainer_id);
CREATE INDEX idx_time_slots_schedule_id ON time_slots(schedule_id);
CREATE INDEX idx_time_slots_trainer_id ON time_slots(trainer_id);
CREATE INDEX idx_enrollments_student_id ON enrollments(student_id);
CREATE INDEX idx_enrollments_course_id ON enrollments(course_id);

-- Insert default admin user (password: urmila)
-- Note: Password is hashed using bcrypt with salt rounds 10
INSERT INTO users (email, password, first_name, last_name, role) VALUES 
('admin1@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Admin', 'User', 'admin');

-- Insert sample courses
INSERT INTO courses (name, description, duration_weeks) VALUES 
('Web Development', 'Complete web development course covering HTML, CSS, JavaScript, and backend technologies', 12),
('Data Science', 'Comprehensive data science course with Python, machine learning, and analytics', 16),
('Mobile App Development', 'Mobile app development using React Native and Flutter', 14),
('Digital Marketing', 'Digital marketing strategies and tools for modern businesses', 8);

-- Insert sample modules for Web Development course
INSERT INTO modules (course_id, name, description, duration_hours, order_index) VALUES 
(1, 'HTML Fundamentals', 'Introduction to HTML5 and semantic markup', 12, 1),
(1, 'CSS Styling', 'CSS3, Flexbox, Grid, and responsive design', 18, 2),
(1, 'JavaScript Basics', 'JavaScript fundamentals, ES6+, DOM manipulation', 24, 3),
(1, 'Node.js Backend', 'Server-side JavaScript with Node.js and Express', 30, 4),
(1, 'Database Integration', 'MySQL, MongoDB, and database design', 20, 5),
(1, 'React Frontend', 'React.js for building modern user interfaces', 36, 6);

-- Insert sample modules for Data Science course
INSERT INTO modules (course_id, name, description, duration_hours, order_index) VALUES 
(2, 'Python Basics', 'Python programming fundamentals', 20, 1),
(2, 'Data Analysis with Pandas', 'Data manipulation and analysis using Pandas', 25, 2),
(2, 'Data Visualization', 'Matplotlib, Seaborn, and Plotly for data visualization', 18, 3),
(2, 'Machine Learning', 'Scikit-learn, supervised and unsupervised learning', 40, 4),
(2, 'Deep Learning', 'Neural networks with TensorFlow and Keras', 35, 5);

-- Insert sample trainers
INSERT INTO users (email, password, first_name, last_name, role, phone) VALUES 
('trainer1@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'John', 'Smith', 'trainer', '+1234567890'),
('trainer2@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Sarah', 'Johnson', 'trainer', '+1234567891'),
('trainer3@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Mike', 'Davis', 'trainer', '+1234567892');

-- Insert sample students
INSERT INTO users (email, password, first_name, last_name, role, phone) VALUES 
('student1@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Alice', 'Brown', 'student', '+1234567893'),
('student2@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Bob', 'Wilson', 'student', '+1234567894'),
('student3@training.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Carol', 'Garcia', 'student', '+1234567895');

-- Insert sample enrollments
INSERT INTO enrollments (student_id, course_id) VALUES 
(4, 1), 
(5, 1), 
(6, 2); 

-- Create a sample weekly schedule
INSERT INTO weekly_schedules (week_start_date, week_end_date, created_by) VALUES 
('2024-01-01', '2024-01-07', 1);

-- Insert time slots for the sample schedule (Monday to Friday, 4 slots per day)
INSERT INTO time_slots (schedule_id, day_of_week, time_slot, start_time, end_time) VALUES 
(1, 'monday', 'morning', '08:00:00', '11:00:00'),
(1, 'monday', 'late_morning', '11:00:00', '14:00:00'),
(1, 'monday', 'afternoon', '14:00:00', '17:00:00'),
(1, 'monday', 'evening', '17:00:00', '20:00:00'),

(1, 'tuesday', 'morning', '08:00:00', '11:00:00'),
(1, 'tuesday', 'late_morning', '11:00:00', '14:00:00'),
(1, 'tuesday', 'afternoon', '14:00:00', '17:00:00'),
(1, 'tuesday', 'evening', '17:00:00', '20:00:00'),

(1, 'wednesday', 'morning', '08:00:00', '11:00:00'),
(1, 'wednesday', 'late_morning', '11:00:00', '14:00:00'),
(1, 'wednesday', 'afternoon', '14:00:00', '17:00:00'),
(1, 'wednesday', 'evening', '17:00:00', '20:00:00'),

(1, 'thursday', 'morning', '08:00:00', '11:00:00'),
(1, 'thursday', 'late_morning', '11:00:00', '14:00:00'),
(1, 'thursday', 'afternoon', '14:00:00', '17:00:00'),
(1, 'thursday', 'evening', '17:00:00', '20:00:00'),

(1, 'friday', 'morning', '08:00:00', '11:00:00'),
(1, 'friday', 'late_morning', '11:00:00', '14:00:00'),
(1, 'friday', 'afternoon', '14:00:00', '17:00:00'),
(1, 'friday', 'evening', '17:00:00', '20:00:00');

-- Allocate some sample slots
UPDATE time_slots SET trainer_id = 2, module_id = 1, is_allocated = TRUE WHERE id = 1; 
UPDATE time_slots SET trainer_id = 2, module_id = 2, is_allocated = TRUE WHERE id = 5; 
UPDATE time_slots SET trainer_id = 3, module_id = 3, is_allocated = TRUE WHERE id = 9; 
UPDATE time_slots SET trainer_id = 3, module_id = 4, is_allocated = TRUE WHERE id = 13; 
UPDATE time_slots SET trainer_id = 4, module_id = 7, is_allocated = TRUE WHERE id = 17; 

-- Assign trainers to modules (sample data)
INSERT INTO module_trainers (module_id, trainer_id) VALUES 
(1, 2), -- John Smith teaches HTML Fundamentals
(2, 2), -- John Smith teaches CSS Styling
(3, 3), -- Sarah Johnson teaches JavaScript Basics
(4, 3), -- Sarah Johnson teaches Node.js Backend
(5, 4), -- Mike Davis teaches Database Integration
(6, 2), -- John Smith teaches React Frontend
(7, 3), -- Sarah Johnson teaches Python Basics
(8, 4), -- Mike Davis teaches Data Analysis with Pandas
(9, 4); -- Mike Davis teaches Data Visualization

-- Show success message
SELECT 'Database setup completed successfully!' as message;
SELECT 'Default admin credentials: admin1@training.com / admin123' as admin_info;
SELECT 'Default trainer credentials: trainer1@training.com / admin123' as trainer_info;
SELECT 'Default student credentials: student1@training.com / admin123' as student_info;
