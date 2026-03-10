# MR Tracker

A web-based merge request tracking system with user authentication and persistent storage, designed for collaborative approval workflows.

## Features

- **User Authentication**: Secure account creation and login system
- **Session Management**: Create and manage multiple tracking sessions
- **Persistent Storage**: All data saved to Firebase Cloud Firestore
- **Real-time Updates**: Live synchronization across all users
- **Access Control**: Manage user access with approval/rejection system
- **Approval Workflow**: Users can approve merge requests with visual feedback
- **Merge Management**: Designated users can merge or revoke merge requests
- **Sharing**: Easy link sharing with password protection
- **Session History**: View all your created sessions
- **Responsive Design**: Works on desktop and mobile devices

## 🚀 Quick Start

### Prerequisites
- A Firebase project (see [Firebase Setup Guide](FIREBASE_SETUP.md))
- Modern web browser
- Web server (for development)

### Setup

1. **Clone or download** this repository
2. **Set up Firebase** following the [Firebase Setup Guide](FIREBASE_SETUP.md)
3. **Update Firebase Configuration** in `firebase-config.js`
4. **Serve the application** using a web server (required for ES6 modules)

### Development Server Options

```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000

# Node.js (if you have npx)
npx serve .

# PHP
php -S localhost:8000
```

Then open http://localhost:8000 in your browser.

## How to Use

### Creating an Account

1. Visit the homepage
2. Click "Sign up here" 
3. Enter your full name, email, and password
4. Click "Create Account"
5. You're automatically signed in

### Signing In

1. Enter your email and password
2. Click "Sign In"
3. Access your dashboard

### Creating a Session

1. After signing in, fill out the session form:
   - Session title
   - Session password (for sharing)
2. Click "Create Session"
3. Your session is created and you're redirected to it

### Managing Your Sessions

- View all your sessions on the main dashboard
- Click "View Session" to open a session
- Click "Share Link" to copy the shareable URL
- Sessions show creation date, status, and approval count

### Joining a Session

1. Click on a shared session link
2. Enter the session password
3. **Wait for creator approval** - Password alone doesn't grant access
4. Once approved, your registered account name will be used automatically
5. Start participating in the approval process

### Session Management (Session Owner)

- **Access Requests**: Approve or reject user requests to join (required for all new users)
- **Merge Permissions**: Grant or revoke merge access to users
- **Real-time Monitoring**: See all updates instantly
- **Creator Privilege**: Session creators get immediate access without approval

### Access Control

- 🔐 **Creator Approval Required**: All new users need approval from session creator
- ✅ **One-time Approval**: Once approved, future access is automatic
- 👤 **Account-based**: Uses registered account names, no manual entry

### Approval Process

- Click "Approve" to add your approval
- Approved users are displayed in green badges
- Only authorized users can approve

### Merge Management

- Users with merge rights can change status to "Merged" or "Pending"
- Merge button becomes disabled and shows "Merged" when status is merged
- Only designated users can perform merge operations

## Architecture

### Frontend
- **Vanilla JavaScript** with ES6 modules
- **Firebase SDK v10** for authentication and database
- **CSS Grid/Flexbox** for responsive layout
- **Real-time listeners** for live updates

### Backend
- **Firebase Authentication** for user management
- **Cloud Firestore** for data persistence
- **Real-time database** for live updates
- **Security rules** for access control

### Data Structure

```
users/{userId}
├── email: string
├── displayName: string
├── createdAt: timestamp
└── sessions: array<sessionId>

sessions/{sessionId}
├── title: string
├── creator: string
├── ownerId: string (Firebase UID)
├── password: string
├── createdAt: timestamp
├── approvals: array<userName>
├── status: 'pending' | 'merged'
├── accessRequests: array<requestObject>
├── authorizedUsers: array<userName>
└── mergeUsers: array<userName>
```

## Deployment

### Netlify Deployment

