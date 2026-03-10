// Firebase configuration
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { getFirestore, collection, addDoc, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, query, where, orderBy, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

console.log('Firebase config script loaded');

// Firebase configuration - Replace with your project's config
const firebaseConfig = {
    // DEMO MODE - Replace with your actual Firebase project configuration
    apiKey: "AIzaSyA-p0FQgxr0IPnfh0lKWk-aBNMVl1k3bdE",
    authDomain: "mr-tracker-d96f6.firebaseapp.com",
    databaseURL: "https://mr-tracker-d96f6-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "mr-tracker-d96f6",
    storageBucket: "mr-tracker-d96f6.firebasestorage.app",
    messagingSenderId: "315975475506",
    appId: "1:315975475506:web:add100ccb4b393a01f772b",
    measurementId: "G-QZVR85NZRG"
};

console.log('Initializing Firebase...');
// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

console.log('Firebase initialized successfully');

// Auth state management
let currentUser = null;

// Initialize auth state listener
onAuthStateChanged(auth, (user) => {
    currentUser = user;
    if (user) {
        // User is signed in
        console.log('User signed in:', user.email);
        showUserInterface();
    } else {
        // User is signed out
        console.log('User signed out');
        showAuthInterface();
    }
});

// Authentication functions
async function registerUser(email, password, displayName) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: displayName });
        
        // Create user profile in Firestore
        await setDoc(doc(db, 'users', userCredential.user.uid), {
            email: email,
            displayName: displayName,
            createdAt: new Date(),
            sessions: []
        });
        
        return { success: true, user: userCredential.user };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        return { success: true, user: userCredential.user };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function logoutUser() {
    try {
        await signOut(auth);
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Database functions
async function createSession(sessionData) {
    try {
        const sessionRef = await addDoc(collection(db, 'sessions'), {
            ...sessionData,
            ownerId: currentUser.uid,
            createdAt: new Date()
        });
        
        // Update user's sessions list
        const userRef = doc(db, 'users', currentUser.uid);
        const userDoc = await getDoc(userRef);
        const userData = userDoc.data();
        const updatedSessions = [...(userData.sessions || []), sessionRef.id];
        
        await updateDoc(userRef, {
            sessions: updatedSessions
        });
        
        return { success: true, sessionId: sessionRef.id };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function getSession(sessionId) {
    try {
        const sessionDoc = await getDoc(doc(db, 'sessions', sessionId));
        if (sessionDoc.exists()) {
            return { success: true, data: { id: sessionDoc.id, ...sessionDoc.data() } };
        } else {
            return { success: false, error: 'Session not found' };
        }
    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function updateSession(sessionId, updates) {
    try {
        await updateDoc(doc(db, 'sessions', sessionId), updates);
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function deleteSession(sessionId) {
    try {
        console.log('Deleting session from Firestore:', sessionId);
        await deleteDoc(doc(db, 'sessions', sessionId));
        
        // Also remove from user's sessions list
        if (currentUser) {
            const userRef = doc(db, 'users', currentUser.uid);
            const userDoc = await getDoc(userRef);
            
            if (userDoc.exists()) {
                const userData = userDoc.data();
                const updatedSessions = (userData.sessions || []).filter(sid => sid !== sessionId);
                
                await updateDoc(userRef, {
                    sessions: updatedSessions
                });
            }
        }
        
        return { success: true };
    } catch (error) {
        console.error('Error deleting session:', error);
        return { success: false, error: error.message };
    }
}

async function getUserSessions(userId) {
    try {
        console.log('Getting sessions for user:', userId);
        const q = query(
            collection(db, 'sessions'), 
            where('ownerId', '==', userId)
        );
        const querySnapshot = await getDocs(q);
        const sessions = [];
        querySnapshot.forEach((doc) => {
            sessions.push({ id: doc.id, ...doc.data() });
        });
        
        // Sort by creation date in JavaScript (newest first)
        sessions.sort((a, b) => {
            const dateA = a.createdAt?.seconds ? new Date(a.createdAt.seconds * 1000) : new Date(a.createdAt);
            const dateB = b.createdAt?.seconds ? new Date(b.createdAt.seconds * 1000) : new Date(b.createdAt);
            return dateB - dateA;
        });
        
        console.log('Sessions retrieved:', sessions.length);
        return { success: true, sessions };
    } catch (error) {
        console.error('Error getting user sessions:', error);
        return { success: false, error: error.message };
    }
}

// Real-time session updates
function subscribeToSession(sessionId, callback) {
    const sessionRef = doc(db, 'sessions', sessionId);
    return onSnapshot(sessionRef, (doc) => {
        if (doc.exists()) {
            callback({ id: doc.id, ...doc.data() });
        }
    });
}

// Utility functions
function showUserInterface() {
    const authContainer = document.getElementById('authContainer');
    const mainContainer = document.getElementById('mainContainer');
    const userInfo = document.getElementById('userInfo');
    
    if (authContainer) authContainer.style.display = 'none';
    if (mainContainer) mainContainer.style.display = 'block';
    if (userInfo && currentUser) {
        userInfo.innerHTML = `
            <span>Welcome, ${currentUser.displayName || currentUser.email}</span>
            <button id="logoutBtn" class="logout-btn">Logout</button>
        `;
        
        document.getElementById('logoutBtn').addEventListener('click', async () => {
            await logoutUser();
        });
    }
    
    // Load user sessions when the main interface is shown
    setTimeout(() => {
        if (window.loadUserSessions && typeof window.loadUserSessions === 'function') {
            console.log('Loading sessions from showUserInterface');
            window.loadUserSessions();
        }
    }, 1000);
}

function showAuthInterface() {
    const authContainer = document.getElementById('authContainer');
    const mainContainer = document.getElementById('mainContainer');
    
    if (authContainer) authContainer.style.display = 'block';
    if (mainContainer) mainContainer.style.display = 'none';
}

// Export functions for use in other files
window.FirebaseAPI = {
    auth,
    db,
    currentUser: () => currentUser,
    registerUser,
    loginUser,
    logoutUser,
    createSession,
    getSession,
    updateSession,
    deleteSession,
    getUserSessions,
    subscribeToSession
};