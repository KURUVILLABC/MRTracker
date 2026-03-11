// Session page functionality with Firebase integration
// VERSION 1.3 - FIXED PASSWORD MODAL FOR UNAUTHORIZED USERS
document.addEventListener('DOMContentLoaded', function() {
    // Wait for Firebase to initialize
    setTimeout(initializeSession, 1000);
});

// Function to play notification sound when new table is added
function playNotificationChime() {
    try {
        // Create a simple chime using Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        // Create a pleasant chime sound (C-E-G chord progression)
        oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
        oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5
        oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5
        
        // Set volume envelope
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.type = 'sine';
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
        
        console.log('Notification chime played');
    } catch (error) {
        // Fallback - try to play system beep or simple alert
        console.log('Audio context failed, using fallback notification');
        try {
            // Alternative: create audio element with data URI for a simple beep
            const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLDKPKVsCz6AptGNqUIEHWKrC76KNCcDUF9rFN+B');
            audio.volume = 0.3;
            audio.play();
        } catch (fallbackError) {
            console.log('Audio notification not available');
        }
    }
}

let sessionData = null;
let currentUser = '';
let sessionId = '';
let isCreator = false;
let unsubscribeSession = null;
let previousLinkCount = 0; // Track previous link count to detect new links from real-time updates

// Global functions for onclick handlers - now properly accessible since script is not a module
function approveLinkById(linkId) {
    console.log('approveLinkById called with:', linkId);
    const link = sessionData.links.find(l => l.id === linkId);
    if (!link) {
        console.error('Link not found:', linkId);
        return;
    }
    
    if (!canApproveLinks()) {
        showNotification('You do not have permission to approve', 'error');
        return;
    }
    
    if (link.approvals.includes(currentUser)) {
        showNotification('You have already approved this link', 'error');
        return;
    }
    
    link.approvals.push(currentUser);
    updateSessionData().then(() => {
        showNotification('Link approved');
        updateLinksDisplay();
    });
}

function revokeApprovalById(linkId) {
    console.log('revokeApprovalById called with:', linkId);
    const link = sessionData.links.find(l => l.id === linkId);
    if (!link) {
        console.error('Link not found:', linkId);
        return;
    }
    
    if (!canApproveLinks()) {
        showNotification('You do not have permission to revoke approval', 'error');
        return;
    }
    
    if (!link.approvals.includes(currentUser)) {
        showNotification('You have not approved this link', 'error');
        return;
    }
    
    // Remove user from approvals array
    const index = link.approvals.indexOf(currentUser);
    if (index > -1) {
        link.approvals.splice(index, 1);
    }
    
    updateSessionData().then(() => {
        showNotification('Approval revoked');
        updateLinksDisplay();
    });
}

function mergeLinkById(linkId) {
    console.log('mergeLinkById called with:', linkId);
    const link = sessionData.links.find(l => l.id === linkId);
    if (!link) return;
    
    if (!sessionData.mergeUsers.includes(currentUser)) {
        showNotification('You do not have merge rights', 'error');
        return;
    }
    
    link.status = 'merged';
    updateSessionData().then(() => {
        showNotification('Link marked as merged');
        updateLinksDisplay();
    });
}

function revokeLinkMerge(linkId) {
    console.log('revokeLinkMerge called with:', linkId);
    const link = sessionData.links.find(l => l.id === linkId);
    if (!link) return;
    
    if (!sessionData.mergeUsers.includes(currentUser)) {
        showNotification('You do not have merge rights', 'error');
        return;
    }
    
    link.status = 'pending';
    updateSessionData().then(() => {
        showNotification('Link merge revoked');
        updateLinksDisplay();
    });
}

function removeLink(linkId) {
    console.log('removeLink called with:', linkId);
    
    const link = sessionData.links.find(l => l.id === linkId);
    if (!link) {
        showNotification('Link not found', 'error');
        return;
    }
    
    if (!canRemoveSpecificLink(link)) {
        showNotification('You do not have permission to remove this link', 'error');
        return;
    }
    
    if (!confirm('Are you sure you want to remove this merge request link?')) {
        return;
    }
    
    const linkIndex = sessionData.links.findIndex(l => l.id === linkId);
    if (linkIndex > -1) {
        sessionData.links.splice(linkIndex, 1);
        updateSessionData().then(() => {
            showNotification('Link removed');
            updateLinksDisplay();
        });
    }
}

console.log('Global link functions defined');

