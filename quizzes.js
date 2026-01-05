// Quiz management functionality
let cachedModules = [];
let pendingModuleSelection = null;
let currentQuestions = [];
let editingQuestionId = null;
const QUIZ_ENDPOINT = `${SUPABASE_URL}/rest/v1/quiz_questions`;
const ACTIVITY_LOG_ENDPOINT = `${SUPABASE_URL}/rest/v1/activity_logs`;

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

function getModuleTitleById(moduleId) {
    const module = cachedModules.find(m => m.id === moduleId);
    return module ? module.title : 'Unknown module';
}

async function fetchQuizQuestions() {
    const response = await fetch(`${QUIZ_ENDPOINT}?select=*`, {
        method: 'GET',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'count=exact'
        }
    });

    if (!response.ok) {
        throw new Error('Failed to load quiz questions');
    }

    const totalCount = parseInt(response.headers.get('content-range')?.split('/')[1] || '0', 10);
    const questions = await response.json();
    return { questions, totalCount };
}

async function createQuizQuestion(questionData) {
    const response = await fetch(QUIZ_ENDPOINT, {
        method: 'POST',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        },
        body: JSON.stringify(questionData)
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to save quiz question');
    }

    const data = await response.json();
    return data?.[0];
}

async function updateQuizQuestion(questionId, questionData) {
    const response = await fetch(`${QUIZ_ENDPOINT}?id=eq.${questionId}`, {
        method: 'PATCH',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        },
        body: JSON.stringify(questionData)
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to update quiz question');
    }

    const data = await response.json();
    return data?.[0];
}

async function deleteQuizQuestion(questionId) {
    const response = await fetch(`${QUIZ_ENDPOINT}?id=eq.${questionId}`, {
        method: 'DELETE',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
        }
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to delete quiz question');
    }
}

