const express = require('express');
const router = express.Router();
const moodController = require('../controllers/moodController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.post('/checkin', moodController.checkIn);
router.get('/history', moodController.getHistory);
router.get('/today', moodController.getTodayStatus);

module.exports = router;
