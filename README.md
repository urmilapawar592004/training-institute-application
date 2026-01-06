# Training Institute Application

A comprehensive web-based training institute application built with microservices architecture using Node.js, Express, MySQL, and modern frontend technologies.

## Features

### Admin Features
- **User Management**: View and manage trainers and students
- **Course Management**: Create and manage courses with modules
- **Trainer Assignment**: Assign trainers to specific course modules ⭐ NEW
- **Schedule Management**: Create weekly schedules and allocate time slots
- **Enrollment Management**: Enroll students in courses (individual and bulk)
- **Bulk Operations**: Upload students via CSV/Excel files

### Student Features
- **Personal Timetable**: View weekly class schedule
- **Course Information**: View enrolled courses and progress
- **Profile Management**: Update personal information

### System Features
- **Authentication**: Secure JWT-based authentication
- **Role-Based Access**: Admin, Trainer, and Student roles
- **Microservices Architecture**: Scalable and maintainable
- **API Gateway**: Centralized routing and authentication
- **Responsive Design**: Works on desktop and mobile devices

## Architecture

The application follows a microservices architecture with the following services:

1. **Authentication Service** (Port 3001) - User management and authentication
2. **Course Service** (Port 3002) - Course and module management
3. **Schedule Service** (Port 3003) - Weekly schedule and time slot management
4. **Enrollment Service** (Port 3004) - Student course enrollments
5. **Timetable Service** (Port 3005) - Student timetable generation
6. **API Gateway** (Port 3000) - Central routing and authentication

## Prerequisites

- Node.js (v14 or higher)
- MySQL (v8.0 or higher)
- npm or yarn package manager

## Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd nexanova2
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install dependencies for all services
npm run install-all
```

### 3. Database Setup

#### Create Database
```bash
# Connect to MySQL
mysql -u root -p

# Run the setup script
source database/setup.sql
```

Or manually execute the SQL commands from `database/setup.sql` in your MySQL client.

#### Configure Database Connection
Create a `.env` file in the root directory:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=training_institute
DB_USER=root
DB_PASSWORD=your_mysql_password

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here_make_it_long_and_secure
JWT_EXPIRES_IN=24h

# API Gateway Configuration
GATEWAY_PORT=3000
AUTH_SERVICE_URL=http://localhost:3001
COURSE_SERVICE_URL=http://localhost:3002
SCHEDULE_SERVICE_URL=http://localhost:3003
ENROLLMENT_SERVICE_URL=http://localhost:3004
TIMETABLE_SERVICE_URL=http://localhost:3005

# Service Ports
AUTH_SERVICE_PORT=3001
COURSE_SERVICE_PORT=3002
SCHEDULE_SERVICE_PORT=3003
ENROLLMENT_SERVICE_PORT=3004
TIMETABLE_SERVICE_PORT=3005

# CORS Configuration
CORS_ORIGIN=http://localhost:3000

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
```

### 4. Create Upload Directory
```bash
mkdir uploads
```

## Running the Application

### Option 1: Start All Services at Once
```bash
npm run start-all
```

### Option 2: Start Services Individually

#### Terminal 1 - API Gateway
```bash
cd api-gateway
npm start
```

#### Terminal 2 - Auth Service
```bash
cd services/auth-service
npm start
```

#### Terminal 3 - Course Service
```bash
cd services/course-service
npm start
```

#### Terminal 4 - Schedule Service
```bash
cd services/schedule-service
npm start
```

#### Terminal 5 - Enrollment Service
```bash
cd services/enrollment-service
npm start
```

#### Terminal 6 - Timetable Service
```bash
cd services/timetable-service
npm start
```

## Accessing the Application

- **Main Application**: http://localhost:3000
- **Admin Panel**: http://localhost:3000/admin
- **Student Portal**: http://localhost:3000/student

## Default Credentials

After running the database setup, you can use these default credentials:

### Admin
- **Email**: admin@training.com
- **Password**: admin123

### Trainer
- **Email**: trainer1@training.com
- **Password**: admin123

