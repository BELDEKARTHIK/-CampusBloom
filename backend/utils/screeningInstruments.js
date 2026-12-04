/**
 * CampusBloom Mental Health Check — screening instruments.
 *
 * Uses the structure of established, widely-used student/clinical screening
 * questionnaires rather than an invented scoring system:
 *  - Depression -> PHQ-9-style item set (9 items, 0-3 each, includes a
 *    dedicated safety item on thoughts of self-harm).
 *  - Anxiety    -> GAD-7-style item set (7 items, 0-3 each).
 *  - Stress     -> PSS-10-style item set (10 items, 0-4 each, 4 reverse-scored).
 *
 * IMPORTANT: everything here is deterministic. No AI is involved in scoring,
 * category assignment, or safety-flag detection — the AI only ever receives
 * the already-computed result and writes a supportive explanation around it.
 *
 * These are SCREENING tools, not diagnostic instruments. Category labels are
 * deliberately phrased as "may indicate" / "consistent with", never as a
 * diagnosis.
 */

const INSTRUMENTS = {
  depression: {
    type: 'depression',
    title: 'Depression Symptom Check',
    intro:
      "Over the last 2 weeks, how often have you been bothered by any of the following? This is a screening tool, not a diagnosis — only a licensed professional can diagnose a mental health condition.",
    scaleLabels: ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'],
    maxPerItem: 3,
    questions: [
      { key: 'dep_1', text: 'Little interest or pleasure in doing things' },
      { key: 'dep_2', text: 'Feeling down, depressed, or hopeless' },
      { key: 'dep_3', text: 'Trouble falling or staying asleep, or sleeping too much' },
      { key: 'dep_4', text: 'Feeling tired or having little energy' },
      { key: 'dep_5', text: 'Poor appetite or overeating' },
      { key: 'dep_6', text: 'Feeling bad about yourself — or that you are a failure or have let yourself or your family down' },
      { key: 'dep_7', text: 'Trouble concentrating on things, such as schoolwork or reading' },
      { key: 'dep_8', text: 'Moving or speaking noticeably slower than usual, or the opposite — being fidgety or restless' },
      {
        key: 'dep_9',
        text: 'Thoughts that you would be better off dead, or of hurting yourself in some way',
        isSafetyQuestion: true,
      },
    ],
    // Standard PHQ-9-style severity bands (0-27 total).
    categories: [
      { max: 4, code: 'minimal', label: 'minimal depressive symptoms' },
      { max: 9, code: 'mild', label: 'mild depressive symptoms' },
      { max: 14, code: 'moderate', label: 'moderate depressive symptoms' },
      { max: 19, code: 'moderately_severe', label: 'moderately severe depressive symptoms' },
      { max: 27, code: 'severe', label: 'severe depressive symptoms' },
    ],
  },

  anxiety: {
    type: 'anxiety',
    title: 'Anxiety Symptom Check',
    intro:
      "Over the last 2 weeks, how often have you been bothered by any of the following? This is a screening tool, not a diagnosis — only a licensed professional can diagnose a mental health condition.",
    scaleLabels: ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'],
    maxPerItem: 3,
    questions: [
      { key: 'anx_1', text: 'Feeling nervous, anxious, or on edge' },
      { key: 'anx_2', text: 'Not being able to stop or control worrying' },
      { key: 'anx_3', text: 'Worrying too much about different things (classes, exams, the future)' },
      { key: 'anx_4', text: 'Trouble relaxing' },
      { key: 'anx_5', text: "Being so restless that it's hard to sit still" },
      { key: 'anx_6', text: 'Becoming easily annoyed or irritable' },
      { key: 'anx_7', text: 'Feeling afraid, as if something awful might happen' },
    ],
    // Standard GAD-7-style severity bands (0-21 total).
    categories: [
      { max: 4, code: 'minimal', label: 'minimal anxiety symptoms' },
      { max: 9, code: 'mild', label: 'mild anxiety symptoms' },
      { max: 14, code: 'moderate', label: 'moderate anxiety symptoms' },
      { max: 21, code: 'severe', label: 'severe anxiety symptoms' },
    ],
  },

  stress: {
    type: 'stress',
    title: 'Stress Level Check',
    intro:
      'In the last month, how often have you felt or thought the following? This is a screening tool, not a diagnosis.',
    scaleLabels: ['Never', 'Almost never', 'Sometimes', 'Fairly often', 'Very often'],
    maxPerItem: 4,
    questions: [
      { key: 'str_1', text: 'Been upset because of something that happened unexpectedly' },
      { key: 'str_2', text: 'Felt that you were unable to control the important things in your life' },
      { key: 'str_3', text: 'Felt nervous and stressed' },
      { key: 'str_4', text: 'Felt confident about your ability to handle your personal problems', reverseScored: true },
      { key: 'str_5', text: 'Felt that things were going your way', reverseScored: true },
      { key: 'str_6', text: 'Found that you could not cope with all the things you had to do' },
      { key: 'str_7', text: 'Been able to control irritations in your life', reverseScored: true },
      { key: 'str_8', text: 'Felt that you were on top of things', reverseScored: true },
      { key: 'str_9', text: 'Been angered because of things outside of your control' },
      { key: 'str_10', text: 'Felt difficulties were piling up so high that you could not overcome them' },
    ],
    // Standard PSS-10-style bands (0-40 total).
    categories: [
      { max: 13, code: 'low', label: 'low perceived stress' },
      { max: 26, code: 'moderate', label: 'moderate perceived stress' },
      { max: 40, code: 'high', label: 'high perceived stress' },
    ],
  },
};

