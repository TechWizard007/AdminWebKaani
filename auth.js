// Authentication logic using Supabase database

// Hash password using Web Crypto API
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
}

// Check if user is logged in
function isAuthenticated() {
    return localStorage.getItem('adminLoggedIn') === 'true';
}

// Set authentication status
function setAuthenticated(status) {
    localStorage.setItem('adminLoggedIn', status ? 'true' : 'false');
}

// Register new admin
async function registerAdmin(name, email, password) {
    try {
        // Hash the password
        const passwordHash = await hashPassword(password);
        
        // Check if email already exists
        const checkResponse = await fetch(`${SUPABASE_URL}/rest/v1/admins?email=eq.${encodeURIComponent(email)}&select=id`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            }
        });
        
        if (!checkResponse.ok) {
            return { success: false, message: 'Error checking email availability' };
        }
        
        const existingAdmins = await checkResponse.json();
        if (existingAdmins && existingAdmins.length > 0) {
            return { success: false, message: 'Email already registered' };
        }
        
        // Insert new admin user
        const response = await fetch(`${SUPABASE_URL}/rest/v1/admins`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                name: name,
                email: email,
                password_hash: passwordHash
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            return { success: false, message: error.message || 'Registration failed' };
        }
        
        return { success: true, message: 'Registration successful' };
    } catch (error) {
        console.error('Registration error:', error);
        return { success: false, message: 'Registration failed. Please try again.' };
    }
}

// Login admin
async function loginAdmin(email, password) {
    try {
        // Hash the password
        const passwordHash = await hashPassword(password);
        
        // Query admin from database
        const response = await fetch(`${SUPABASE_URL}/rest/v1/admins?email=eq.${encodeURIComponent(email)}&select=id,name,email,password_hash`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            return { success: false, message: 'Login failed' };
        }
        
        const admins = await response.json();
        
        if (admins && admins.length > 0) {
            const admin = admins[0];
            
            // Verify password
            if (admin.password_hash === passwordHash) {
                setAuthenticated(true);
                localStorage.setItem('currentAdmin', JSON.stringify({ 
                    id: admin.id,
                    name: admin.name, 
                    email: admin.email 
                }));
                return { success: true, message: 'Login successful' };
            }
        }
        
        return { success: false, message: 'Invalid email or password' };
    } catch (error) {
        console.error('Login error:', error);
        return { success: false, message: 'Login failed. Please try again.' };
    }
}

// Logout
function logout() {
    setAuthenticated(false);
    localStorage.removeItem('currentAdmin');
    window.location.href = 'login.html';
}

// Protect pages - redirect to login if not authenticated
function protectPage() {
    if (!isAuthenticated()) {
        window.location.href = 'login.html';
    }
}

// Registration form handler
document.addEventListener('DOMContentLoaded', function() {
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const name = document.getElementById('regName').value;
            const email = document.getElementById('regEmail').value;
            const password = document.getElementById('regPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            
            // Validate passwords match
            if (password !== confirmPassword) {
                alert('Passwords do not match!');
                return;
            }
            
            // Validate password length
            if (password.length < 6) {
                alert('Password must be at least 6 characters long!');
                return;
            }
            
            // Show loading state
            const submitButton = registerForm.querySelector('button[type="submit"]');
            const originalText = submitButton.textContent;
            submitButton.disabled = true;
            submitButton.textContent = 'Registering...';
            
            registerAdmin(name, email, password).then(result => {
                submitButton.disabled = false;
                submitButton.textContent = originalText;
                
                if (result.success) {
                    alert('Registration successful! Please login.');
                    window.location.href = 'login.html';
                } else {
                    alert(result.message);
                }
            });
        });
    }
    
    // Login form handler
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            // Show loading state
            const submitButton = loginForm.querySelector('button[type="submit"]');
            const originalText = submitButton.textContent;
            submitButton.disabled = true;
            submitButton.textContent = 'Logging in...';
            
            loginAdmin(email, password).then(result => {
                submitButton.disabled = false;
                submitButton.textContent = originalText;
                
                if (result.success) {
                    window.location.href = 'index.html';
                } else {
                    alert(result.message);
                }
            });
        });
    }
    
    // Protect dashboard pages
    const currentPage = window.location.pathname.split('/').pop();
    if (currentPage === 'index.html' || currentPage === 'modules.html' || currentPage === 'quizzes.html' || currentPage === '') {
        protectPage();
    }
});

