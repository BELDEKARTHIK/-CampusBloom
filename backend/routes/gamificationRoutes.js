const express = require('express');
const router = express.Router();
const gamificationController = require('../controllers/gamificationController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/stats', gamificationController.getStats);
router.get('/spin/status', gamificationController.spinStatus);
router.post('/spin', gamificationController.spinWheel);
router.get('/leaderboard', gamificationController.getLeaderboard);
router.post('/focus-session', gamificationController.logFocusSession);
router.get('/wrapped', gamificationController.getMonthlyWrapped);

module.exports = router;
