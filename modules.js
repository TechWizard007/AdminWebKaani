// Module management functionality
const ACTIVITY_LOG_ENDPOINT = `${SUPABASE_URL}/rest/v1/activity_logs`;
let modulesCache = [];

async function logActivity(entry) {
    try {
        await fetch(ACTIVITY_LOG_ENDPOINT, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(entry)
        });
    } catch (error) {
        console.error('Failed to log activity:', error);
    }
}

// Update module count on dashboard
async function updateModuleCount() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?select=id`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'count=exact'
            }
        });
        
        if (response.ok) {
            // Get count from Content-Range header
            const contentRange = response.headers.get('content-range');
            let count = '0';
            
            if (contentRange) {
                // Content-Range format: "0-9/100" where 100 is the total count
                const parts = contentRange.split('/');
                if (parts.length > 1) {
                    count = parts[1] || '0';
                }
            }
            
            // Fallback: count the array if Content-Range parsing fails
            if (count === '0' || !contentRange) {
                const modules = await response.json();
                count = Array.isArray(modules) ? modules.length.toString() : '0';
            }
            
            // Update count in dashboard
            const countElement = document.getElementById('totalModulesCount');
            if (countElement) {
                countElement.textContent = count;
            }
            
            // Also update if we're on modules page
            const modulesPageCount = document.getElementById('modulesPageCount');
            if (modulesPageCount) {
                modulesPageCount.textContent = count;
            }
        }
    } catch (error) {
        console.error('Error updating module count:', error);
    }
}

// Open module modal (for creating)
function openModuleModal() {
    const modal = document.getElementById('moduleModal');
    if (modal) {
        modal.classList.add('active');
        // Reset form
        document.getElementById('moduleForm').reset();
        document.getElementById('fileLabel').textContent = 'Choose PDF file';
        // Set form mode to create
        document.getElementById('moduleForm').dataset.mode = 'create';
        document.querySelector('#moduleModal .modal-header h3').textContent = 'Create New Module';
        document.querySelector('#moduleForm button[type="submit"]').textContent = 'Create';
        // Clear any hidden module ID
        const moduleIdInput = document.getElementById('moduleId');
        if (moduleIdInput) {
            moduleIdInput.remove();
        }
    }
}

// Open edit module modal
async function openEditModuleModal(moduleId) {
    try {
        // Fetch module data
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?id=eq.${moduleId}&select=*`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to load module');
        }
        
        const modules = await response.json();
        modulesCache = modules;
        if (modules.length === 0) {
            alert('Module not found');
            return;
        }
        
        const module = modules[0];
        
        // Populate form with module data
        document.getElementById('moduleTitle').value = module.title;
        document.getElementById('moduleDescription').value = module.description || '';
        document.getElementById('fileLabel').textContent = module.file_name || 'Choose PDF file';
        
        // Set form mode to edit
        const form = document.getElementById('moduleForm');
        form.dataset.mode = 'edit';
        
        // Add hidden input for module ID
        let moduleIdInput = document.getElementById('moduleId');
        if (!moduleIdInput) {
            moduleIdInput = document.createElement('input');
            moduleIdInput.type = 'hidden';
            moduleIdInput.id = 'moduleId';
            moduleIdInput.name = 'moduleId';
            form.appendChild(moduleIdInput);
        }
        moduleIdInput.value = module.id;
        
        // Update modal title and button
        document.querySelector('#moduleModal .modal-header h3').textContent = 'Edit Module';
        document.querySelector('#moduleForm button[type="submit"]').textContent = 'Update';
        
        // Open modal
        const modal = document.getElementById('moduleModal');
        if (modal) {
            modal.classList.add('active');
        }
    } catch (error) {
        console.error('Error loading module:', error);
        alert('Failed to load module. Please try again.');
    }
}

