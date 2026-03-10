# Firebase Setup Guide for MR Tracker

This guide will help you set up Firebase for your MR Tracker application to enable persistent data storage and user authentication.

## Steps to Set Up Firebase

### 1. Create a Firebase Project

1. Go to the [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project" or "Add project"
3. Enter your project name (e.g., "mr-tracker")
4. Follow the setup wizard (you can disable Google Analytics for simplicity)
5. Click "Create project"

### 2. Enable Authentication

1. In your Firebase project console, click "Authentication" in the left sidebar
2. Click "Get started"
3. Go to the "Sign-in method" tab
4. Enable "Email/Password" provider
5. Click "Save"

### 3. Set up Cloud Firestore

1. In your Firebase project console, click "Firestore Database" in the left sidebar
2. Click "Create database"
3. Choose "Start in test mode" for now (you can configure security rules later)
4. Select a location for your database (choose one close to your users)
5. Click "Done"

### 4. Get Your Firebase Configuration

1. In your Firebase project console, click the gear icon (⚙️) next to "Project Overview"
2. Select "Project settings"
3. Scroll down to "Your apps" section
4. Click the web icon (`</>``) to add a web app
5. Enter app nickname (e.g., "MR Tracker Web")
6. Check "Also set up Firebase Hosting" if you want to use Firebase hosting
7. Click "Register app"
8. Copy the Firebase configuration object

### 5. Update Your Application

1. Open `firebase-config.js` in your MR Tracker project
2. Replace the placeholder configuration with your actual Firebase config:

```javascript
const firebaseConfig = {
    apiKey: "your-actual-api-key",
    authDomain: "your-project-id.firebaseapp.com",
    projectId: "your-actual-project-id",
    storageBucket: "your-project-id.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abcdef123456789"
};
```

### 6. Configure Firestore Security Rules (Important!)

For production use, update your Firestore security rules:

1. Go to Firestore Database in Firebase Console
2. Click on "Rules" tab
3. Replace the rules with:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only access their own user document
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Sessions can be read by anyone with the link, but only modified by authorized users
    match /sessions/{sessionId} {
      allow read: if true; // Anyone with the link can read
      allow write: if request.auth != null && 
        (request.auth.uid == resource.data.ownerId || 
         request.auth.uid in resource.data.authorizedUserIds);
    }
  }
}
```

4. Click "Publish"

## Testing Your Setup

1. Open your MR Tracker application
2. Try creating a new account
3. Sign in with your new account
4. Create a session
5. Check your Firebase Console to see the data being stored

## Troubleshooting

### Common Issues:

1. **"Firebase not initialized" error**: 
   - Make sure you've updated the configuration in `firebase-config.js`
   - Check browser console for any errors
   - Ensure all Firebase URLs are correct

2. **Authentication errors**:
   - Verify Email/Password is enabled in Firebase Authentication
   - Check that your domain is authorized in Firebase settings

3. **Firestore permission errors**:
   - Make sure you're in "test mode" during development
   - Check that security rules allow your operations

4. **Module import errors**:
   - Ensure you're serving the app over HTTP/HTTPS (not file://)
   - Use a local server like `python -m http.server` or `npx serve`

## Deployment Considerations

### For Netlify Deployment:

1. The Firebase configuration is included in your client-side code
2. Make sure to update Firestore security rules for production
3. Consider setting up Firebase hosting as an alternative
4. Set up environment variables for sensitive configuration if needed

### Security Notes:

- Firebase config in client-side code is normal and expected
- Security is handled by Firestore security rules, not by hiding config
- Always use proper security rules in production
- Consider implementing additional validation on the client side

## Production Enhancements

For production use, consider:

1. **Better Error Handling**: Add comprehensive error handling for network issues
2. **Offline Support**: Firebase supports offline data persistence
3. **Real-time Updates**: The app already includes real-time updates via Firestore
4. **Email Verification**: Enable email verification for new accounts
5. **Password Reset**: Implement password reset functionality
6. **Admin Panel**: Create an admin interface for session management
7. **Audit Logs**: Track all changes for compliance
8. **Rate Limiting**: Implement rate limiting for API calls

## Support

If you encounter issues:

1. Check the browser console for error messages
2. Verify your Firebase project configuration
3. Test with a simple Firebase example first
4. Check Firebase documentation at https://firebase.google.com/docs

## Cost Considerations

Firebase pricing:
- **Spark Plan (Free)**: Good for development and small projects
  - 1GB storage
  - 10K document reads/day
  - 20K document writes/day

- **Blaze Plan (Pay as you go)**: For production use
  - Usage-based pricing
  - More generous free tier
  - Required for Cloud Functions (if needed later)

Monitor your usage in the Firebase Console to stay within limits.