async function initializeSession() {
    if (!window.FirebaseAPI) {
        showNotification('Firebase not initialized', 'error');
        setTimeout(initializeSession, 1000);
        return;
    }
    
    const urlParams = new URLSearchParams(window.location.search);
    sessionId = urlParams.get('id');
    isCreator = urlParams.get('creator') === 'true';
    
    if (!sessionId) {
        showNotification('Invalid session URL', 'error');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
        return;
    }
    
    // Get session data
    const result = await window.FirebaseAPI.getSession(sessionId);
    
    if (!result.success) {
        showNotification(result.error, 'error');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
        return;
    }
    
    sessionData = result.data;
    
    // Check authentication first - REQUIRED FOR ALL USERS
    const firebaseUser = window.FirebaseAPI.currentUser();
    
    if (!firebaseUser) {
        // No user is signed in - redirect to login with return URL
        showAuthRequiredModal();
        return;
    }
    
    const userKey = firebaseUser.displayName || firebaseUser.email;
    currentUser = userKey;
    
    // Check if user is session owner OR already authorized - NO PASSWORD POPUP NEEDED
    const isSessionOwner = sessionData.ownerId === firebaseUser.uid;
    const isAlreadyAuthorized = sessionData.authorizedUsers.includes(userKey);
    
    if (isCreator || isSessionOwner || isAlreadyAuthorized) {
        console.log('User has direct access - granting immediate entry');
        // User has direct access - no password needed
        if (!sessionData.authorizedUsers.includes(userKey)) {
            // Add to authorized users if not already there
            sessionData.authorizedUsers.push(userKey);
            await updateSessionData();
        }
        // Initialize link count for notification tracking
        previousLinkCount = sessionData.links ? sessionData.links.length : 0;
        initializeSessionUI();
        setupRealTimeUpdates();
    } else {
        console.log('User needs access - showing password/approval flow');
        // Only new users without access go through password/approval flow
        handleUserAccess();
    }
}

function setupRealTimeUpdates() {
    // Subscribe to real-time updates
    unsubscribeSession = window.FirebaseAPI.subscribeToSession(sessionId, (updatedData) => {
        const currentLinkCount = sessionData.links ? sessionData.links.length : 0;
        sessionData = updatedData;
        const newLinkCount = sessionData.links ? sessionData.links.length : 0;
        
        // Check if new links were added by other users
        if (newLinkCount > previousLinkCount && previousLinkCount > 0) {
            console.log(`New link detected via real-time update: ${newLinkCount} vs ${previousLinkCount}`);
            playNotificationChime(); // Play chime for links added by other users
        }
        
        previousLinkCount = newLinkCount;
        updateUI();
    });
}

async function handleUserAccess() {
    // This function is ONLY called for users who don't have access yet
    // Ensure user is authenticated before proceeding
    const firebaseUser = window.FirebaseAPI.currentUser();
    if (!firebaseUser) {
        showAuthRequiredModal();
        return;
    }
    
    const userKey = firebaseUser.displayName || firebaseUser.email;
    currentUser = userKey;
    
    console.log('handleUserAccess: Processing unauthorized user access request');
    
    // Check if user has a pending (not approved/rejected) access request
    const existingRequest = sessionData.accessRequests.find(req => req.name === userKey);
    
    if (existingRequest && existingRequest.status === 'pending') {
        // User has a pending request - show waiting message
        console.log('User has pending request - showing waiting message');
        showWaitingMessage(userKey);
        return;
    }
    
    if (existingRequest && existingRequest.status === 'approved') {
        // User was approved but not yet in authorized users - grant access
        console.log('User was approved - granting access');
        currentUser = userKey;
        if (!sessionData.authorizedUsers.includes(userKey)) {
            sessionData.authorizedUsers.push(userKey);
            await updateSessionData();
        }
        // Initialize link count for notification tracking
        previousLinkCount = sessionData.links ? sessionData.links.length : 0;
        initializeSessionUI();
        setupRealTimeUpdates();
        return;
    }
    
    // For all other cases (no request, rejected request, etc.) - show password modal
    if (sessionData.password) {
        console.log('Showing password modal for unauthorized user - session has password');
        showPasswordModal();
    } else {
        console.log('Showing access request modal for unauthorized user - no password required');
        showAccessRequestModal();
    }
}

function hasUrlPassword() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('password') !== null;
}