// View PDF file
function viewPDF(moduleId) {
    // Fetch module data
    fetch(`${SUPABASE_URL}/rest/v1/modules?id=eq.${moduleId}&select=file_data,file_name`, {
        method: 'GET',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Failed to load PDF');
        }
        return response.json();
    })
    .then(modules => {
        if (modules.length === 0) {
            alert('PDF not found');
            return;
        }
        
        const module = modules[0];
        if (!module.file_data) {
            alert('PDF file data not available');
            return;
        }
        
        try {
            // Convert base64 to blob
            const base64Data = module.file_data.split(',')[1] || module.file_data;
            const byteCharacters = atob(base64Data);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
            
            // Create blob URL
            const blobUrl = URL.createObjectURL(blob);
            
            // Open PDF in new window/tab
            const newWindow = window.open(blobUrl, '_blank');
            
            if (!newWindow) {
                // If pop-up blocked, try using iframe in current page
                showPDFInModal(blobUrl, module.file_name);
            } else {
                // Clean up blob URL after window opens (with delay)
                setTimeout(() => {
                    URL.revokeObjectURL(blobUrl);
                }, 100);
            }
        } catch (error) {
            console.error('Error processing PDF:', error);
            // Fallback: try direct base64 approach
            const newWindow = window.open();
            if (newWindow) {
                newWindow.location.href = module.file_data;
            } else {
                alert('Please allow pop-ups to view PDF, or use the download option.');
            }
        }
    })
    .catch(error => {
        console.error('Error viewing PDF:', error);
        alert('Failed to open PDF. Please try again.');
    });
}

// Show PDF in modal (fallback if pop-up is blocked)
function showPDFInModal(blobUrl, fileName) {
    // Create modal for PDF viewing
    let pdfModal = document.getElementById('pdfViewerModal');
    if (!pdfModal) {
        pdfModal = document.createElement('div');
        pdfModal.id = 'pdfViewerModal';
        pdfModal.className = 'modal-overlay';
        pdfModal.innerHTML = `
            <div class="modal-content pdf-viewer-modal" style="max-width: 90vw; max-height: 90vh; width: 100%; height: 100%;">
                <div class="modal-header">
                    <h3>${fileName || 'PDF Viewer'}</h3>
                    <button class="modal-close" onclick="closePDFModal()">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                    </button>
                </div>
                <iframe id="pdfViewerFrame" src="${blobUrl}" style="width: 100%; height: calc(100% - 60px); border: none;"></iframe>
            </div>
        `;
        document.body.appendChild(pdfModal);
    } else {
        const frame = document.getElementById('pdfViewerFrame');
        if (frame) {
            frame.src = blobUrl;
        }
    }
    
    pdfModal.classList.add('active');
}

// Close PDF modal
function closePDFModal() {
    const pdfModal = document.getElementById('pdfViewerModal');
    if (pdfModal) {
        pdfModal.classList.remove('active');
        // Clean up blob URL
        const frame = document.getElementById('pdfViewerFrame');
        if (frame) {
            const blobUrl = frame.src;
            frame.src = '';
            if (blobUrl.startsWith('blob:')) {
                URL.revokeObjectURL(blobUrl);
            }
        }
    }
}

// Download PDF file
function downloadPDF(moduleId) {
    // Fetch module data
    fetch(`${SUPABASE_URL}/rest/v1/modules?id=eq.${moduleId}&select=file_data,file_name`, {
        method: 'GET',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Failed to load PDF');
        }
        return response.json();
    })
    .then(modules => {
        if (modules.length === 0) {
            alert('PDF not found');
            return;
        }
        
        const module = modules[0];
        if (!module.file_data) {
            alert('PDF file data not available');
            return;
        }
        
        try {
            // Convert base64 to blob
            const base64Data = module.file_data.split(',')[1] || module.file_data;
            const byteCharacters = atob(base64Data);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
            
            // Create blob URL and download
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = module.file_name || 'module.pdf';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Clean up blob URL
            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 100);
        } catch (error) {
            console.error('Error downloading PDF:', error);
            // Fallback: direct download
            const link = document.createElement('a');
            link.href = module.file_data;
            link.download = module.file_name || 'module.pdf';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    })
    .catch(error => {
        console.error('Error downloading PDF:', error);
        alert('Failed to download PDF. Please try again.');
    });
}