1. **Build the project**: No build step required (vanilla JS)
2. **Set up Firebase**: Complete Firebase configuration
3. **Deploy to Netlify**:
   - Drag and drop method: Zip files and drop on Netlify
   - Git integration: Push to Git repo and connect to Netlify
   - CLI: Use `netlify deploy`

### Firebase Hosting (Alternative)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login and initialize
firebase login
firebase init hosting

# Deploy
firebase deploy
```

### Other Platforms
- **Vercel**: Drag and drop or Git integration
- **GitHub Pages**: Push to repository and enable Pages
- **Any static hosting**: Upload files to web server

## File Structure

```
MRTracker/
├── index.html              # Main landing/auth page
├── session.html            # Session management page
├── style.css              # Styling and responsive design
├── script.js              # Main page functionality
├── session.js             # Session page functionality
├── firebase-config.js     # Firebase configuration and API
├── netlify.toml          # Netlify configuration
├── _redirects            # URL routing for SPA
├── package.json          # Project metadata
├── README.md             # This documentation
└── FIREBASE_SETUP.md     # Firebase setup guide
```

## Security

### Authentication
- Email/password authentication via Firebase
- Password requirements (minimum 6 characters)
- Secure session management

### Data Protection
- Firestore security rules enforce access control
- Session owners control user permissions
- Password-protected session sharing

### Best Practices Implemented
- XSS protection headers
- Secure cookie settings
- Input validation and sanitization
- Rate limiting (via Firebase)

## Browser Compatibility

- **Chrome 60+**
- **Firefox 55+** 
- **Safari 12+**
- **Edge 79+**
- JavaScript ES6+ features required
- Responsive design for mobile devices

## Limitations & Considerations

### Current Limitations
- Session passwords stored in plain text (consider hashing for production)
- Limited user profile management
- No email notifications
- Basic access control (no fine-grained permissions)

### Production Considerations
- Implement proper Firestore security rules
- Add email verification for new accounts
- Set up monitoring and analytics
- Consider rate limiting and abuse protection
- Add proper error logging
- Implement data backup and recovery

## Future Enhancements

### Planned Features
- **Email Notifications**: Notify users of approvals/requests
- **Advanced Permissions**: Role-based access control
- **Session Templates**: Pre-configured session types
- **Export/Import**: Session data export capabilities
- **Audit Trail**: Complete change history
- **Mobile App**: Native iOS/Android apps
- **Integrations**: GitHub, GitLab, Azure DevOps integration
- **Analytics**: Usage statistics and insights

### Technical Improvements
- **Offline Support**: Progressive Web App (PWA)
- **Performance**: Code splitting and lazy loading
- **Testing**: Unit and integration tests
- **CI/CD**: Automated testing and deployment
- **Monitoring**: Application performance monitoring
- **Backup**: Automated data backup system

## Development

### Local Development
1. Follow setup instructions above
2. Make changes to HTML/CSS/JS files
3. Test with local web server
4. Deploy to staging environment

### Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

### Getting Help
- Check the [Firebase Setup Guide](FIREBASE_SETUP.md) for configuration help
- Review browser console for error messages
- Verify Firebase project setup and permissions
- Test with a simple Firebase example first

### Common Issues
- **Firebase initialization errors**: Check configuration in `firebase-config.js`
- **Authentication problems**: Verify Email/Password is enabled
- **Permission errors**: Check Firestore security rules
- **Module import errors**: Ensure serving over HTTP/HTTPS

### Reporting Issues
- Provide detailed error messages
- Include browser and OS information
- Describe steps to reproduce
- Check existing issues first

## License

This project is open source and available under the MIT License.

## Changelog

### Version 2.0.0 (Current)
- ✅ Firebase authentication system
- ✅ Persistent data storage
- ✅ Real-time updates
- ✅ User session management
- ✅ Account creation and login
- ✅ Session history dashboard

### Version 1.0.0 (Previous)
- Basic localStorage implementation
- No user authentication
- Session-based data only