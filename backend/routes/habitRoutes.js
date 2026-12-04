const express = require('express');
const router = express.Router();
const habitController = require('../controllers/habitController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.post('/', habitController.createHabit);
router.get('/', habitController.listHabits);
router.post('/:habitId/complete', habitController.completeHabit);
router.delete('/:habitId', habitController.deleteHabit);

module.exports = router;
