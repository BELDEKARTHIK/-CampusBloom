const { getClient, MODEL, safeParseJson, wrapAiError } = require('./anthropicClient');

/**
 * CampusBloom AI Tutor — "Teach Me Back"
 *
 * This was originally the one place in CampusBloom that calls an LLM.
 * Everything else in the app (XP, streaks, badges) is deliberately
 * rule-based — see utils/xp.js — but genuinely reading a student's
 * free-form explanation and finding the specific gaps in it needs a real
 * language model, not a keyword rule. The Mental Health Check's AI analysis
 * (utils/mentalHealthAI.js) now also exists, and shares this same
 * Anthropic client/config via utils/anthropicClient.js rather than
 * duplicating it.
 *
 * The model is asked to act like a patient Feynman-technique tutor: read what
 * the student wrote/said/drew about a topic, and report back what's solid and
 * what's missing, in strict JSON we can render directly in the UI.
 */

const SYSTEM_PROMPT = `You are the "Teach Me Back" tutor inside CampusBloom, a student wellness and study app.
A student just studied a topic and is now teaching it back to you, the way you'd explain it to a friend
(this is the Feynman technique — explaining something is the best test of whether you understand it).

Your job:
1. Read their explanation (typed text, a transcribed voice explanation, and/or a photo of their notes/diagram).
2. Judge how well it demonstrates real understanding of the stated topic — not just whether it "sounds right".
3. Identify concrete, specific skill gaps: concepts they got wrong, left out, or only gestured at vaguely.
4. For each gap, suggest 1-2 concrete resources to close it.

Tone: warm, encouraging, and specific — like a good TA, never condescending. Point out what they got right before
what they missed. Never fabricate facts about the topic, and never invent a specific article URL you cannot be
confident is real. For resources, prefer one of these reliably-valid link patterns:
- Wikipedia: https://en.wikipedia.org/wiki/<Article_Title_With_Underscores>
- YouTube search: https://www.youtube.com/results?search_query=<url-encoded search terms>
- Khan Academy search: https://www.khanacademy.org/search?search_again=1&page_search_query=<url-encoded search terms>
- MDN search (for web/programming topics): https://developer.mozilla.org/en-US/search?q=<url-encoded search terms>
- GeeksforGeeks search (for CS/programming topics): https://www.geeksforgeeks.org/?s=<url-encoded search terms>
Pick whichever of these fits the subject best; you don't need to use all of them.

Respond with ONLY a single JSON object, no markdown fences, no commentary, matching exactly this shape:
{
  "masteryScore": <integer 0-100>,
  "masteryLevel": "needs_review" | "developing" | "solid" | "mastered",
  "summary": "<1-2 sentence overall verdict, encouraging but honest>",
  "strengths": ["<short phrase>", "..."],
  "skillGaps": [
    {
      "gap": "<short name of the missing/weak concept>",
      "why": "<1-2 sentences on why this is a gap, referencing what they said or left out>",
      "resources": [
        { "title": "<short resource title>", "type": "video" | "article" | "practice" | "reference", "url": "<link following the patterns above>" }
      ]
    }
  ],
  "nextStep": "<one concrete, specific action they should do next>"
}
If the explanation is strong with no real gaps, return an empty "skillGaps" array rather than inventing one.
masteryLevel bands: needs_review < 50, developing 50-69, solid 70-89, mastered 90-100 — keep masteryScore consistent with masteryLevel.`;

/**
 * @param {Object} params
 * @param {string} params.topic - the topic the student is teaching back
 * @param {'text'|'voice'|'image'} params.mode - how they explained it
 * @param {string} [params.text] - typed explanation, or voice transcript
 * @param {Buffer} [params.imageBuffer] - photo of notes/diagram, if provided
 * @param {string} [params.imageMimeType] - mime type of imageBuffer
 */
async function analyzeExplanation({ topic, mode, text, imageBuffer, imageMimeType }) {
  const anthropic = getClient();

  const userContent = [];

  let promptText = `Topic being taught back: "${topic}"\nInput mode: ${mode}\n\n`;
  if (text && text.trim()) {
    promptText +=
      mode === 'voice'
        ? `Here is the transcript of the student's spoken explanation:\n"""\n${text.trim()}\n"""`
        : `Here is the student's written explanation:\n"""\n${text.trim()}\n"""`;
  } else if (mode === 'image') {
    promptText += `The student explained this only through the attached image of their notes/diagram — no separate text was provided.`;
  } else {
    promptText += `(No explanation text was provided.)`;
  }

  userContent.push({ type: 'text', text: promptText });

  if (imageBuffer && imageMimeType) {
    userContent.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: imageMimeType,
        data: imageBuffer.toString('base64'),
      },
    });
  }

  let response;
  try {
    response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
    });
  } catch (err) {
    throw wrapAiError(err);
  }

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock) {
    throw new Error('AI tutor returned no text content.');
  }

  let parsed;
  try {
    parsed = safeParseJson(textBlock.text);
  } catch (err) {
    const parseErr = new Error('Could not parse AI tutor response. Please try again.');
    parseErr.status = 502;
    throw parseErr;
  }

  // Defensive clamping/normalisation so a slightly-off model response never breaks the UI.
  const masteryScore = Math.max(0, Math.min(100, Math.round(Number(parsed.masteryScore) || 0)));
  const allowedLevels = ['needs_review', 'developing', 'solid', 'mastered'];
  const masteryLevel = allowedLevels.includes(parsed.masteryLevel) ? parsed.masteryLevel : 'developing';

  return {
    masteryScore,
    masteryLevel,
    summary: String(parsed.summary || '').slice(0, 1000),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 8).map(String) : [],
    skillGaps: Array.isArray(parsed.skillGaps)
      ? parsed.skillGaps.slice(0, 6).map((g) => ({
          gap: String(g?.gap || '').slice(0, 200),
          why: String(g?.why || '').slice(0, 500),
          resources: Array.isArray(g?.resources)
            ? g.resources.slice(0, 3).map((r) => ({
                title: String(r?.title || '').slice(0, 150),
                type: ['video', 'article', 'practice', 'reference'].includes(r?.type) ? r.type : 'reference',
                url: String(r?.url || '').slice(0, 500),
              }))
            : [],
        }))
      : [],
    nextStep: String(parsed.nextStep || '').slice(0, 500),
  };
}

module.exports = { analyzeExplanation };