function showPasswordModal() {
    console.log('showPasswordModal called - displaying password modal');
    const urlParams = new URLSearchParams(window.location.search);
    const modal = document.getElementById('passwordModal');
    const passwordForm = document.getElementById('passwordForm');
    const passwordError = document.getElementById('passwordError');
    
    console.log('Modal element found:', modal ? 'YES' : 'NO');
    console.log('Password form found:', passwordForm ? 'YES' : 'NO');
    
    if (!modal || !passwordForm) {
        console.error('Password modal elements not found!');
        showNotification('Error: Password modal not available', 'error');
        return;
    }
    
    // Reset error display
    if (passwordError) {
        passwordError.style.display = 'none';
    }
    
    // Clear any existing password input
    const passwordInput = document.getElementById('passwordInput');
    if (passwordInput) {
        passwordInput.value = '';
    }
    
    // Show the modal
    modal.style.display = 'flex';
    console.log('Password modal should now be visible');
    
    // Remove any existing event listeners to prevent duplicates
    const newForm = passwordForm.cloneNode(true);
    passwordForm.parentNode.replaceChild(newForm, passwordForm);
    
    // Add fresh event listener
    newForm.addEventListener('submit', async function(e) {
        console.log('Password form submitted');
        e.preventDefault();
        const password = document.getElementById('passwordInput').value;
        const urlPassword = urlParams.get('password');
        
        console.log('Checking password...');
        if (password === sessionData.password || password === urlPassword) {
            console.log('Password correct - processing access');
            // Get authenticated user's name from Firebase
            const firebaseUser = window.FirebaseAPI.currentUser();
            
            // CRITICAL: Never proceed without authenticated user
            if (!firebaseUser) {
                showNotification('Authentication required. Please sign in first.', 'error');
                return;
            }
            
            const userName = firebaseUser.displayName || firebaseUser.email;
            
            // CRITICAL: Never proceed without a valid user name
            if (!userName || userName.trim() === '') {
                showNotification('User information not available. Please try signing in again.', 'error');
                return;
            }
            
            // User is authenticated and has valid name - proceed with access logic
            // Check if user is the session creator - creators get immediate access
            const isSessionOwner = sessionData.ownerId === firebaseUser.uid;
            
            if (isSessionOwner) {
                // Session creator gets immediate access
                currentUser = userName;
                
                if (!sessionData.authorizedUsers.includes(userName)) {
                    sessionData.authorizedUsers.push(userName);
                    await updateSessionData();
                }
                
                modal.style.display = 'none';
                // Initialize link count for notification tracking
                previousLinkCount = sessionData.links ? sessionData.links.length : 0;
                initializeSessionUI();
                setupRealTimeUpdates();
                showNotification('Access granted!');
            } else {
                // Non-creators need approval even with correct password
                modal.style.display = 'none';
                
                // Check if user already has a pending or approved request
                const existingRequest = sessionData.accessRequests.find(req => req.name === userName);
                if (existingRequest && existingRequest.status === 'pending') {
                    showWaitingMessage(userName);
                    return;
                }
                
                if (existingRequest && existingRequest.status === 'approved') {
                    // Already approved, grant access
                    currentUser = userName;
                    if (!sessionData.authorizedUsers.includes(userName)) {
                        sessionData.authorizedUsers.push(userName);
                        await updateSessionData();
                    }
                    // Initialize link count for notification tracking
                    previousLinkCount = sessionData.links ? sessionData.links.length : 0;
                    initializeSessionUI();
                    setupRealTimeUpdates();
                    showNotification('Access granted!');
                } else {
                    // Send access request to creator for approval
                    await sendAccessRequest(userName);
                    showWaitingMessage(userName);
                }
            }
        } else {
            passwordError.style.display = 'block';
        }
    });
}

async function sendAccessRequest(userName) {
    // Check if request already exists
    const existingRequest = sessionData.accessRequests.find(req => req.name === userName);
    if (existingRequest) {
        showNotification('Access request already sent', 'info');
        return;
    }
    
    // Add access request
    const newRequest = {
        name: userName,
        requestedAt: new Date(),
        status: 'pending'
    };
    
    sessionData.accessRequests.push(newRequest);
    await updateSessionData();
    showNotification('Access request sent successfully');
}