// Close module modal
function closeModuleModal() {
    const modal = document.getElementById('moduleModal');
    if (modal) {
        modal.classList.remove('active');
        // Reset form
        const form = document.getElementById('moduleForm');
        if (form) {
            form.reset();
            form.dataset.mode = '';
        }
        document.getElementById('fileLabel').textContent = 'Choose PDF file';
        // Remove hidden module ID if exists
        const moduleIdInput = document.getElementById('moduleId');
        if (moduleIdInput) {
            moduleIdInput.remove();
        }
    }
}

// Handle file input change
document.addEventListener('DOMContentLoaded', function() {
    const fileInput = document.getElementById('moduleFile');
    const fileLabel = document.getElementById('fileLabel');
    
    if (fileInput && fileLabel) {
        fileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                // Validate PDF file
                if (file.type !== 'application/pdf') {
                    alert('Please select a PDF file.');
                    fileInput.value = '';
                    fileLabel.textContent = 'Choose PDF file';
                    return;
                }
                fileLabel.textContent = file.name;
            } else {
                fileLabel.textContent = 'Choose PDF file';
            }
        });
    }
    
    // Handle form submission (create or update)
    const moduleForm = document.getElementById('moduleForm');
    if (moduleForm) {
        moduleForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const title = document.getElementById('moduleTitle').value;
            const description = document.getElementById('moduleDescription').value;
            const fileInput = document.getElementById('moduleFile');
            const file = fileInput.files[0];
            const mode = moduleForm.dataset.mode || 'create';
            const moduleId = document.getElementById('moduleId')?.value;
            
            // For create mode, file is required
            if (mode === 'create' && !file) {
                alert('Please select a PDF file.');
                return;
            }
            
            // Validate PDF if file is selected
            if (file && file.type !== 'application/pdf') {
                alert('Please select a PDF file.');
                return;
            }
            
            // Show loading state
            const submitButton = moduleForm.querySelector('button[type="submit"]');
            const originalText = submitButton.textContent;
            submitButton.disabled = true;
            submitButton.textContent = mode === 'edit' ? 'Updating...' : 'Creating...';
            
            try {
                if (file) {
                    // Convert file to base64
                    const fileData = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                    
                    if (mode === 'edit') {
                        // Update module with new file
                        await updateModule(moduleId, {
                            title: title,
                            description: description || null,
                            file_name: file.name,
                            file_size: file.size,
                            file_data: fileData
                        });
                    } else {
                        // Create new module
                        await createModule({
                            title: title,
                            description: description || null,
                            file_name: file.name,
                            file_size: file.size,
                            file_data: fileData
                        });
                    }
                } else {
                    // Update module without changing file
                    await updateModule(moduleId, {
                        title: title,
                        description: description || null
                    });
                }
                
                // Close modal
                closeModuleModal();
                alert(mode === 'edit' ? 'Module updated successfully!' : 'Module created successfully!');
                
                // Reload modules list
                await loadModules();
                
                // Update dashboard count
                updateModuleCount();
                
            } catch (error) {
                console.error(`Error ${mode === 'edit' ? 'updating' : 'creating'} module:`, error);
                alert(`Failed to ${mode === 'edit' ? 'update' : 'create'} module. Please try again.`);
            } finally {
                submitButton.disabled = false;
                submitButton.textContent = originalText;
            }
        });
    }
    
    // Helper function to create module
    async function createModule(data) {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to create module');
        }
        
        const result = await response.json();
        const created = Array.isArray(result) ? result[0] : result;
        await logActivity({
            entity_type: 'module',
            entity_id: created?.id || null,
            action: 'created',
            title: created?.title || data.title,
            details: created?.description || null
        });
        return result;
    }
    
    // Helper function to update module
    async function updateModule(moduleId, data) {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?id=eq.${moduleId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to update module');
        }
        
        const result = await response.json();
        const updated = Array.isArray(result) ? result[0] : result;
        await logActivity({
            entity_type: 'module',
            entity_id: updated?.id || moduleId,
            action: 'updated',
            title: updated?.title || data.title,
            details: updated?.description ?? data.description ?? null
        });
        return result;
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('moduleModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeModuleModal();
            }
        });
    }
    
    // Load and display modules
    loadModules();
});

