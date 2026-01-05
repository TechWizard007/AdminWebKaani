# User Activity Tracking Guide

This guide explains how to use the real-time active student tracking system.

## Overview

The system tracks active students in real-time by monitoring when users visit and interact with your web application. The active student count is displayed on the admin dashboard and updates every 30 seconds.

## Database Setup

The `users` table has been updated with the following fields:
- `is_active` (boolean): Marks if a user is currently active
- `last_seen_at` (timestamp): Records when the user was last seen

## How to Track Student Activity

### Option 1: Include the tracking script in student-facing pages

Add the following to any student-facing HTML page:

```html
<script src="config.js"></script>
<script src="userTracking.js"></script>
<script>
    // When a student logs in or visits the page
    document.addEventListener('DOMContentLoaded', function() {
        // Get student information (from your authentication system)
        const studentId = 'user-uuid-here'; // Replace with actual student ID
        const studentName = 'Student Name'; // Replace with actual student name
        const studentEmail = 'student@example.com'; // Replace with actual student email
        
        // Start tracking
        startActivityTracking(studentId, studentName, studentEmail);
    });
</script>
```

### Option 2: Manual tracking

If you need more control, you can call the tracking functions directly:

```javascript
// Track a single activity event
trackUserActivity(userId, userName, userEmail);

// Start continuous tracking (updates every 2 minutes)
startActivityTracking(userId, userName, userEmail);

// Mark user as inactive when they leave
markUserInactive(userId);
```

## How It Works

1. **Activity Detection**: The system tracks user activity through:
   - Page visits
   - Mouse movements
   - Keyboard input
   - Scrolling
   - Touch events

2. **Active Status**: A user is considered "active" if:
   - `is_active = true` in the database
   - They have been seen within the last 15 minutes

3. **Automatic Cleanup**: Users are automatically marked as inactive if they haven't been seen in the last 15 minutes.

4. **Real-time Updates**: The admin dashboard updates the active student count every 30 seconds.

## Dashboard Display

The "Active Students" card on the admin dashboard (`index.html`) automatically displays the count of active students and refreshes every 30 seconds.

## Example Integration

Here's a complete example for a student login page:

```html
<!DOCTYPE html>
<html>
<head>
    <title>Student Portal</title>
    <script src="config.js"></script>
    <script src="userTracking.js"></script>
</head>
<body>
    <h1>Welcome, Student!</h1>
    
    <script>
        // After student logs in, get their info
        const studentInfo = JSON.parse(localStorage.getItem('studentInfo'));
        
        if (studentInfo) {
            startActivityTracking(
                studentInfo.id,
                studentInfo.name,
                studentInfo.email
            );
        }
    </script>
</body>
</html>
```

## Notes

- The tracking system uses Supabase REST API
- RLS (Row Level Security) policies are configured to allow anonymous access for tracking
- Users are automatically cleaned up after 15 minutes of inactivity
- The system is designed to be lightweight and non-intrusive