function showWaitingMessage(userName) {
    // Hide all other content and show waiting message
    const container = document.querySelector('.container');
    container.innerHTML = `
        <div class="waiting-container">
            <div class="waiting-content">
                <h2>✅ Password Verified - Approval Pending</h2>
                <p>Hello <strong>${userName}</strong>,</p>
                <p>Your session password was correct!</p>
                <p><strong>Waiting for creator approval</strong> - Your access request has been sent to the session creator.</p>
                <p>Please wait for the session creator to approve your request.</p>
                <div class="waiting-spinner"></div>
                <p><em>This page will automatically refresh when you are approved.</em></p>
                <button onclick="window.location.reload()" class="refresh-btn">Check Status</button>
                <button onclick="window.location.href='index.html'" class="home-btn">Go Home</button>
            </div>
        </div>
    `;
    
    // Store authenticated user name for later use (not manual entry)
    sessionStorage.setItem(`requested_user_${sessionId}`, userName);
    
    // Poll for approval every 5 seconds
    const pollInterval = setInterval(async () => {
        const result = await window.FirebaseAPI.getSession(sessionId);
        if (result.success) {
            const updatedSessionData = result.data;
            // Always check using the authenticated user's name
            const firebaseUser = window.FirebaseAPI.currentUser();
            const authUserName = firebaseUser ? (firebaseUser.displayName || firebaseUser.email) : userName;
            
            const userRequest = updatedSessionData.accessRequests.find(req => req.name === authUserName && req.status === 'approved');
            const isAuthorized = updatedSessionData.authorizedUsers.includes(authUserName);
            
            if (userRequest && isAuthorized) {
                clearInterval(pollInterval);
                // User has been approved, reload the page
                window.location.reload();
            }
        }
    }, 5000);
    
    // Clear interval after 10 minutes to avoid infinite polling
    setTimeout(() => clearInterval(pollInterval), 600000);
}

function showAccessRequestModal() {
    const modal = document.getElementById('accessRequestModal');
    const closeBtn = document.getElementById('closeAccessModal');
    const closeBtn2 = document.getElementById('closeAccessModal2');
    const sendBtn = document.getElementById('sendAccessRequestBtn');
    const displayNameSpan = document.getElementById('displayUserName');
    
    // CRITICAL: Always verify Firebase authentication first
    const firebaseUser = window.FirebaseAPI.currentUser();
    if (!firebaseUser) {
        showNotification('Authentication required. Please sign in first.', 'error');
        window.location.href = 'index.html';
        return;
    }
    
    // Get authenticated user's name automatically - NO PROMPTS ALLOWED
    const userName = firebaseUser.displayName || firebaseUser.email;
    
    // CRITICAL: Never proceed without valid user name
    if (!userName || userName.trim() === '') {
        showNotification('User information not available. Please sign in again.', 'error');
        window.location.href = 'index.html';
        return;
    }
    
    // Display the user's name in the modal
    if (displayNameSpan) {
        displayNameSpan.textContent = userName;
    }
    
    modal.style.display = 'flex';
    
    // Handle close buttons
    const closeModal = () => {
        modal.style.display = 'none';
        window.location.href = 'index.html';
    };
    
    closeBtn.addEventListener('click', closeModal);
    closeBtn2.addEventListener('click', closeModal);
    
    // Handle send request button
    sendBtn.addEventListener('click', async function() {
        // Double-check user name before sending request
        if (!userName || userName.trim() === '') {
            showNotification('User information not available', 'error');
            return;
        }
        
        await sendAccessRequest(userName);
        modal.style.display = 'none';
        showWaitingMessage(userName);
    });
}

function initializeSessionUI() {
    // Update UI with session data
    document.getElementById('sessionTitle').textContent = sessionData.title;
    document.getElementById('creatorName').textContent = sessionData.creator;
    document.getElementById('sessionCreatorCell').textContent = sessionData.creator;
    
    // Initialize arrays if they don't exist
    if (!sessionData.links) {
        sessionData.links = [];
    }
    if (!sessionData.mergeUsers) {
        sessionData.mergeUsers = [];
    }
    if (!sessionData.authorizedUsers) {
        sessionData.authorizedUsers = [];
    }
    if (!sessionData.accessRequests) {
        sessionData.accessRequests = [];
    }
    
    console.log('Session data initialized:', {
        links: sessionData.links.length,
        mergeUsers: sessionData.mergeUsers.length,
        authorizedUsers: sessionData.authorizedUsers.length,
        currentUser: currentUser
    });
    
    // Update request count
    updateRequestCount();
    
    // Update links display
    updateLinksDisplay();
    
    // Update authorized users list
    updateAuthorizedUsersList();
    
    // Setup event listeners
    setupEventListeners();
    
    // Hide modals if visible
    document.getElementById('passwordModal').style.display = 'none';
    document.getElementById('accessRequestModal').style.display = 'none';
    document.getElementById('addLinkModal').style.display = 'none';
}