function getInstrument(type) {
  const instrument = INSTRUMENTS[type];
  if (!instrument) {
    const err = new Error(`Unknown assessment type: ${type}`);
    err.status = 400;
    throw err;
  }
  return instrument;
}

/**
 * @param {string} type - 'depression' | 'anxiety' | 'stress'
 * @param {Object} responses - { [question_key]: number }
 * @returns {{
 *   totalScore:number, maxScore:number, category:{code,label},
 *   safetyFlag:boolean, sleepFlagged:boolean,
 *   normalizedResponses: {key,value}[]
 * }}
 * Note: academic-stress flagging is not part of the standardized item set —
 * it's derived in the controller from the student's optional "concerns"
 * checkboxes plus (for anxiety) the "worrying about classes/exams" item.
 */
function scoreAssessment(type, responses) {
  const instrument = getInstrument(type);
  let totalScore = 0;
  let safetyFlag = false;
  let sleepFlagged = false;
  const normalizedResponses = [];

  for (const q of instrument.questions) {
    const raw = Number(responses?.[q.key]);
    if (!Number.isInteger(raw) || raw < 0 || raw > instrument.maxPerItem) {
      const err = new Error(`Missing or invalid response for "${q.key}".`);
      err.status = 400;
      throw err;
    }
    const scored = q.reverseScored ? instrument.maxPerItem - raw : raw;
    totalScore += scored;
    normalizedResponses.push({ key: q.key, value: raw });

    // Safety question: ANY response above "Not at all" (raw > 0) is treated
    // as concerning. This check is deterministic and never delegated to the AI.
    if (q.isSafetyQuestion && raw > 0) safetyFlag = true;

    // Simple deterministic sleep flag (depression item 3) used to steer
    // personalized recommendations toward sleep resources/challenge.
    if (q.key === 'dep_3' && raw >= 2) sleepFlagged = true;
  }

  const maxScore = instrument.questions.length * instrument.maxPerItem;

  const category =
    instrument.categories.find((c) => totalScore <= c.max) ||
    instrument.categories[instrument.categories.length - 1];

  return {
    totalScore,
    maxScore,
    category,
    safetyFlag,
    sleepFlagged,
    normalizedResponses,
  };
}

module.exports = { INSTRUMENTS, getInstrument, scoreAssessment };
