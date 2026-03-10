// Main script for index page with Firebase integration
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM Content Loaded');
    
    // Setup form switching immediately (doesn't require Firebase)
    setupFormSwitching();
    
    // Wait for Firebase to initialize for other functionality
    setTimeout(initializeApp, 1000);
});

function initializeApp() {
    console.log('Initializing app...');
    if (!window.FirebaseAPI) {
        console.error('Firebase not initialized');
        // Add basic button functionality even without Firebase for testing
        setupBasicButtonHandlers();
        return;
    }
    
    console.log('Firebase API available');
    setupAuthForms();
    setupSessionForm();
    
    // Load user sessions with a small delay to ensure auth state is ready
    setTimeout(() => {
        console.log('Loading user sessions after delay...');
        loadUserSessions();
    }, 2000);
}

// Basic button handlers for testing purposes
function setupBasicButtonHandlers() {
    console.log('Setting up basic button handlers');
    
    // Add test click handlers to see if buttons work at all
    const buttons = document.querySelectorAll('button');
    buttons.forEach((btn, index) => {
        btn.addEventListener('click', function(e) {
            console.log(`Button ${index} clicked:`, btn.textContent);
            e.preventDefault();
        });
    });
}

function setupFormSwitching() {
    console.log('Setting up form switching');
    const showRegisterLink = document.getElementById('showRegister');
    const showLoginLink = document.getElementById('showLogin');
    
    if (showRegisterLink) {
        console.log('Register link found');
        showRegisterLink.addEventListener('click', (e) => {
            console.log('Show register clicked');
            e.preventDefault();
            document.getElementById('loginForm').style.display = 'none';
            document.getElementById('registerForm').style.display = 'block';
        });
    }
    
    if (showLoginLink) {
        console.log('Login link found');
        showLoginLink.addEventListener('click', (e) => {
            console.log('Show login clicked');
            e.preventDefault();
            document.getElementById('registerForm').style.display = 'none';
            document.getElementById('loginForm').style.display = 'block';
        });
    }
}

function setupAuthForms() {
    const loginForm = document.getElementById('loginFormElement');
    const registerForm = document.getElementById('registerFormElement');
    
    if (!loginForm || !registerForm) {
        console.error('Auth forms not found');
        return;
    }
    
    // Login form submission
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value.trim();
        
        if (!email || !password) {
            showNotification('Please fill in all fields', 'error');
            return;
        }
        
        const result = await window.FirebaseAPI.loginUser(email, password);
        
        if (result.success) {
            showNotification('Successfully signed in!');
            
            // Check if user came from a session link and redirect back
            const redirectUrl = sessionStorage.getItem('redirectAfterSignIn');
            if (redirectUrl) {
                sessionStorage.removeItem('redirectAfterSignIn');
                setTimeout(() => {
                    window.location.href = redirectUrl;
                }, 1500); // Give time for notification to show
            } else {
                loadUserSessions();
            }
        } else {
            showNotification(result.error, 'error');
        }
    });
    
    // Register form submission
    registerForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const name = document.getElementById('registerName').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const password = document.getElementById('registerPassword').value.trim();
        const confirmPassword = document.getElementById('confirmPassword').value.trim();
        
        if (!name || !email || !password || !confirmPassword) {
            showNotification('Please fill in all fields', 'error');
            return;
        }
        
        if (password.length < 6) {
            showNotification('Password must be at least 6 characters', 'error');
            return;
        }
        
        if (password !== confirmPassword) {
            showNotification('Passwords do not match', 'error');
            return;
        }
        
        const result = await window.FirebaseAPI.registerUser(email, password, name);
        
        if (result.success) {
            showNotification('Account created successfully! You are now signed in.');
            
            // Check if user came from a session link and redirect back
            const redirectUrl = sessionStorage.getItem('redirectAfterSignIn');
            if (redirectUrl) {
                sessionStorage.removeItem('redirectAfterSignIn');
                setTimeout(() => {
                    window.location.href = redirectUrl;
                }, 1500); // Give time for notification to show
            } else {
                loadUserSessions();
            }
        } else {
            showNotification(result.error, 'error');
        }
    });
}

function setupSessionForm() {
    const createSessionForm = document.getElementById('createSessionForm');
    
    createSessionForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const currentUser = window.FirebaseAPI.currentUser();
        if (!currentUser) {
            showNotification('Please sign in to create a session', 'error');
            return;
        }
        
        const sessionTitle = document.getElementById('sessionTitle').value.trim();
        const sessionPassword = document.getElementById('sessionPassword').value.trim();
        
        if (!sessionTitle || !sessionPassword) {
            showNotification('Please fill in all fields', 'error');
            return;
        }
        
        // Create session data
        const sessionData = {
            title: sessionTitle,
            creator: currentUser.displayName || currentUser.email,
            password: sessionPassword,
            approvals: [],
            status: 'pending',
            accessRequests: [],
            authorizedUsers: [currentUser.displayName || currentUser.email],
            mergeUsers: [currentUser.displayName || currentUser.email]
        };
        
        const result = await window.FirebaseAPI.createSession(sessionData);
        
        if (result.success) {
            showNotification('Session created successfully!');
            
            // Clear form
            document.getElementById('sessionTitle').value = '';
            document.getElementById('sessionPassword').value = '';
            
            // Refresh sessions list
            loadUserSessions();
            
            // Redirect to session page
            window.location.href = `session.html?id=${result.sessionId}&creator=true`;
        } else {
            showNotification(result.error, 'error');
        }
    });
}