function setupEventListeners() {
    // Share button
    document.getElementById('shareBtn').addEventListener('click', function() {
        const shareUrl = `${window.location.origin}/session.html?id=${sessionId}&password=${sessionData.password}`;
        navigator.clipboard.writeText(shareUrl).then(() => {
            showNotification('Link copied to clipboard!');
        }).catch(() => {
            // Fallback for older browsers
            prompt('Copy this link:', shareUrl);
        });
    });
    
    // Requests button (only for creator and merge users)
    const firebaseUser = window.FirebaseAPI.currentUser();
    const isSessionOwner = firebaseUser && sessionData.ownerId === firebaseUser.uid;
    
    if (isSessionOwner || sessionData.mergeUsers.includes(currentUser)) {
        document.getElementById('requestsBtn').addEventListener('click', showRequestsModal);
    } else {
        document.getElementById('requestsBtn').style.display = 'none';
    }
    
    // Add new link button
    document.getElementById('addNewLinkBtn').addEventListener('click', function() {
        if (!canManageLinks()) {
            showNotification('You do not have permission to add links', 'error');
            return;
        }
        showAddLinkModal();
    });
    
    // Add link modal close button
    document.getElementById('closeAddLinkModal').addEventListener('click', function() {
        hideAddLinkModal();
    });
    
    // Add link form submission
    document.getElementById('addLinkForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        await addNewLink();
    });
}

async function showRequestsModal() {
    const modal = document.getElementById('requestsModal');
    const requestsList = document.getElementById('requestsList');
    const closeBtn = document.getElementById('closeRequestsModal');
    
    modal.style.display = 'flex';
    
    closeBtn.addEventListener('click', function() {
        modal.style.display = 'none';
    });
    
    // Populate requests
    requestsList.innerHTML = '';
    
    const pendingRequests = sessionData.accessRequests.filter(req => req.status === 'pending');
    
    pendingRequests.forEach((request, index) => {
        const requestItem = createRequestItem(request, index);
        requestsList.appendChild(requestItem);
    });
    
    if (pendingRequests.length === 0) {
        requestsList.innerHTML = '<p>No pending requests</p>';
    }
}

function createRequestItem(request, index) {
    const div = document.createElement('div');
    div.className = 'request-item';
    
    const userSpan = document.createElement('span');
    userSpan.className = 'request-user-name';
    userSpan.textContent = request.name;
    
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'request-actions';
    
    // Approve button
    const approveBtn = document.createElement('button');
    approveBtn.className = 'approve-request-btn';
    approveBtn.textContent = 'Approve';
    approveBtn.addEventListener('click', () => approveRequest(request.name));
    
    // Reject button
    const rejectBtn = document.createElement('button');
    rejectBtn.className = 'reject-request-btn';
    rejectBtn.textContent = 'Reject';
    rejectBtn.addEventListener('click', () => rejectRequest(request.name));
    
    // Merge access button
    const mergeBtn = document.createElement('button');
    const hasMergeAccess = sessionData.mergeUsers.includes(request.name);
    mergeBtn.className = hasMergeAccess ? 'revoke-merge-btn' : 'merge-access-btn';
    mergeBtn.textContent = hasMergeAccess ? 'Revoke Merge' : 'Grant Merge';
    mergeBtn.addEventListener('click', () => toggleMergeAccess(request.name));
    
    actionsDiv.appendChild(approveBtn);
    actionsDiv.appendChild(rejectBtn);
    actionsDiv.appendChild(mergeBtn);
    
    div.appendChild(userSpan);
    div.appendChild(actionsDiv);
    
    return div;
}

async function approveRequest(userName) {
    // Update request status
    const request = sessionData.accessRequests.find(req => req.name === userName);
    if (request) {
        request.status = 'approved';
    }
    
    if (!sessionData.authorizedUsers.includes(userName)) {
        sessionData.authorizedUsers.push(userName);
    }
    
    // Store persistent access for the approved user
    // We need to find the user's Firebase UID, but for this implementation
    // we'll store by username pattern since we may not have their UID immediately
    const persistentKey = `session_access_${sessionId}_approved_${userName}`;
    localStorage.setItem(persistentKey, 'true');
    
    await updateSessionData();
    showNotification(`${userName} approved`);
    updateAuthorizedUsersList();
    showRequestsModal(); // Refresh modal
}

