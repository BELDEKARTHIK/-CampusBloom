const express = require('express');
const router = express.Router();
const wellness = require('../controllers/wellnessChallengeController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/challenges', wellness.listChallenges);
router.get('/challenges/:slug', wellness.getChallenge);
router.post('/challenges/:slug/start', wellness.startChallenge);
router.post('/challenges/:slug/days/:dayNumber/activities/:activityKey/complete', wellness.completeActivity);
router.get('/my-progress', wellness.myProgress);

module.exports = router;
