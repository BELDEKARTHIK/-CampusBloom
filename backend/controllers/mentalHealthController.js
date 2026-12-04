const { pool } = require('../config/db');
const { getInstrument, scoreAssessment } = require('../utils/screeningInstruments');
const { CRISIS_RESOURCES } = require('../utils/crisisResources');
const { isAiAvailable } = require('../utils/anthropicClient');
const { generateSupportiveAnalysis } = require('../utils/mentalHealthAI');
const {
  getRecommendedResources,
  getSuggestedFeatures,
  getFallbackAnalysis,
} = require('../utils/resourceRecommendations');

const VALID_TYPES = ['depression', 'anxiety', 'stress'];
const VALID_CONCERNS = ['academic_stress', 'sleep', 'social', 'financial', 'family', 'other'];

// GET /api/mental-health/questionnaires
// Returns the question set for all 3 types (no answers, no scoring info the
// student could reverse-engineer beyond what the item text itself implies).
exports.listQuestionnaires = (req, res) => {
  const questionnaires = VALID_TYPES.map((type) => {
    const instrument = getInstrument(type);
    return {
      type,
      title: instrument.title,
      intro: instrument.intro,
      scaleLabels: instrument.scaleLabels,
      maxPerItem: instrument.maxPerItem,
      questions: instrument.questions.map((q) => ({ key: q.key, text: q.text, isSafetyQuestion: !!q.isSafetyQuestion })),
    };
  });
  res.json({ success: true, questionnaires, disclaimer: 'These are screening tools, not diagnostic instruments. Only a licensed professional can diagnose a mental health condition.' });
};

