const express = require('express');
const router = express.Router();
const mentalHealth = require('../controllers/mentalHealthController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/questionnaires', mentalHealth.listQuestionnaires);
router.post('/assessments', mentalHealth.submitAssessment);
router.get('/assessments', mentalHealth.history);
router.get('/assessments/:id', mentalHealth.getAssessment);

module.exports = router;
