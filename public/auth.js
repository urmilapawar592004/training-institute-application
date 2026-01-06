// Authentication JavaScript
class AuthManager {
    constructor() {
        this.apiBase = 'http://localhost:3000/api';
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user') || 'null');
        
        this.init();
    }
    
   init() {
    this.bindEvents();
    this.checkAuth();
    this.updateTime();
    setInterval(() => this.updateTime(), 1000);
}
    
    bindEvents() {
        // Form submissions
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');
        const forgotPasswordForm = document.getElementById('forgotPasswordForm');
        if (loginForm) loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        if (registerForm) registerForm.addEventListener('submit', (e) => this.handleRegister(e));
        if (forgotPasswordForm) forgotPasswordForm.addEventListener('submit', (e) => this.handleForgotPassword(e));
        
        // Navigation
        const showRegister = document.getElementById('showRegister');
        const showLogin = document.getElementById('showLogin');
        const forgotPassword = document.getElementById('forgotPassword');
        const backToLogin = document.getElementById('backToLogin');
        if (showRegister) showRegister.addEventListener('click', (e) => this.showRegister(e));
        if (showLogin) showLogin.addEventListener('click', (e) => this.showLogin(e));
        if (forgotPassword) forgotPassword.addEventListener('click', (e) => this.showForgotPassword(e));
        if (backToLogin) backToLogin.addEventListener('click', (e) => this.showLogin(e));
    }
    
   async checkAuth() {
    // If we have a token and user in localStorage, try to validate it
    if (this.token && this.user) {
        try {
            const response = await fetch(`${this.apiBase}/users/me`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });
            
            if (response.ok) {
                const userData = await response.json();
                this.user = userData;
                localStorage.setItem('user', JSON.stringify(userData));
                this.redirectToDashboard();
                return;
            }
        } catch (error) {
            console.error('Auth check failed:', error);
        }
    }
    
    // If we get here, either no token/user or validation failed
    this.showLogin();
}
    
redirectToDashboard() {
    if (!this.user || !this.user.role) {
        this.showNotification('User role not found. Please log in again.', 'error');
        this.logout();
        return;
    }

    switch (this.user.role.toLowerCase()) {
        case 'admin':
            window.location.href = '/admin.html';
            break;
        case 'student':
            window.location.href = '/student.html';
            break;
        case 'trainer':
            window.location.href = '/trainer.html';
            break;
        default:
            this.showNotification('Access denied. Please contact administrator.', 'error');
            this.logout();
    }
}
    
    async handleLogin(e) {
    e.preventDefault();
    this.showLoading(true);
    
    try {
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        
        console.log('Login attempt with data:', data); // Log the login data
        
        const response = await fetch(`${this.apiBase}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: data.email,
                password: data.password
            })
        });
        
        const result = await response.json();
        console.log('Login response:', result); // Log the full response
        
        if (response.ok) {
            if (!result.token || !result.user) {
                throw new Error('Invalid response from server: Missing token or user data');
            }
            
            this.token = result.token;
            this.user = result.user;
            
            localStorage.setItem('token', this.token);
            localStorage.setItem('user', JSON.stringify(this.user));
            
            this.showNotification('Login successful!', 'success');
            
            // Redirect to dashboard
            setTimeout(() => {
                this.redirectToDashboard();
            }, 500);
        } else {
            const errorMessage = result.error || result.message || 'Login failed';
            console.error('Login failed:', errorMessage, 'Status:', response.status);
            this.showNotification(errorMessage, 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        this.showNotification(error.message || 'Network error. Please try again.', 'error');
    } finally {
        this.showLoading(false);
    }
}
    
    async handleRegister(e) {
    e.preventDefault();
    this.showLoading(true);
    
    try {
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        console.log('Sending registration data:', data);
        
        // 1. First, register the user
        const registerResponse = await fetch(`${this.apiBase}/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(data),
        });

        const registerResult = await registerResponse.json();
        console.log('Registration response:', registerResult);

        if (!registerResponse.ok) {
            throw new Error(registerResult.error || 'Registration failed');
        }

        // 2. If registration is successful, automatically log the user in
        const loginResponse = await fetch(`${this.apiBase}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: data.email,
                password: data.password
            })
        });

        const loginResult = await loginResponse.json();
        
        if (loginResponse.ok) {
            this.token = loginResult.token;
            this.user = loginResult.user;
            
            localStorage.setItem('token', this.token);
            localStorage.setItem('user', JSON.stringify(this.user));
            
            this.showNotification('Registration successful! Logging you in...', 'success');
            
            // 3. Redirect to dashboard after a short delay
            setTimeout(() => {
                this.redirectToDashboard();
            }, 1000);
        } else {
            // If auto-login fails, just show success message and go to login
            this.showNotification('Registration successful! Please log in.', 'success');
            this.showLogin();
        }
    } catch (error) {
        console.error('Registration error:', error);
        this.showNotification(error.message || 'Registration failed. Please try again.', 'error');
    } finally {
        this.showLoading(false);
    }
}


    async handleForgotPassword(e) {
        e.preventDefault();
        this.showLoading(true);
        
        try {
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData);
            
            const response = await fetch(`${this.apiBase}/auth/forgot-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });
            
            const result = await response.json();
            
            if (response.ok) {
                this.showNotification('Password reset link sent! Check your email.', 'success');
                setTimeout(() => {
                    this.showLogin();
                }, 1500);
            } else {
                this.showNotification(result.error || 'Failed to send reset link', 'error');
            }
        } catch (error) {
            console.error('Forgot password error:', error);
            this.showNotification('Network error. Please try again.', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    showRegister(e) {
        if (e) e.preventDefault();
        document.querySelector('.login-container').style.display = 'none';
        document.querySelector('.forgot-password-container').style.display = 'none';
        document.querySelector('.register-container').style.display = 'block';
    }
    
    showLogin(e) {
        if (e) e.preventDefault();
        document.querySelector('.register-container').style.display = 'none';
        document.querySelector('.forgot-password-container').style.display = 'none';
        document.querySelector('.login-container').style.display = 'block';
    }
    
    showForgotPassword(e) {
        if (e) e.preventDefault();
        document.querySelector('.login-container').style.display = 'none';
        document.querySelector('.register-container').style.display = 'none';
        document.querySelector('.forgot-password-container').style.display = 'block';
    }
    
    showLoading(show) {
        document.getElementById('loading').style.display = show ? 'flex' : 'none';
    }
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 5000);
    }
    
    updateTime() {
        const now = new Date();
        const timeString = now.toLocaleString();
        const timeElement = document.getElementById('currentTime');
        if (timeElement) {
            timeElement.textContent = timeString;
        }
    }
    
    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.token = null;
        this.user = null;
        window.location.href = '/';
    }
}

// Initialize when DOM is loaded (only on login/register pages)
document.addEventListener('DOMContentLoaded', () => {
    // Only initialize AuthManager on login/register pages, not on dashboard pages
    if (window.location.pathname === '/' || window.location.pathname === '/login') {
        new AuthManager();
    }
});
