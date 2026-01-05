// User Management for Admin Dashboard
// Functions to view, manage, and disable user accounts

// Fetch and display all users
async function loadUsers() {
    const tableBody = document.getElementById('usersTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr class="loading-row"><td colspan="5">Loading users...</td></tr>';

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?select=id,name,email,is_active,last_seen_at,created_at&order=created_at.desc`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch users');
        }

        const users = await response.json();

        if (!users || users.length === 0) {
            tableBody.innerHTML = '<tr class="empty-row"><td colspan="5">No users found.</td></tr>';
            return;
        }

        tableBody.innerHTML = '';
        const inactiveThreshold = parseInt(document.getElementById('inactiveThreshold')?.value || 30);
        const thresholdDate = new Date();
        thresholdDate.setDate(thresholdDate.getDate() - inactiveThreshold);

        users.forEach(user => {
            const row = createUserRow(user, thresholdDate);
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading users:', error);
        tableBody.innerHTML = '<tr class="error-row"><td colspan="5">Failed to load users. Please try again.</td></tr>';
    }
}

// Create a table row for a user
function createUserRow(user, thresholdDate) {
    const row = document.createElement('tr');
    
    const isActive = user.is_active === true;
    const lastSeenAt = user.last_seen_at ? new Date(user.last_seen_at) : null;
    const isInactiveTooLong = lastSeenAt && lastSeenAt < thresholdDate;
    
    // Format last active date
    let lastActiveText = 'Never';
    if (lastSeenAt) {
        const now = new Date();
        const diffMs = now - lastSeenAt;
        const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        
        if (days > 0) {
            lastActiveText = `${days} day${days === 1 ? '' : 's'} ago`;
        } else if (hours > 0) {
            lastActiveText = `${hours} hour${hours === 1 ? '' : 's'} ago`;
        } else {
            lastActiveText = 'Just now';
        }
    }

    // Status badge
    const statusClass = isActive ? 'score-high' : 'score-low';
    const statusText = isActive ? 'Active' : 'Inactive';

    row.innerHTML = `
        <td class="user-name-cell">${escapeHtml(user.name || 'N/A')}</td>
        <td class="user-id-cell">${escapeHtml(user.email || 'N/A')}</td>
        <td>
            <span class="score-cell ${statusClass}">${statusText}</span>
        </td>
        <td class="date-cell">${lastActiveText}</td>
        <td>
            <div style="display: flex; gap: 0.5rem; align-items: center;">
                ${isInactiveTooLong && isActive ? `
                    <button class="modal-button danger" onclick="disableUser('${user.id}', '${escapeHtml(user.name || user.email)}')" title="Disable inactive account">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12z" stroke="currentColor" stroke-width="1.5" fill="none"/>
                            <path d="M5 8h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                        </svg>
                        Disable
                    </button>
                ` : ''}
                ${!isActive ? `
                    <button class="modal-button" onclick="enableUser('${user.id}', '${escapeHtml(user.name || user.email)}')" title="Enable account">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12z" stroke="currentColor" stroke-width="1.5" fill="none"/>
                            <path d="M6 8l1.5 1.5L10 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        Enable
                    </button>
                ` : ''}
            </div>
        </td>
    `;

    return row;
}

// Disable a user account
async function disableUser(userId, userName) {
    if (!confirm(`Are you sure you want to disable the account for "${userName}"?`)) {
        return;
    }

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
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

        if (!response.ok) {
            throw new Error('Failed to disable user');
        }

        alert(`Account for "${userName}" has been disabled successfully.`);
        loadUsers(); // Refresh the list
    } catch (error) {
        console.error('Error disabling user:', error);
        alert('Failed to disable user. Please try again.');
    }
}

// Enable a user account
async function enableUser(userId, userName) {
    if (!confirm(`Are you sure you want to enable the account for "${userName}"?`)) {
        return;
    }

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                is_active: true
            })
        });

        if (!response.ok) {
            throw new Error('Failed to enable user');
        }

        alert(`Account for "${userName}" has been enabled successfully.`);
        loadUsers(); // Refresh the list
    } catch (error) {
        console.error('Error enabling user:', error);
        alert('Failed to enable user. Please try again.');
    }
}

// Refresh users list
function refreshUsers() {
    loadUsers();
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    loadUsers();
    
    // Refresh when threshold changes
    const thresholdInput = document.getElementById('inactiveThreshold');
    if (thresholdInput) {
        thresholdInput.addEventListener('change', loadUsers);
    }
    
    // Auto-refresh every 30 seconds
    setInterval(loadUsers, 30000);
});