async function rejectRequest(userName) {
    // Update request status
    const request = sessionData.accessRequests.find(req => req.name === userName);
    if (request) {
        request.status = 'rejected';
    }
    
    // Remove from authorized users if present
    const userIndex = sessionData.authorizedUsers.indexOf(userName);
    if (userIndex > -1) {
        sessionData.authorizedUsers.splice(userIndex, 1);
    }
    
    // Remove from merge users if present
    const mergeIndex = sessionData.mergeUsers.indexOf(userName);
    if (mergeIndex > -1) {
        sessionData.mergeUsers.splice(mergeIndex, 1);
    }
    
    // Clear any persistent access for this user
    // Try to clear by username pattern since we may not have their exact UID
    const persistentKey = `session_access_${sessionId}_approved_${userName}`;
    localStorage.removeItem(persistentKey);
    
    // Also try to clear any session storage
    sessionStorage.removeItem(`user_${sessionId}`);
    
    await updateSessionData();
    showNotification(`${userName} rejected`);
    updateAuthorizedUsersList();
    showRequestsModal(); // Refresh modal
}

async function toggleMergeAccess(userName) {
    const mergeIndex = sessionData.mergeUsers.indexOf(userName);
    
    if (mergeIndex > -1) {
        sessionData.mergeUsers.splice(mergeIndex, 1);
        showNotification(`Merge access revoked for ${userName}`);
    } else {
        // First ensure user has access
        if (!sessionData.authorizedUsers.includes(userName)) {
            sessionData.authorizedUsers.push(userName);
        }
        sessionData.mergeUsers.push(userName);
        showNotification(`Merge access granted to ${userName}`);
    }
    
    await updateSessionData();
    updateAuthorizedUsersList();
    showRequestsModal(); // Refresh modal
}

function updateRequestCount() {
    const pendingRequests = sessionData.accessRequests.filter(req => req.status === 'pending');
    document.getElementById('requestCount').textContent = pendingRequests.length;
}

function updateApprovals() {
    const approvedUsersDiv = document.getElementById('approvedUsers');
    approvedUsersDiv.innerHTML = '';
    
    if (sessionData.approvals.length === 0) {
        approvedUsersDiv.innerHTML = '<em>No approvals yet</em>';
    } else {
        sessionData.approvals.forEach(user => {
            const userSpan = document.createElement('span');
            userSpan.className = 'approved-user';
            userSpan.textContent = user;
            approvedUsersDiv.appendChild(userSpan);
        });
    }
}

function updateMergeStatus() {
    const statusSpan = document.getElementById('mergeStatus');
    const mergeBtn = document.getElementById('mergeBtn');
    const mergeActions = document.getElementById('mergeActions');
    
    statusSpan.textContent = sessionData.status.charAt(0).toUpperCase() + sessionData.status.slice(1);
    statusSpan.className = `status-text ${sessionData.status}`;
    
    const hasMergeRights = sessionData.mergeUsers.includes(currentUser);
    
    if (hasMergeRights) {
        mergeActions.style.display = 'flex';
        if (sessionData.status === 'merged') {
            mergeBtn.textContent = 'Merged';
            mergeBtn.disabled = true;
        } else {
            mergeBtn.textContent = 'Merge';
            mergeBtn.disabled = false;
        }
    } else {
        mergeActions.style.display = 'none';
    }
}

function updateUI() {
    updateRequestCount();
    updateLinksDisplay();
    updateAuthorizedUsersList();
}

function updateAuthorizedUsersList() {
    const container = document.getElementById('authorizedUsersList');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!sessionData.authorizedUsers || sessionData.authorizedUsers.length === 0) {
        container.innerHTML = '<div class="no-users">No authorized users yet</div>';
        return;
    }
    
    // Get current Firebase user info for role detection
    const firebaseUser = window.FirebaseAPI.currentUser();
    const sessionOwnerId = sessionData.ownerId;
    
    sessionData.authorizedUsers.forEach(userName => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        
        // Determine user role
        let userRole = 'member';
        let roleDisplay = 'Member';
        
        if (firebaseUser && sessionOwnerId === firebaseUser.uid && 
            (userName === firebaseUser.displayName || userName === firebaseUser.email)) {
            userRole = 'creator';
            roleDisplay = 'Creator';
        } else if (sessionData.mergeUsers && sessionData.mergeUsers.includes(userName)) {
            userRole = 'merge-access';
            roleDisplay = 'Merge Access';
        }
        
        userItem.innerHTML = `
            <div class="user-info">
                <div class="user-name">${userName}</div>
            </div>
            <div class="user-role ${userRole}">${roleDisplay}</div>
        `;
        
        container.appendChild(userItem);
    });
}

