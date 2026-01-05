# Quiz Progress Tracking Guide

## Overview

The learning progress system calculates student completion rates based on quiz scores. The progress is displayed as a percentage on the admin dashboard with a visual progress bar.

## How Progress is Calculated

The system calculates learning progress using the formula:
```
Progress = (Students who completed quizzes ÷ Total students) × 100
```

Or, when module tracking is available:
```
Progress = (Completed modules ÷ Total modules with quizzes) × 100
```

## Database Structure

The `quiz_scores` table now includes:
- `module_id` (UUID): Links the quiz score to a specific module
- `is_completed` (BOOLEAN): Marks whether the quiz was completed

## How to Track Module ID When Creating Quiz Scores

When a student completes a quiz, make sure to include the `module_id` in the quiz score record:

```javascript
// Example: Creating a quiz score with module tracking
async function saveQuizScore(userId, userName, moduleId, score, totalQuestions, correctAnswers) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/quiz_scores`, {
        method: 'POST',
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            user_id: userId,
            user_name: userName,
            module_id: moduleId,  // IMPORTANT: Include module_id
            score: score,
            total_questions: totalQuestions,
            correct_answers: correctAnswers,
            is_completed: true   // Mark as completed
        })
    });
    
    return response.json();
}
```

## Dashboard Display

The "Learning Progress" card on the admin dashboard shows:
- **Percentage**: The calculated progress percentage (e.g., "66.7%")
- **Progress Bar**: A visual representation of the progress with a purple gradient fill

The progress updates automatically every 30 seconds.

## Updating Existing Records

If you have existing quiz scores without `module_id`, you can update them:

```sql
-- Example: Update quiz scores to link to a module
-- (You'll need to determine the correct module_id for each score)
UPDATE public.quiz_scores 
SET module_id = 'your-module-uuid-here'
WHERE id = 'quiz-score-uuid-here';
```

## Notes

- Progress is calculated in real-time from the database
- The system automatically handles cases where `module_id` is not set
- Progress is capped at 100%
- The progress bar animates smoothly when the value changes