// Load and display modules (optimized - excludes file_data for faster loading)
async function loadModules() {
    try {
        // Show loading state immediately
        const emptyState = document.querySelector('.empty-state');
        let modulesContainer = document.getElementById('modulesContainer');
        
        if (emptyState && !modulesContainer) {
            emptyState.innerHTML = '<p>Loading modules...</p>';
        }
        
        // Fetch modules WITHOUT file_data to speed up loading
        // Only fetch essential fields needed for display
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?select=id,title,description,file_name,file_size,created_at&order=created_at.desc`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to load modules');
        }
        
        const modules = await response.json();
        
        // Cache modules for later use (without file_data)
        modulesCache = modules;
        
        // Get or create modules container (reuse variable declared above)
        modulesContainer = document.getElementById('modulesContainer');
        
        // Create modules container if it doesn't exist
        if (!modulesContainer && modules.length > 0) {
            const mainContent = document.querySelector('.main-content');
            const emptyStateElement = document.querySelector('.empty-state');
            if (mainContent && emptyStateElement) {
                const container = document.createElement('div');
                container.id = 'modulesContainer';
                container.className = 'modules-grid';
                emptyStateElement.insertAdjacentElement('afterend', container);
                modulesContainer = container;
            }
        }
        
        if (modules.length === 0) {
            if (emptyState) {
                emptyState.style.display = 'flex';
                emptyState.innerHTML = '<p>No modules yet. Create your first module to get started!</p>';
            }
            if (modulesContainer) {
                modulesContainer.style.display = 'none';
            }
            return;
        }
        
        if (emptyState) {
            emptyState.style.display = 'none';
        }
        
        // Display modules
        if (modulesContainer) {
            modulesContainer.style.display = 'grid';
            modulesContainer.innerHTML = '';
            
            modules.forEach(module => {
                const moduleCard = document.createElement('div');
                moduleCard.className = 'module-card';
                moduleCard.innerHTML = `
                    <div class="module-card-header">
                        <h4>${module.title}</h4>
                        <div class="module-actions">
                            <button class="view-module" onclick="viewPDF('${module.id}')" title="View PDF">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M8 2C4.5 2 1.73 4.11 0 7C1.73 9.89 4.5 12 8 12C11.5 12 14.27 9.89 16 7C14.27 4.11 11.5 2 8 2ZM8 10.5C5.79 10.5 4 8.71 4 6.5C4 4.29 5.79 2.5 8 2.5C10.21 2.5 12 4.29 12 6.5C12 8.71 10.21 10.5 8 10.5ZM8 4C6.62 4 5.5 5.12 5.5 6.5C5.5 7.88 6.62 9 8 9C9.38 9 10.5 7.88 10.5 6.5C10.5 5.12 9.38 4 8 4Z" fill="currentColor"/>
                                </svg>
                            </button>
                            <button class="download-module" onclick="downloadPDF('${module.id}')" title="Download PDF">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M8 11L8 3M8 11L5 8M8 11L11 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                                    <path d="M3 13H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                                </svg>
                            </button>
                            <button class="edit-module" onclick="openEditModuleModal('${module.id}')" title="Edit module">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M11.333 2.667a1.414 1.414 0 0 1 2 2L5.333 12.667l-2.666.666.667-2.666L11.333 2.667z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                                </svg>
                            </button>
                            <button class="delete-module" onclick="deleteModule('${module.id}')" title="Delete module">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M4 4L12 12M4 12L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    <p class="module-description">${module.description || 'No description'}</p>
                    <div class="module-footer">
                        <span class="module-file">${module.file_name}</span>
                        <span class="module-date">${new Date(module.created_at).toLocaleDateString()}</span>
                    </div>
                `;
                modulesContainer.appendChild(moduleCard);
            });
        } else {
            // Create modules container if it doesn't exist
            const mainContent = document.querySelector('.main-content');
            if (mainContent) {
                const container = document.createElement('div');
                container.id = 'modulesContainer';
                container.className = 'modules-grid';
                container.style.display = 'grid';
                
                modules.forEach(module => {
                    const moduleCard = document.createElement('div');
                    moduleCard.className = 'module-card';
                    moduleCard.innerHTML = `
                        <div class="module-card-header">
                            <h4>${module.title}</h4>
                            <div class="module-actions">
                                <button class="view-module" onclick="viewPDF('${module.id}')" title="View PDF">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M8 2C4.5 2 1.73 4.11 0 7C1.73 9.89 4.5 12 8 12C11.5 12 14.27 9.89 16 7C14.27 4.11 11.5 2 8 2ZM8 10.5C5.79 10.5 4 8.71 4 6.5C4 4.29 5.79 2.5 8 2.5C10.21 2.5 12 4.29 12 6.5C12 8.71 10.21 10.5 8 10.5ZM8 4C6.62 4 5.5 5.12 5.5 6.5C5.5 7.88 6.62 9 8 9C9.38 9 10.5 7.88 10.5 6.5C10.5 5.12 9.38 4 8 4Z" fill="currentColor"/>
                                    </svg>
                                </button>
                                <button class="download-module" onclick="downloadPDF('${module.id}')" title="Download PDF">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M8 11L8 3M8 11L5 8M8 11L11 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                                        <path d="M3 13H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                                    </svg>
                                </button>
                                <button class="edit-module" onclick="openEditModuleModal('${module.id}')" title="Edit module">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M11.333 2.667a1.414 1.414 0 0 1 2 2L5.333 12.667l-2.666.666.667-2.666L11.333 2.667z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                                    </svg>
                                </button>
                                <button class="delete-module" onclick="deleteModule('${module.id}')" title="Delete module">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M4 4L12 12M4 12L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                        <p class="module-description">${module.description || 'No description'}</p>
                        <div class="module-footer">
                            <span class="module-file">${module.file_name}</span>
                            <span class="module-date">${new Date(module.created_at).toLocaleDateString()}</span>
                        </div>
                    `;
                    container.appendChild(moduleCard);
                });
                
                const emptyStateElement = document.querySelector('.empty-state');
                if (emptyStateElement) {
                    emptyStateElement.insertAdjacentElement('afterend', container);
                } else {
                    mainContent.appendChild(container);
                }
            }
        }
        
        // Update dashboard count
        updateModuleCount();
    } catch (error) {
        console.error('Error loading modules:', error);
    }
}

// Delete module
async function deleteModule(moduleId) {
    if (!confirm('Are you sure you want to delete this module?')) {
        return;
    }
    
    const moduleInfo = modulesCache.find(module => module.id === moduleId);
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?id=eq.${moduleId}`, {
            method: 'DELETE',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to delete module');
        }
        
        await logActivity({
            entity_type: 'module',
            entity_id: moduleId,
            action: 'deleted',
            title: moduleInfo?.title || 'Module',
            details: moduleInfo?.description || null
        });
        
        // Reload modules
        loadModules();
        
        // Update dashboard count
        updateModuleCount();
    } catch (error) {
        console.error('Error deleting module:', error);
        alert('Failed to delete module. Please try again.');
    }
}