// Multiple links management functions
function canManageLinks() {
    // Allow creator and authorized users to manage links (add new ones)
    const firebaseUser = window.FirebaseAPI.currentUser();
    const isSessionOwner = firebaseUser && sessionData.ownerId === firebaseUser.uid;
    const isAuthorized = sessionData.authorizedUsers.includes(currentUser);
    
    return isSessionOwner || isAuthorized;
}

function canRemoveSpecificLink(link) {
    // Check if user can remove this specific link
    const firebaseUser = window.FirebaseAPI.currentUser();
    
    // 1. Session creator can remove any link
    const isSessionOwner = firebaseUser && sessionData.ownerId === firebaseUser.uid;
    if (isSessionOwner) {
        return true;
    }
    
    // 2. User with merge rights can remove any link
    const hasMergeRights = sessionData.mergeUsers && sessionData.mergeUsers.includes(currentUser);
    if (hasMergeRights) {
        return true;
    }
    
    // 3. User who added the link can remove it
    const isLinkCreator = link.addedBy === currentUser;
    if (isLinkCreator) {
        return true;
    }
    
    return false;
}

function canApproveLinks() {
    // More permissive check for approvals - any user with access to the session can approve
    const firebaseUser = window.FirebaseAPI.currentUser();
    if (!firebaseUser) {
        return false;
    }
    
    // Session owner can approve
    const isSessionOwner = sessionData.ownerId === firebaseUser.uid;
    if (isSessionOwner) {
        return true;
    }
    
    // Authorized users can approve
    const isAuthorized = sessionData.authorizedUsers.includes(currentUser);
    if (isAuthorized) {
        return true;
    }
    
    // Users with merge rights can approve
    const hasMergeRights = sessionData.mergeUsers && sessionData.mergeUsers.includes(currentUser);
    if (hasMergeRights) {
        return true;
    }
    
    return false;
}

function showAddLinkModal() {
    const modal = document.getElementById('addLinkModal');
    modal.style.display = 'flex';
    document.getElementById('newLinkUrl').value = '';
    document.getElementById('newLinkUrl').focus();
}

function showAuthRequiredModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <h2>🗝️ Sign In Required</h2>
            <p>You need to have an account and be signed in to access this session.</p>
            <p>Please sign in or create an account to continue.</p>
            <div class="form-actions">
                <button onclick="redirectToSignIn()" class="btn btn-success">Go to Sign In</button>
                <button onclick="window.location.href='index.html'" class="btn btn-danger">Cancel</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function redirectToSignIn() {
    // Store current URL to redirect back after sign in
    sessionStorage.setItem('redirectAfterSignIn', window.location.href);
    window.location.href = 'index.html';
}

function hideAddLinkModal() {
    const modal = document.getElementById('addLinkModal');
    modal.style.display = 'none';
}

async function addNewLink() {
    const urlInput = document.getElementById('newLinkUrl');
    const url = urlInput.value.trim();
    
    if (!url) {
        showNotification('Please enter a valid URL', 'error');
        return;
    }
    
    // Basic URL validation
    try {
        new URL(url);
    } catch (e) {
        showNotification('Please enter a valid URL', 'error');
        return;
    }
    
    // Create new link object
    const newLink = {
        id: Date.now().toString(), // Simple ID generation
        url: url,
        addedBy: currentUser,
        addedAt: new Date(),
        approvals: [],
        status: 'pending'
    };
    
    // Add to session data
    if (!sessionData.links) {
        sessionData.links = [];
    }
    sessionData.links.push(newLink);
    
    await updateSessionData();
    showNotification('Merge request link added successfully');
    playNotificationChime(); // Play chime sound for new table added
    hideAddLinkModal();
    updateLinksDisplay();
}

function updateLinksDisplay() {
    const container = document.getElementById('linksContainer');
    container.innerHTML = '';
    
    if (!sessionData.links || sessionData.links.length === 0) {
        container.innerHTML = '<div class="no-links-message"><em>No merge request links added yet</em></div>';
        return;
    }
    
    sessionData.links.forEach((link, index) => {
        const linkTable = createLinkTable(link, index);
        container.appendChild(linkTable);
    });
}

