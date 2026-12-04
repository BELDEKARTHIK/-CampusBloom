const { pool } = require('../config/db');

// Maps a screening type + flags to relevant `resources.category` values.
// This is the ONLY place resource IDs are chosen — the AI never invents one.
const TYPE_CATEGORIES = {
  depression: ['depression', 'emotional-wellbeing', 'self-care', 'burnout', 'mindfulness'],
  anxiety: ['anxiety', 'mindfulness', 'breathing', 'emotional-wellbeing'],
  stress: ['stress-management', 'breathing', 'mindfulness', 'self-care', 'burnout'],
};

const ACADEMIC_CATEGORIES = [
  'academic-stress',
  'study-techniques',
  'time-management',
  'procrastination',
  'concentration',
  'motivation',
  'exam-prep',
  'pomodoro',
];

const SLEEP_CATEGORIES = ['sleep'];

/**
 * @param {Object} opts
 * @param {'depression'|'anxiety'|'stress'} opts.assessmentType
 * @param {boolean} opts.academicStressFlagged
 * @param {boolean} opts.sleepFlagged
 * @param {number} [opts.limit]
 * @returns {Promise<Array>} resource rows
 */
async function getRecommendedResources({ assessmentType, academicStressFlagged, sleepFlagged, limit = 6 }) {
  let categories = [...(TYPE_CATEGORIES[assessmentType] || [])];
  if (academicStressFlagged) categories.push(...ACADEMIC_CATEGORIES);
  if (sleepFlagged) categories.push(...SLEEP_CATEGORIES);
  categories = [...new Set(categories)];

  if (categories.length === 0) return [];

  const placeholders = categories.map((_, i) => `:cat${i}`).join(', ');
  const params = {};
  categories.forEach((c, i) => (params[`cat${i}`] = c));

  const [rows] = await pool.query(
    `SELECT id, title, description, category, resource_type, resource_url, difficulty_level, tags
     FROM resources
     WHERE category IN (${placeholders})
     ORDER BY FIELD(category, ${placeholders}), created_at DESC
     LIMIT ${Number(limit)}`,
    params
  );
  return rows;
}

/**
 * Feature suggestions matching the "recommend existing CampusBloom features"
 * requirement — deterministic, no AI, used both alongside the AI result and
 * as the full fallback when AI is unavailable.
 */
function getSuggestedFeatures({ assessmentType, academicStressFlagged, sleepFlagged }) {
  const features = new Set();
  if (assessmentType === 'stress' || assessmentType === 'anxiety') {
    features.add('Focus & Breathe');
    features.add('Journal');
  }
  if (assessmentType === 'depression') {
    features.add('Mood Tracker');
    features.add('Journal');
  }
  if (academicStressFlagged) {
    features.add('Study Planner');
    features.add('Study Hub');
  }
  if (sleepFlagged) {
    features.add('Habit Tracker');
  }
  return [...features];
}

/**
 * Static, deterministic fallback analysis used when the AI is unavailable
 * (missing ANTHROPIC_API_KEY) or the AI call fails. The questionnaire and
 * result must always work even without AI — this keeps that promise.
 */
function getFallbackAnalysis({ assessmentType, categoryLabel, academicStressFlagged, sleepFlagged, candidateResources }) {
  const byType = {
    depression: {
      explanation: `Your responses suggest a level of depressive symptoms in the "${categoryLabel}" range. This is a screening result, not a diagnosis.`,
      whatItMayIndicate:
        'Your responses may indicate you have been experiencing low mood, low energy, or reduced interest in things more than usual lately.',
      dailyActions: [
        'Do one small, kind thing for yourself today, even a 5-minute walk outside.',
        'Reach out to one person you trust, just to check in.',
        'Log how you\'re feeling in the Mood Tracker — noticing patterns can help.',
      ],
      breathingSuggestions: ['Try a short guided breathing session in Focus & Breathe when things feel heavy.'],
    },
    anxiety: {
      explanation: `Your responses suggest a level of anxiety symptoms in the "${categoryLabel}" range. This is a screening result, not a diagnosis.`,
      whatItMayIndicate:
        'Your responses may indicate you have been feeling more worried, on-edge, or tense than usual lately.',
      dailyActions: [
        'Try a 3-5 minute breathing exercise before your next class or study session.',
        'Write down one worry and one thing within your control about it in the Journal.',
        'Take a short screen break if you notice racing thoughts building up.',
      ],
      breathingSuggestions: ['Box breathing (4 counts in, 4 hold, 4 out, 4 hold) is a good place to start.'],
    },
    stress: {
      explanation: `Your responses suggest a level of perceived stress in the "${categoryLabel}" range. This is a screening result, not a diagnosis.`,
      whatItMayIndicate: 'Your responses may indicate your workload or circumstances have been feeling harder to manage than usual.',
      dailyActions: [
        'Pick your top one priority for today instead of trying to do everything.',
        'Take a 10-15 minute break using Focus & Breathe between study blocks.',
        'Jot down what\'s weighing on you in the Journal to get it out of your head.',
      ],
      breathingSuggestions: ['A few minutes of slow breathing can lower physical stress before you tackle your next task.'],
    },
  };

  const base = byType[assessmentType];
  return {
    explanation: base.explanation,
    whatItMayIndicate: base.whatItMayIndicate,
    dailyActions: base.dailyActions,
    studySuggestions: academicStressFlagged
      ? [
          'Break your next assignment into smaller steps in the Study Planner.',
          'Try a focused 25-minute study session in Study Hub, then a real break.',
        ]
      : [],
    sleepSuggestions: sleepFlagged
      ? ['Aim for a consistent wind-down routine tonight — same bedtime, screens off a bit earlier.']
      : [],
    breathingSuggestions: base.breathingSuggestions,
    suggestedFeatures: getSuggestedFeatures({ assessmentType, academicStressFlagged, sleepFlagged }),
    resourceHighlights: candidateResources.slice(0, 3).map((r) => ({ id: r.id, why: 'Related to what you shared.' })),
    whenToTalkToSomeone:
      'If these feelings are sticking around, getting stronger, or making daily life harder, consider talking to a counselor or another trusted professional — that\'s a strong, proactive step, not a last resort.',
    disclaimer:
      'This is a screening result, not a medical diagnosis. Personalized AI analysis is temporarily unavailable, so this is a general, pre-written guide. If you\'re concerned, please reach out to a counselor or healthcare provider.',
    aiGenerated: false,
  };
}

module.exports = { getRecommendedResources, getSuggestedFeatures, getFallbackAnalysis };