// POST /api/mental-health/assessments
// body: { assessmentType, responses: {questionKey:number}, concerns?: string[] }
exports.submitAssessment = async (req, res, next) => {
  try {
    const userId = req.user.id; // never trust a user_id from the request body
    const { assessmentType, responses, concerns } = req.body;

    if (!VALID_TYPES.includes(assessmentType)) {
      return res.status(400).json({ success: false, message: 'assessmentType must be one of depression, anxiety, stress.' });
    }
    if (!responses || typeof responses !== 'object') {
      return res.status(400).json({ success: false, message: 'responses object is required.' });
    }

    const safeConcerns = Array.isArray(concerns) ? concerns.filter((c) => VALID_CONCERNS.includes(c)) : [];

    let scored;
    try {
      scored = scoreAssessment(assessmentType, responses);
    } catch (err) {
      return res.status(err.status || 400).json({ success: false, message: err.message });
    }

    const academicStressFlagged =
      safeConcerns.includes('academic_stress') ||
      (assessmentType === 'anxiety' && Number(responses.anx_3) >= 2);
    const sleepFlagged = scored.sleepFlagged || safeConcerns.includes('sleep');

    // ---------- SAFETY PATH ----------
    // Deterministic, backend-only decision. The AI is never consulted about
    // whether the student is safe, and is never called at all on this path —
    // normal gamification/reward behavior is also skipped for this submission.
    if (scored.safetyFlag) {
      const [result] = await pool.query(
        `INSERT INTO mental_health_assessments
          (user_id, assessment_type, total_score, max_score, severity_category, safety_flag, academic_stress_flagged, sleep_flagged, ai_available, ai_analysis, recommended_resource_ids)
         VALUES
          (:userId, :assessmentType, :totalScore, :maxScore, :severityCategory, 1, :academicStressFlagged, :sleepFlagged, 0, NULL, NULL)`,
        {
          userId,
          assessmentType,
          totalScore: scored.totalScore,
          maxScore: scored.maxScore,
          severityCategory: scored.category.code,
          academicStressFlagged: academicStressFlagged ? 1 : 0,
          sleepFlagged: sleepFlagged ? 1 : 0,
        }
      );
      await insertResponses(result.insertId, scored.normalizedResponses);

      return res.status(201).json({
        success: true,
        assessmentId: result.insertId,
        safetyFlag: true,
        crisisResources: CRISIS_RESOURCES,
        // No score/category/reward surfaced in the normal celebratory way for this path.
      });
    }

    // ---------- NORMAL PATH ----------
    const candidateResources = await getRecommendedResources({
      assessmentType,
      academicStressFlagged,
      sleepFlagged,
      limit: 6,
    });

    let analysis;
    let aiAvailableNow = isAiAvailable();
    if (aiAvailableNow) {
      try {
        analysis = await generateSupportiveAnalysis({
          assessmentType,
          totalScore: scored.totalScore,
          maxScore: scored.maxScore,
          categoryLabel: scored.category.label,
          academicStressFlagged,
          sleepFlagged,
          candidateResources,
        });
        analysis.aiGenerated = true;
      } catch (err) {
        // AI failed for any reason (rate limit, parse error, etc.) — fall back
        // gracefully rather than breaking the screening result.
        aiAvailableNow = false;
        analysis = getFallbackAnalysis({
          assessmentType,
          categoryLabel: scored.category.label,
          academicStressFlagged,
          sleepFlagged,
          candidateResources,
        });
      }
    } else {
      analysis = getFallbackAnalysis({
        assessmentType,
        categoryLabel: scored.category.label,
        academicStressFlagged,
        sleepFlagged,
        candidateResources,
      });
    }

    const recommendedResourceIds = candidateResources.map((r) => r.id);

    const [result] = await pool.query(
      `INSERT INTO mental_health_assessments
        (user_id, assessment_type, total_score, max_score, severity_category, safety_flag, academic_stress_flagged, sleep_flagged, ai_available, ai_analysis, recommended_resource_ids)
       VALUES
        (:userId, :assessmentType, :totalScore, :maxScore, :severityCategory, 0, :academicStressFlagged, :sleepFlagged, :aiAvailable, :aiAnalysis, :recommendedResourceIds)`,
      {
        userId,
        assessmentType,
        totalScore: scored.totalScore,
        maxScore: scored.maxScore,
        severityCategory: scored.category.code,
        academicStressFlagged: academicStressFlagged ? 1 : 0,
        sleepFlagged: sleepFlagged ? 1 : 0,
        aiAvailable: aiAvailableNow ? 1 : 0,
        aiAnalysis: JSON.stringify(analysis),
        recommendedResourceIds: JSON.stringify(recommendedResourceIds),
      }
    );
    await insertResponses(result.insertId, scored.normalizedResponses);

    // Gamification for completing a check-in — a supportive habit, not tied to score.
    const { awardActivity } = require('../utils/xp');
    let reward = null;
    try {
      reward = await awardActivity(userId, 'mental_health_checkin');
    } catch {
      // Reward table missing this source would be a bug, not a reason to fail the request.
    }

    // First-check-in badge (count-based, checked here like teach_back_master).
    const [[{ count: checkinCount }]] = await pool.query(
      `SELECT COUNT(*) as count FROM mental_health_assessments WHERE user_id = :userId AND safety_flag = 0`,
      { userId }
    );
    if (checkinCount === 1 && reward) {
      const [[badge]] = await pool.query(`SELECT * FROM badges WHERE code = 'first_check_in'`);
      if (badge) {
        const [badgeResult] = await pool.query(
          `INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (:userId, :badgeId)`,
          { userId, badgeId: badge.id }
        );
        if (badgeResult.affectedRows > 0) reward.newlyEarnedBadges = [...(reward.newlyEarnedBadges || []), badge];
      }
    }

    res.status(201).json({
      success: true,
      assessmentId: result.insertId,
      safetyFlag: false,
      result: {
        totalScore: scored.totalScore,
        maxScore: scored.maxScore,
        category: scored.category,
        academicStressFlagged,
        sleepFlagged,
      },
      analysis,
      recommendedResources: candidateResources,
      suggestedFeatures: getSuggestedFeatures({ assessmentType, academicStressFlagged, sleepFlagged }),
      aiAvailable: aiAvailableNow,
      reward,
    });
  } catch (err) {
    next(err);
  }
};

async function insertResponses(assessmentId, normalizedResponses) {
  if (!normalizedResponses.length) return;
  const values = normalizedResponses.map((r) => [assessmentId, r.key, r.value]);
  await pool.query(`INSERT INTO assessment_responses (assessment_id, question_key, response_value) VALUES ?`, [values]);
}

// GET /api/mental-health/assessments
exports.history = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT id, assessment_type, total_score, max_score, severity_category, safety_flag, created_at
       FROM mental_health_assessments
       WHERE user_id = :userId
       ORDER BY created_at DESC
       LIMIT 50`,
      { userId }
    );
    res.json({ success: true, assessments: rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/mental-health/assessments/:id
exports.getAssessment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const [[assessment]] = await pool.query(
      `SELECT * FROM mental_health_assessments WHERE id = :id AND user_id = :userId`,
      { id, userId }
    );
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });

    if (typeof assessment.ai_analysis === 'string') {
      try {
        assessment.ai_analysis = JSON.parse(assessment.ai_analysis);
      } catch {
        assessment.ai_analysis = null;
      }
    }
    if (typeof assessment.recommended_resource_ids === 'string') {
      try {
        assessment.recommended_resource_ids = JSON.parse(assessment.recommended_resource_ids);
      } catch {
        assessment.recommended_resource_ids = [];
      }
    }

    res.json({ success: true, assessment });
  } catch (err) {
    next(err);
  }
};