### Student
- **Email**: student1@training.com
- **Password**: admin123

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/forgot-password` - Password reset
- `GET /api/auth/verify` - Verify token

### User Management (Admin only)
- `GET /api/users/trainers` - List all trainers
- `GET /api/users/students` - List all students
- `POST /api/users/bulk-upload` - Bulk upload students
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile

### Courses
- `GET /api/courses` - List all courses
- `GET /api/courses/:id` - Get course details
- `GET /api/courses/:id/modules` - Get course modules
- `POST /api/courses` - Create course (Admin)
- `POST /api/courses/:id/modules` - Add module (Admin)
- `PUT /api/courses/:id` - Update course (Admin)
- `DELETE /api/courses/:id` - Delete course (Admin)

### Schedule
- `GET /api/schedule` - List all schedules (Admin)
- `POST /api/schedule` - Create weekly schedule (Admin)
- `GET /api/schedule/:weekId` - Get schedule details
- `PUT /api/schedule/slot/:slotId` - Allocate time slot (Admin)
- `GET /api/schedule/:weekId/available-slots` - Get available slots (Admin)

### Enrollments
- `POST /api/enrollments` - Enroll student (Admin)
- `POST /api/enrollments/bulk` - Bulk enroll students (Admin)
- `GET /api/enrollments/student/:studentId/courses` - Get student courses
- `GET /api/enrollments/course/:courseId/students` - Get course students (Admin)
- `PUT /api/enrollments/:id/status` - Update enrollment status (Admin)
- `GET /api/enrollments/statistics` - Get enrollment statistics (Admin)

### Timetable
- `GET /api/timetable/student/:studentId` - Get student timetable
- `GET /api/timetable/student/:studentId/weeks` - Get available weeks
- `GET /api/timetable/trainer/:trainerId` - Get trainer schedule

## File Upload Format

For bulk student upload, use CSV or Excel files with the following columns:

### CSV Format
```csv
email,firstName,lastName,phone,address
student1@example.com,John,Doe,+1234567890,123 Main St
student2@example.com,Jane,Smith,,456 Oak Ave
```

### Excel Format
| email | firstName | lastName | phone | address |
|-------|-----------|----------|-------|---------|
| student1@example.com | John | Doe | +1234567890 | 123 Main St |
| student2@example.com | Jane | Smith | | 456 Oak Ave |

## Development

### Project Structure
```
nexanova2/
├── api-gateway/          # API Gateway service
├── services/
│   ├── auth-service/     # Authentication service
│   ├── course-service/   # Course management service
│   ├── schedule-service/ # Schedule management service
│   ├── enrollment-service/ # Enrollment service
│   └── timetable-service/ # Timetable service
├── public/               # Frontend files
├── config/              # Shared configuration
├── database/            # Database setup files
├── uploads/             # File upload directory
└── package.json         # Root package.json
```

### Adding New Features

1. **New Service**: Create a new directory in `services/` with its own `package.json`
2. **New API Endpoints**: Add routes to the appropriate service
3. **Frontend Changes**: Modify files in `public/` directory
4. **Database Changes**: Update `database/setup.sql`

### Environment Variables

All services use the same `.env` file. Make sure to update the configuration when deploying to production.

## Troubleshooting

### Common Issues

1. **Port Already in Use**
   - Check if ports 3000-3005 are available
   - Kill existing processes or change port numbers in `.env`

2. **Database Connection Failed**
   - Verify MySQL is running
   - Check database credentials in `.env`
   - Ensure database exists and is accessible

3. **Services Not Starting**
   - Check if all dependencies are installed
   - Verify `.env` file exists and has correct values
   - Check console logs for specific error messages

4. **Authentication Issues**
   - Verify JWT_SECRET is set in `.env`
   - Check if token is being sent in Authorization header
   - Ensure user has correct role permissions

### Logs

Each service logs to the console. For production, consider using a proper logging service like Winston.

## Security Considerations

- Change default passwords in production
- Use strong JWT secrets
- Implement HTTPS in production
- Validate all file uploads
- Use environment variables for sensitive data
- Implement rate limiting for API endpoints

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Documentation

### New Features (v1.0)
- **Trainer Management System**: Assign trainers to course modules
- **Fixed Student Enrollments**: Improved enrollment management interface

For detailed information, see:
- **[IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md)** - Comprehensive technical guide for new features
- **[ADMIN_QUICK_START.md](./ADMIN_QUICK_START.md)** - Quick reference guide for admin users
- **[CHANGES_SUMMARY.md](./CHANGES_SUMMARY.md)** - Summary of all changes made

## Support

For support and questions, please contact the development team or create an issue in the repository.
