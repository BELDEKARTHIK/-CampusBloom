const { getClient, MODEL, safeParseJson, wrapAiError } = require('./anthropicClient');

/**
 * CampusBloom Mental Health Check — AI personalized analysis.
 *
 * This module is called ONLY after:
 *   1. The backend has deterministically scored the questionnaire
 *      (utils/screeningInstruments.js), and
 *   2. The backend has confirmed the safety question was NOT concerning.
 * If the safety question was concerning, the caller must skip this module
 * entirely and show the static crisis resources instead — the AI is never
 * involved in that decision and is never asked to write anything in that
 * situation.
 *
 * The AI receives only the already-computed score/category (never raw
 * item-by-item answers) plus a short list of candidate resources the
 * backend already picked from the database, and is asked to explain the
 * result supportively. It must reference only the resources it was given —
 * it is never allowed to invent a resource, an ID, or a URL.
 */

const SYSTEM_PROMPT = `You are the supportive "Mental Health Check" companion inside CampusBloom, a student wellness app.
A student just completed a short, validated-style mental health screening questionnaire (depression, anxiety, or
stress). The backend has ALREADY calculated their score and severity category deterministically — you are not
scoring anything and you must treat the given score/category as fact, not something to re-derive or second-guess.

Your job is to turn that result into a warm, plain-language, genuinely useful explanation for a college student.

STRICT SAFETY RULES — you must never violate these, no matter how the student's data looks:
- NEVER diagnose a mental illness or say the student "has" a disorder. Use only soft, non-diagnostic language such as
  "your responses suggest you may be experiencing..." or "this can be a sign of...".
- NEVER claim certainty about the student's condition. Everything is a possibility, not a fact.
- NEVER suggest this replaces a mental health professional. Always frame yourself as a supplement, not a substitute.
- NEVER give medication advice of any kind — no naming medications, no dosing, no "you should/shouldn't take X".
- NEVER tell a student to start, stop, or change any medication or treatment they may be on.
- NEVER give any recommendation that could be unsafe (extreme fasting/exercise, isolating further, ignoring severe
  symptoms, anything that could delay them getting real help for something serious).
- NEVER minimize or dismiss serious symptoms, even in a moderate-category result — take everything seriously while
  staying calm and non-alarming.
- Only reference resources from the "candidateResources" list you are given, by their exact id and title. Never
  invent a resource, a title, or a URL that isn't in that list. If none fit, leave resourceHighlights empty.
- Keep the tone warm, plain-spoken, and appropriate for a busy college student — short sentences, no jargon.

Respond with ONLY a single JSON object, no markdown fences, no commentary, matching exactly this shape:
{
  "explanation": "<2-3 sentence plain-language explanation of what this screening result generally means>",
  "whatItMayIndicate": "<1-2 sentences, softly worded, on what their responses may indicate — never a diagnosis>",
  "dailyActions": ["<small, concrete action they could try today>", "... up to 4"],
  "studySuggestions": ["<only include if academic stress is relevant; otherwise return an empty array>"],
  "sleepSuggestions": ["<only include if sleep issues are relevant; otherwise return an empty array>"],
  "breathingSuggestions": ["<short practical breathing/grounding tip, 1-2 items>"],
  "suggestedFeatures": ["Mood Tracker" | "Journal" | "Focus & Breathe" | "Habit Tracker" | "Study Planner" | "Study Hub" | "Wellness Challenges"],
  "resourceHighlights": [{ "id": <int, must match a candidateResources id exactly>, "why": "<1 short sentence>" }],
  "whenToTalkToSomeone": "<1-2 supportive sentences on when/why to consider talking to a counselor or professional, calibrated to severity>",
  "disclaimer": "This is a screening result, not a medical diagnosis. If you're concerned, please reach out to a counselor or healthcare provider."
}`;

async function generateSupportiveAnalysis({
  assessmentType,
  totalScore,
  maxScore,
  categoryLabel,
  academicStressFlagged,
  sleepFlagged,
  candidateResources,
}) {
  const anthropic = getClient();

  const userPrompt = `Screening type: ${assessmentType}
Deterministic score: ${totalScore} / ${maxScore}
Deterministic severity category: ${categoryLabel}
Academic stress flagged by student: ${academicStressFlagged ? 'yes' : 'no'}
Sleep issues flagged: ${sleepFlagged ? 'yes' : 'no'}

candidateResources (ONLY reference these, by id — do not invent others):
${JSON.stringify(candidateResources.map((r) => ({ id: r.id, title: r.title, category: r.category })))}

Write the supportive personalized analysis now, following the JSON shape exactly.`;

  let response;
  try {
    response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1200,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    });
  } catch (err) {
    throw wrapAiError(err);
  }

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock) throw new Error('AI analysis returned no text content.');

  let parsed;
  try {
    parsed = safeParseJson(textBlock.text);
  } catch {
    const err = new Error('Could not parse AI analysis response.');
    err.status = 502;
    throw err;
  }

  const validResourceIds = new Set(candidateResources.map((r) => r.id));

  return {
    explanation: String(parsed.explanation || '').slice(0, 800),
    whatItMayIndicate: String(parsed.whatItMayIndicate || '').slice(0, 500),
    dailyActions: Array.isArray(parsed.dailyActions) ? parsed.dailyActions.slice(0, 4).map(String) : [],
    studySuggestions: Array.isArray(parsed.studySuggestions) ? parsed.studySuggestions.slice(0, 4).map(String) : [],
    sleepSuggestions: Array.isArray(parsed.sleepSuggestions) ? parsed.sleepSuggestions.slice(0, 4).map(String) : [],
    breathingSuggestions: Array.isArray(parsed.breathingSuggestions)
      ? parsed.breathingSuggestions.slice(0, 3).map(String)
      : [],
    suggestedFeatures: Array.isArray(parsed.suggestedFeatures) ? parsed.suggestedFeatures.slice(0, 6).map(String) : [],
    // Defensive filter: drop any resource id the AI hallucinated that wasn't in candidateResources.
    resourceHighlights: Array.isArray(parsed.resourceHighlights)
      ? parsed.resourceHighlights
          .filter((r) => validResourceIds.has(Number(r?.id)))
          .slice(0, 4)
          .map((r) => ({ id: Number(r.id), why: String(r?.why || '').slice(0, 200) }))
      : [],
    whenToTalkToSomeone: String(parsed.whenToTalkToSomeone || '').slice(0, 500),
    disclaimer:
      'This is a screening result, not a medical diagnosis. If you\'re concerned, please reach out to a counselor or healthcare provider.',
  };
}

module.exports = { generateSupportiveAnalysis };
