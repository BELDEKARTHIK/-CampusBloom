const express = require('express');
const router = express.Router();
const study = require('../controllers/studyController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// Academic goals
router.post('/goals', study.createGoal);
router.get('/goals', study.listGoals);
router.patch('/goals/:goalId/progress', study.updateGoalProgress);
router.delete('/goals/:goalId', study.deleteGoal);

// Study planner (tasks)
router.post('/tasks', study.createTask);
router.get('/tasks', study.listTasks);
router.post('/tasks/:taskId/complete', study.completeTask);
router.delete('/tasks/:taskId', study.deleteTask);

// Study progress
router.get('/progress', study.getProgress);

module.exports = router;