function createLinkTable(link, index) {
    const tableContainer = document.createElement('div');
    tableContainer.className = 'link-table-container';
    tableContainer.setAttribute('data-link-id', link.id);
    
    const table = document.createElement('table');
    table.className = 'link-table';
    
    // Row 1: Added by user
    const addedByRow = document.createElement('tr');
    addedByRow.className = 'added-by-row';
    addedByRow.innerHTML = `
        <td class="label">Added by:</td>
        <td class="added-by-name">${link.addedBy}</td>
    `;
    
    // Row 2: Link with remove option
    const linkRow = document.createElement('tr');
    linkRow.className = 'link-url-row';
    const canRemove = canRemoveSpecificLink(link);
    const removeButton = canRemove ? `<button class="remove-link-btn" onclick="removeLink('${link.id}')">Remove</button>` : '';
    linkRow.innerHTML = `
        <td class="label">MR Link:</td>
        <td class="link-cell">
            <div class="link-display-container">
                <a href="${link.url}" target="_blank" rel="noopener noreferrer" class="mr-link">${link.url}</a>
                <div class="link-actions">${removeButton}</div>
            </div>
        </td>
    `;
    
    // Row 3: Approvals
    const approvalRow = document.createElement('tr');
    approvalRow.className = 'approval-row';
    const canApprove = canApproveLinks();
    const hasApproved = link.approvals.includes(currentUser);
    
    // Show appropriate button based on approval status
    let approvalButton = '';
    if (canApprove) {
        if (hasApproved) {
            // User has approved - show revoke button
            approvalButton = `<button class="revoke-btn" onclick="revokeApprovalById('${link.id}')">Revoke Approval</button>`;
        } else {
            // User hasn't approved - show approve button
            approvalButton = `<button class="approve-btn" onclick="approveLinkById('${link.id}')">Approve</button>`;
        }
    }
        
    const approvalsList = link.approvals.length > 0 ? 
        link.approvals.map(user => `<span class="approved-user">${user}</span>`).join(' ') : 
        '<em>No approvals yet</em>';
        
    approvalRow.innerHTML = `
        <td class="label">Approvals:</td>
        <td class="approval-section">
            <div class="approval-container">
                <div class="approved-users">${approvalsList}</div>
                <div class="approval-actions">${approvalButton}</div>
            </div>
        </td>
    `;
    
    // Row 4: Merge status and actions
    const mergeRow = document.createElement('tr');
    mergeRow.className = 'merge-row';
    const hasMergeRights = sessionData.mergeUsers.includes(currentUser);
    
    let mergeContent;
    if (hasMergeRights) {
        if (link.status === 'merged') {
            mergeContent = `
                <div class="merge-container">
                    <span class="status-text merged">Merged</span>
                    <div class="merge-actions">
                        <button class="merge-btn" disabled>Merged</button>
                        <button class="revoke-btn" onclick="revokeLinkMerge('${link.id}')">Revoke</button>
                    </div>
                </div>
            `;
        } else {
            mergeContent = `
                <div class="merge-container">
                    <span class="status-text pending">Pending</span>
                    <div class="merge-actions">
                        <button class="merge-btn" onclick="mergeLinkById('${link.id}')">Merge</button>
                    </div>
                </div>
            `;
        }
    } else {
        const statusText = link.status === 'merged' ? 'Merged' : 'Pending';
        const statusClass = link.status === 'merged' ? 'merged' : 'pending';
        mergeContent = `
            <div class="merge-container">
                <span class="status-text ${statusClass}">${statusText}</span>
            </div>
        `;
    }
    
    mergeRow.innerHTML = `
        <td class="label">Merge Status:</td>
        <td class="merge-section">${mergeContent}</td>
    `;
    
    // Assemble table
    const tbody = document.createElement('tbody');
    tbody.appendChild(addedByRow);
    tbody.appendChild(linkRow);
    tbody.appendChild(approvalRow);
    tbody.appendChild(mergeRow);
    table.appendChild(tbody);
    tableContainer.appendChild(table);
    
    return tableContainer;
}

async function updateSessionData() {
    const result = await window.FirebaseAPI.updateSession(sessionId, sessionData);
    if (!result.success) {
        showNotification('Failed to update session: ' + result.error, 'error');
    }
}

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

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (unsubscribeSession) {
        unsubscribeSession();
    }
});