async function loadUserSessions() {
    const currentUser = window.FirebaseAPI.currentUser();
    if (!currentUser) {
        console.log('No current user found');
        return;
    }
    
    console.log('Loading sessions for user:', currentUser.uid);
    const sessionsList = document.getElementById('sessionsList');
    if (!sessionsList) {
        console.error('Sessions list element not found');
        return;
    }
    
    sessionsList.innerHTML = '<div class="loading">Loading your sessions...</div>';
    
    const result = await window.FirebaseAPI.getUserSessions(currentUser.uid);
    
    if (result.success) {
        console.log('Sessions loaded:', result.sessions.length);
        displaySessions(result.sessions);
    } else {
        console.error('Failed to load sessions:', result.error);
        sessionsList.innerHTML = '<div class="error">Failed to load sessions: ' + result.error + '</div>';
    }
}

function displaySessions(sessions) {
    const sessionsList = document.getElementById('sessionsList');
    
    if (sessions.length === 0) {
        sessionsList.innerHTML = '<div class="no-sessions">No sessions created yet. Create your first session above!</div>';
        return;
    }
    
    sessionsList.innerHTML = '';
    
    sessions.forEach(session => {
        const sessionItem = createSessionItem(session);
        sessionsList.appendChild(sessionItem);
    });
}

function createSessionItem(session) {
    const div = document.createElement('div');
    div.className = 'session-item';
    
    console.log('Creating session item:', session);
    
    // Handle various date formats
    let createdDate = 'Unknown date';
    try {
        if (session.createdAt) {
            if (session.createdAt.seconds) {
                // Firestore timestamp
                createdDate = new Date(session.createdAt.seconds * 1000).toLocaleDateString();
            } else if (session.createdAt.toDate) {
                // Firestore timestamp object
                createdDate = session.createdAt.toDate().toLocaleDateString();
            } else {
                // Regular date
                createdDate = new Date(session.createdAt).toLocaleDateString();
            }
        }
    } catch (e) {
        console.error('Error parsing date:', e);
        createdDate = 'Invalid date';
    }
    
    // Create session URL for easy copying
    const sessionUrl = `${window.location.origin}/session.html?id=${session.id}&creator=true`;
    const shareUrl = `${window.location.origin}/session.html?id=${session.id}&password=${session.password}`;
    
    div.innerHTML = `
        <div class="session-info">
            <h3 class="session-title">${session.title}</h3>
            <p class="session-meta">Created on ${createdDate}</p>
            <p class="session-status">Status: <span class="status ${session.status || 'pending'}">${session.status || 'pending'}</span></p>
            <p class="session-approvals">Approvals: ${(session.approvals || []).length}</p>
            <p class="session-link">
                <strong>Session Link:</strong> 
                <a href="${sessionUrl}" target="_blank" class="session-url">${sessionUrl}</a>
            </p>
        </div>
        <div class="session-actions">
            <button class="view-btn" onclick="viewSession('${session.id}')">View Session</button>
            <button class="share-btn" onclick="shareSession('${session.id}', '${session.password}')">Share Link</button>
            <button class="delete-btn" onclick="deleteSession('${session.id}', '${session.title}')">Delete</button>
        </div>
    `;
    
    return div;
}

function viewSession(sessionId) {
    window.location.href = `session.html?id=${sessionId}&creator=true`;
}

function shareSession(sessionId, password) {
    const shareUrl = `${window.location.origin}/session.html?id=${sessionId}&password=${password}`;
    
    navigator.clipboard.writeText(shareUrl).then(() => {
        showNotification('Session link copied to clipboard!');
    }).catch(() => {
        // Fallback for older browsers
        prompt('Copy this link:', shareUrl);
    });
}

async function deleteSession(sessionId, sessionTitle) {
    if (!confirm(`Are you sure you want to delete the session "${sessionTitle}"?\n\nThis action cannot be undone and will remove all session data including links, approvals, and access requests.`)) {
        return;
    }
    
    try {
        console.log('Deleting session:', sessionId);
        const result = await window.FirebaseAPI.deleteSession(sessionId);
        
        if (result.success) {
            showNotification('Session deleted successfully');
            // Refresh the sessions list
            loadUserSessions();
        } else {
            showNotification('Failed to delete session: ' + result.error, 'error');
        }
    } catch (error) {
        console.error('Error deleting session:', error);
        showNotification('Error deleting session: ' + error.message, 'error');
    }
}

// Make functions globally accessible for onclick handlers  
window.viewSession = viewSession;
window.shareSession = shareSession;
window.deleteSession = deleteSession;
window.loadUserSessions = loadUserSessions;

console.log('Global session functions defined');

function showNotification(message, type = 'success') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // Auto remove after 4 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 4000);
}