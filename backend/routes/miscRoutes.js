const express = require('express');
const router = express.Router();
const misc = require('../controllers/miscController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// Challenges
router.get('/challenges', misc.listChallenges);
router.post('/challenges/:challengeId/join', misc.joinChallenge);
router.post('/challenges/:challengeId/progress', misc.updateChallengeProgress);

// Resource library
router.get('/resources', misc.listResources);
router.get('/resources/recommended', misc.recommendedResources);

// Appointments
router.get('/appointments/availability', misc.listAvailability);
router.post('/appointments/book', misc.bookAppointment);
router.get('/appointments/mine', misc.myAppointments);

// Notifications
router.get('/notifications', misc.listNotifications);
router.patch('/notifications/:notificationId/read', misc.markNotificationRead);

module.exports = router;
