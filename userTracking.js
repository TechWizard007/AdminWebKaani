// User activity tracking for real-time active student monitoring
// This script should be included in student-facing pages

// Track user activity - call this when a user visits or interacts with the site
async function trackUserActivity(userId, userName, userEmail) {
    if (!userId) {
        console.warn('User ID not provided for activity tracking');
        return;
    }

    try {
        // Check if user exists
        const checkResponse = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}&select=id`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const existingUsers = await checkResponse.json();
        const now = new Date().toISOString();

        if (existingUsers && existingUsers.length > 0) {
            // User exists - update their active status and last_seen_at
            const updateResponse = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
                method: 'PATCH',
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    is_active: true,
                    last_seen_at: now
                })
            });

            if (!updateResponse.ok) {
                console.error('Failed to update user activity');
            }
        } else {
            // User doesn't exist - create new user record
            const createResponse = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    id: userId,
                    name: userName || 'Student',
                    email: userEmail || `${userId}@student.local`,
                    is_active: true,
                    last_seen_at: now,
                    role: 'user'
                })
            });

            if (!createResponse.ok) {
                console.error('Failed to create user activity record');
            }
        }
    } catch (error) {
        console.error('Error tracking user activity:', error);
    }
}

// Periodically update last_seen_at while user is on the page
let activityInterval = null;

function startActivityTracking(userId, userName, userEmail) {
    if (!userId) return;

    // Track immediately
    trackUserActivity(userId, userName, userEmail);

    // Update every 2 minutes while user is active
    if (activityInterval) {
        clearInterval(activityInterval);
    }

    activityInterval = setInterval(() => {
        trackUserActivity(userId, userName, userEmail);
    }, 120000); // 2 minutes

    // Track activity on user interactions
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach(event => {
        document.addEventListener(event, () => {
            trackUserActivity(userId, userName, userEmail);
        }, { passive: true });
    });

    // Mark as inactive when user leaves
    window.addEventListener('beforeunload', () => {
        markUserInactive(userId);
    });
}

// Mark user as inactive
async function markUserInactive(userId) {
    if (!userId) return;

    try {
        await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                is_active: false
            })
        });
    } catch (error) {
        console.error('Error marking user inactive:', error);
    }
}

// Auto-mark inactive users (users not seen in last 15 minutes)
async function cleanupInactiveUsers() {
    try {
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        
        await fetch(`${SUPABASE_URL}/rest/v1/users?is_active=eq.true&last_seen_at=lt.${fifteenMinutesAgo}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                is_active: false
            })
        });
    } catch (error) {
        console.error('Error cleaning up inactive users:', error);
    }
}

// Run cleanup every 5 minutes
setInterval(cleanupInactiveUsers, 5 * 60 * 1000);