async function fetchModules(forceRefresh = false) {
    if (!forceRefresh && cachedModules.length > 0) {
        return cachedModules;
    }

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/modules?select=id,title&order=title.asc`, {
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

        cachedModules = await response.json();
        return cachedModules;
    } catch (error) {
        console.error('Error fetching modules:', error);
        cachedModules = [];
        return [];
    }
}

// Open quiz modal
function openQuizModal(moduleId = null, options = {}) {
    const { mode = 'create' } = options;
    const modal = document.getElementById('quizModal');
    if (modal) {
        pendingModuleSelection = moduleId;
        if (mode !== 'edit') {
            editingQuestionId = null;
        }

        const quizForm = document.getElementById('quizForm');
        if (quizForm) {
            if (mode !== 'edit') {
                quizForm.dataset.mode = 'create';
                const submitButton = quizForm.querySelector('.save-button');
                if (submitButton) {
                    submitButton.textContent = 'Save Question';
                }
            }
        }

        modal.classList.add('active');
        loadModules();
        // Reset form
        document.getElementById('quizForm').reset();
        document.getElementById('imageFileInput').value = '';
    }
}

// Close quiz modal
function closeQuizModal() {
    const modal = document.getElementById('quizModal');
    if (modal) {
        modal.classList.remove('active');
        pendingModuleSelection = null;
        editingQuestionId = null;
    }
}

// Load modules for dropdown (real-time from Supabase)
async function loadModules() {
    const moduleSelect = document.getElementById('quizModule');
    if (!moduleSelect) {
        return;
    }

    // Clear existing options except the placeholder
    while (moduleSelect.children.length > 1) {
        moduleSelect.removeChild(moduleSelect.lastChild);
    }

    moduleSelect.disabled = true;
    moduleSelect.classList.add('loading');

    const loadingOption = moduleSelect.children[0];
    const previousPlaceholder = loadingOption ? loadingOption.textContent : 'Select a module';
    if (loadingOption) {
        loadingOption.textContent = 'Loading modules...';
    }

    const modules = await fetchModules(true);

    if (modules.length > 0) {
        modules.forEach(module => {
            const option = document.createElement('option');
            option.value = module.id;
            option.textContent = module.title;
            moduleSelect.appendChild(option);
        });
        if (loadingOption) {
            loadingOption.textContent = previousPlaceholder;
        }
    } else {
        if (loadingOption) {
            loadingOption.textContent = 'No modules available';
        }
    }

    moduleSelect.disabled = false;
    moduleSelect.classList.remove('loading');

    if (pendingModuleSelection) {
        const optionExists = Array.from(moduleSelect.options).some(option => option.value === pendingModuleSelection);
        if (optionExists) {
            moduleSelect.value = pendingModuleSelection;
        }
        pendingModuleSelection = null;
    }
}

// Handle image upload
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (file) {
        // Validate image file
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file.');
            event.target.value = '';
            return;
        }
        
        // Convert to base64 and set in URL field
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('quizImage').value = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

// Clear quiz form
function clearQuizForm() {
    const form = document.getElementById('quizForm');
    if (form) {
        form.reset();
        document.getElementById('imageFileInput').value = '';
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Load questions on page load
    loadQuestions();
    
    // Close modal when clicking outside
    const modal = document.getElementById('quizModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeQuizModal();
            }
        });
    }
    
    // Handle form submission
    const quizForm = document.getElementById('quizForm');
    if (quizForm) {
        quizForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const moduleId = document.getElementById('quizModule').value;
            const category = document.getElementById('quizCategory').value;
            const difficulty = document.getElementById('quizDifficulty').value;
            const question = document.getElementById('quizQuestion').value;
            const imageUrl = document.getElementById('quizImage').value;
            const correctAnswer = document.querySelector('input[name="correctAnswer"]:checked');
            
            if (!correctAnswer) {
                alert('Please select the correct answer.');
                return;
            }
            
            const choiceA = document.getElementById('choiceAText').value;
            const choiceB = document.getElementById('choiceBText').value;
            const choiceC = document.getElementById('choiceCText').value;
            const choiceD = document.getElementById('choiceDText').value;
            const explanation = document.getElementById('quizExplanation').value;
            const submitButton = quizForm.querySelector('.save-button');
            const originalButtonText = submitButton ? submitButton.textContent : '';
            
            const mode = quizForm.dataset.mode || 'create';
            const questionPayload = {
                module_id: moduleId,
                category: category,
                difficulty: difficulty,
                question: question,
                image_url: imageUrl || null,
                choice_a: choiceA,
                choice_b: choiceB,
                choice_c: choiceC,
                choice_d: choiceD,
                correct_answer: correctAnswer.value,
                explanation: explanation || null
            };
            
            try {
                if (submitButton) {
                    submitButton.disabled = true;
                    submitButton.textContent = mode === 'edit' ? 'Updating...' : 'Saving...';
                }
                
                const moduleName = getModuleTitleById(moduleId);
                let savedQuestion;
                if (mode === 'edit' && editingQuestionId) {
                    savedQuestion = await updateQuizQuestion(editingQuestionId, questionPayload);
                    await logActivity({
                        entity_type: 'quiz',
                        entity_id: savedQuestion?.id || editingQuestionId,
                        action: 'updated',
                        title: savedQuestion?.question || question,
                        details: moduleName
                    });
                    alert('Question updated successfully!');
                    editingQuestionId = null;
                } else {
                    savedQuestion = await createQuizQuestion(questionPayload);
                    await logActivity({
                        entity_type: 'quiz',
                        entity_id: savedQuestion?.id || null,
                        action: 'created',
                        title: savedQuestion?.question || question,
                        details: moduleName
                    });
                    alert('Question saved successfully!');
                }

                clearQuizForm();
                closeQuizModal();
                await loadQuestions();
            } catch (error) {
                console.error('Error saving question:', error);
                alert(error.message || 'Failed to save question. Please try again.');
            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent = originalButtonText;
                }
                updateQuizCount();
            }
        });
    }
});

// Load and display questions grouped by module
async function loadQuestions() {
    const questionList = document.getElementById('questionList');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const questionListSection = document.getElementById('questionListSection');
    
    if (questionList) {
        questionList.innerHTML = '<div class="loading-message">Loading quiz questions...</div>';
    }
    
    try {
        const { questions, totalCount } = await fetchQuizQuestions();
        currentQuestions = questions;
        const modules = await fetchModules();
        
        if (!questions.length) {
            if (emptyStateContainer) {
                emptyStateContainer.style.display = 'flex';
            }
            if (questionListSection) {
                questionListSection.style.display = 'none';
            }
            updateQuizCount(0);
            return;
        }
        
        if (emptyStateContainer) {
            emptyStateContainer.style.display = 'none';
        }
        if (questionListSection) {
            questionListSection.style.display = 'block';
        }
        
        updateQuizCount(totalCount);
        
        if (questionList) {
            questionList.innerHTML = '';
        }
        
        const moduleMap = new Map();
        modules.forEach(module => {
            moduleMap.set(module.id, { module, questions: [] });
        });
        
        const unassignedGroup = { module: { id: '', title: 'Unassigned Module' }, questions: [] };
        
        questions.forEach(question => {
            const group = moduleMap.get(question.module_id);
            if (group) {
                group.questions.push(question);
            } else {
                unassignedGroup.questions.push(question);
            }
        });
        
        const groupedQuestions = Array.from(moduleMap.values()).filter(group => group.questions.length > 0);
        if (unassignedGroup.questions.length > 0) {
            groupedQuestions.push(unassignedGroup);
        }
        
        groupedQuestions.forEach(group => {
            const moduleCard = document.createElement('div');
            moduleCard.className = 'module-question-group';
            
            const header = document.createElement('div');
            header.className = 'module-question-header';
            
            const headerText = document.createElement('div');
            headerText.innerHTML = `
                <h4>${group.module.title || 'Untitled Module'}</h4>
                <p>${group.questions.length} ${group.questions.length === 1 ? 'question' : 'questions'}</p>
            `;
            header.appendChild(headerText);
            
            if (group.module.id) {
                const addButton = document.createElement('button');
                addButton.type = 'button';
                addButton.className = 'add-question-inline';
                addButton.textContent = 'Add Question';
                addButton.addEventListener('click', () => openQuizModal(group.module.id));
                header.appendChild(addButton);
            }
            
            moduleCard.appendChild(header);
            
            const moduleQuestionList = document.createElement('div');
            moduleQuestionList.className = 'module-question-list';
            
            group.questions.forEach((question, index) => {
                const questionCard = document.createElement('div');
                questionCard.className = 'module-question-card';
                
                const choicesMarkup = [
                    { key: 'A', value: question.choice_a },
                    { key: 'B', value: question.choice_b },
                    { key: 'C', value: question.choice_c },
                    { key: 'D', value: question.choice_d }
                ].map(choice => `
                    <div class="module-choice ${question.correct_answer === choice.key ? 'correct' : ''}">
                        <span class="module-choice-label">${choice.key}</span>
                        <span class="module-choice-text">${choice.value}</span>
                    </div>
                `).join('');
                
                questionCard.innerHTML = `
                    <div class="module-question-card-header">
                        <div class="question-meta-group">
                            <span class="question-number">Question ${index + 1}</span>
                            <span class="question-category">${question.category}</span>
                            <span class="question-difficulty ${question.difficulty.toLowerCase()}">${question.difficulty}</span>
                        </div>
                        <div class="question-actions">
                            <button class="edit-question" onclick="startEditQuestion('${question.id}')" title="Edit question">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M11.333 2.667a1.414 1.414 0 0 1 2 2L5.333 12.667l-2.666.666.667-2.666L11.333 2.667z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                                </svg>
                            </button>
                            <button class="delete-question" onclick="deleteQuestion('${question.id}')" title="Delete question">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M4 4L12 12M4 12L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    <p class="module-question-text">${question.question}</p>
                    ${question.image_url ? `<img src="${question.image_url}" alt="Question" class="module-question-image">` : ''}
                    <div class="module-question-choices">
                        ${choicesMarkup}
                    </div>
                    ${question.explanation ? `<p class="module-question-explanation"><strong>Explanation:</strong> ${question.explanation}</p>` : ''}
                `;
                
                moduleQuestionList.appendChild(questionCard);
            });
            
            moduleCard.appendChild(moduleQuestionList);
            if (questionList) {
                questionList.appendChild(moduleCard);
            }
        });
    } catch (error) {
        console.error('Error loading quiz questions:', error);
        if (questionList) {
            questionList.innerHTML = '<div class="error-message">Failed to load quiz questions. Please refresh.</div>';
        }
    }
}

// Delete question
async function deleteQuestion(questionId) {
    if (!confirm('Are you sure you want to delete this question?')) {
        return;
    }
    
    const question = currentQuestions.find(q => q.id === questionId);
    const moduleName = question ? getModuleTitleById(question.module_id) : null;
    
    try {
        await deleteQuizQuestion(questionId);
        await logActivity({
            entity_type: 'quiz',
            entity_id: questionId,
            action: 'deleted',
            title: question?.question || 'Quiz question',
            details: moduleName
        });
        await loadQuestions();
        updateQuizCount();
    } catch (error) {
        console.error('Error deleting question:', error);
        alert(error.message || 'Failed to delete quiz question. Please try again.');
    }
}

// Update quiz count on dashboard
async function updateQuizCount(forceCount) {
    try {
        const total = typeof forceCount === 'number' ? forceCount : await fetchQuizCount();
        const quizCountElement = document.getElementById('totalQuizzesCount');
        if (quizCountElement) {
            quizCountElement.textContent = total;
        }
    } catch (error) {
        console.error('Error updating quiz count:', error);
    }
}

async function fetchQuizCount() {
    const response = await fetch(`${QUIZ_ENDPOINT}?select=id`, {
        method: 'GET',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'count=exact'
        }
    });
    
    if (!response.ok) {
        throw new Error('Failed to retrieve quiz count');
    }
    
    const totalCount = parseInt(response.headers.get('content-range')?.split('/')[1] || '0', 10);
    return totalCount;
}

// Start editing an existing question
function startEditQuestion(questionId) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (!question) {
        alert('Question data not found. Please refresh and try again.');
        return;
    }

    editingQuestionId = questionId;
    openQuizModal(question.module_id, { mode: 'edit' });

    const quizForm = document.getElementById('quizForm');
    if (!quizForm) return;

    quizForm.dataset.mode = 'edit';
    const submitButton = quizForm.querySelector('.save-button');
    if (submitButton) {
        submitButton.textContent = 'Update Question';
    }

    document.getElementById('quizCategory').value = question.category;
    document.getElementById('quizDifficulty').value = question.difficulty;
    document.getElementById('quizQuestion').value = question.question;
    document.getElementById('quizImage').value = question.image_url || '';
    document.getElementById('choiceAText').value = question.choice_a;
    document.getElementById('choiceBText').value = question.choice_b;
    document.getElementById('choiceCText').value = question.choice_c;
    document.getElementById('choiceDText').value = question.choice_d;
    document.getElementById('quizExplanation').value = question.explanation || '';

    const correctRadio = document.querySelector(`input[name="correctAnswer"][value="${question.correct_answer}"]`);
    if (correctRadio) {
        correctRadio.checked = true;
    }
}

