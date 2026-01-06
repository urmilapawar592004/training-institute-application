const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createProxyMiddleware } = require('http-proxy-middleware');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const app = express();
const PORT = process.env.GATEWAY_PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files (frontend)
app.use(express.static(path.join(__dirname, '../public')));

// Service URLs
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const COURSE_SERVICE_URL = process.env.COURSE_SERVICE_URL || 'http://localhost:3002';
const SCHEDULE_SERVICE_URL = process.env.SCHEDULE_SERVICE_URL || 'http://localhost:3003';
const ENROLLMENT_SERVICE_URL = process.env.ENROLLMENT_SERVICE_URL || 'http://localhost:3004';
const TIMETABLE_SERVICE_URL = process.env.TIMETABLE_SERVICE_URL || 'http://localhost:3005';

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// Middleware to check if user is admin
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
};

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        service: 'api-gateway', 
        timestamp: new Date().toISOString(),
        services: {
            auth: AUTH_SERVICE_URL,
            course: COURSE_SERVICE_URL,
            schedule: SCHEDULE_SERVICE_URL,
            enrollment: ENROLLMENT_SERVICE_URL,
            timetable: TIMETABLE_SERVICE_URL
        }
    });
});

// Authentication routes (no authentication required)
app.use('/api/auth', createProxyMiddleware({
    target: AUTH_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/auth': '/api/auth'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Restream parsed JSON body so the downstream service receives it
        if (req.body && Object.keys(req.body).length) {
            const bodyData = JSON.stringify(req.body);
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
            proxyReq.write(bodyData);
        }
    },
    onError: (err, req, res) => {
        console.error('Auth service error:', err);
        res.status(503).json({ error: 'Authentication service unavailable' });
    }
}));

// User management routes (requires authentication)
app.use('/api/users', authenticateToken, createProxyMiddleware({
    target: AUTH_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/users': '/api/users'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Forward authorization header for downstream auth checks
        if (req.headers.authorization) {
            proxyReq.setHeader('authorization', req.headers.authorization);
        }
        // Restream parsed JSON body so the downstream service receives it
        if (req.body && Object.keys(req.body).length) {
            const bodyData = JSON.stringify(req.body);
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
            proxyReq.write(bodyData);
        }
    },
    onError: (err, req, res) => {
        console.error('Auth service error:', err);
        res.status(503).json({ error: 'User management service unavailable' });
    }
}));

// Course routes (public read access, admin write access)
app.use('/api/courses', createProxyMiddleware({
    target: COURSE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/courses': '/api/courses'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Forward authorization header for protected routes
        if (req.headers.authorization) {
            proxyReq.setHeader('authorization', req.headers.authorization);
        }
        // Restream parsed JSON body so the downstream service receives it
        if (req.body && Object.keys(req.body).length) {
            const bodyData = JSON.stringify(req.body);
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
            proxyReq.write(bodyData);
        }
    },
    onError: (err, req, res) => {
        console.error('Course service error:', err);
        res.status(503).json({ error: 'Course service unavailable' });
    }
}));

// Schedule routes (admin access required for write operations)
app.use('/api/schedule', createProxyMiddleware({
    target: SCHEDULE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/schedule': '/api/schedule'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Forward authorization header
        if (req.headers.authorization) {
            proxyReq.setHeader('authorization', req.headers.authorization);
        }
        // Restream parsed JSON body so the downstream service receives it
        if (req.body && Object.keys(req.body).length) {
            const bodyData = JSON.stringify(req.body);
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
            proxyReq.write(bodyData);
        }
    },
    onError: (err, req, res) => {
        console.error('Schedule service error:', err);
        res.status(503).json({ error: 'Schedule service unavailable' });
    }
}));

// Enrollment routes (admin access required)
app.use('/api/enrollments', createProxyMiddleware({
    target: ENROLLMENT_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/enrollments': '/api/enrollments'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Forward authorization header
        if (req.headers.authorization) {
            proxyReq.setHeader('authorization', req.headers.authorization);
        }
        // Restream parsed JSON body so the downstream service receives it
        if (req.body && Object.keys(req.body).length) {
            const bodyData = JSON.stringify(req.body);
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
            proxyReq.write(bodyData);
        }
    },
    onError: (err, req, res) => {
        console.error('Enrollment service error:', err);
        res.status(503).json({ error: 'Enrollment service unavailable' });
    }
}));

// Timetable routes (authenticated access)
app.use('/api/timetable', createProxyMiddleware({
    target: TIMETABLE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/api/timetable': '/api/timetable'
    },
    onProxyReq: (proxyReq, req, res) => {
        // Forward authorization header
        if (req.headers.authorization) {
            proxyReq.setHeader('authorization', req.headers.authorization);
        }
    },
    onError: (err, req, res) => {
        console.error('Timetable service error:', err);
        res.status(503).json({ error: 'Timetable service unavailable' });
    }
}));

// Serve frontend routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Route aliases
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/admin.html'));
});

app.get('/admin-dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/admin.html'));
});

app.get('/student', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/student.html'));
});

app.get('/student-dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/student.html'));
});

app.get('/trainer', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/trainer.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Gateway error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        timestamp: new Date().toISOString()
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`API Gateway running on port ${PORT}`);
    console.log(`Frontend available at: http://localhost:${PORT}`);
    console.log(`Admin panel: http://localhost:${PORT}/admin`);
    console.log(`Student portal: http://localhost:${PORT}/student`);
});

module.exports = app;
