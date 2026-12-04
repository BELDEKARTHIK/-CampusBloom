const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

// ============ ACADEMIC GOALS ============

exports.createGoal = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { title, subject, targetDate } = req.body;

    if (!title || title.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Goal title is required.' });
    }

    const [result] = await pool.query(
      `INSERT INTO study_goals (user_id, title, subject, target_date)
       VALUES (:userId, :title, :subject, :targetDate)`,
      {
        userId,
        title: title.trim(),
        subject: subject?.trim() || null,
        targetDate: targetDate || null,
      }
    );

    res.status(201).json({ success: true, goalId: result.insertId });
  } catch (err) {
    next(err);
  }
};

exports.listGoals = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [goals] = await pool.query(
      `SELECT * FROM study_goals WHERE user_id = :userId ORDER BY status ASC, target_date IS NULL, target_date ASC, created_at DESC`,
      { userId }
    );
    res.json({ success: true, goals });
  } catch (err) {
    next(err);
  }
};

exports.updateGoalProgress = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { goalId } = req.params;
    let { progressPercent } = req.body;

    progressPercent = Math.max(0, Math.min(100, Number(progressPercent)));
    if (Number.isNaN(progressPercent)) {
      return res.status(400).json({ success: false, message: 'progressPercent must be a number between 0 and 100.' });
    }

    const [goalRows] = await pool.query(
      `SELECT * FROM study_goals WHERE id = :goalId AND user_id = :userId`,
      { goalId, userId }
    );
    if (goalRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    const goal = goalRows[0];
    const wasCompleted = goal.status === 'completed';
    const nowCompleted = progressPercent >= 100;

    await pool.query(
      `UPDATE study_goals
       SET progress_percent = :progressPercent,
           status = :status,
           completed_at = :completedAt
       WHERE id = :goalId AND user_id = :userId`,
      {
        progressPercent,
        status: nowCompleted ? 'completed' : 'active',
        completedAt: nowCompleted ? new Date() : null,
        goalId,
        userId,
      }
    );

    let reward = null;
    if (nowCompleted && !wasCompleted) {
      reward = await awardActivity(userId, 'study_goal_complete');
    }

    res.json({ success: true, message: nowCompleted ? 'Goal completed! 🎓' : 'Progress updated.', reward });
  } catch (err) {
    next(err);
  }
};

exports.deleteGoal = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { goalId } = req.params;
    await pool.query(`DELETE FROM study_goals WHERE id = :goalId AND user_id = :userId`, { goalId, userId });
    res.json({ success: true, message: 'Goal removed.' });
  } catch (err) {
    next(err);
  }
};

// ============ STUDY PLANNER (TASKS) ============

exports.createTask = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { title, subject, priority, dueDate, goalId } = req.body;

    if (!title || title.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const [result] = await pool.query(
      `INSERT INTO study_tasks (user_id, goal_id, title, subject, priority, due_date)
       VALUES (:userId, :goalId, :title, :subject, :priority, :dueDate)`,
      {
        userId,
        goalId: goalId || null,
        title: title.trim(),
        subject: subject?.trim() || null,
        priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
        dueDate: dueDate || null,
      }
    );

    res.status(201).json({ success: true, taskId: result.insertId });
  } catch (err) {
    next(err);
  }
};

exports.listTasks = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [tasks] = await pool.query(
      `SELECT * FROM study_tasks
       WHERE user_id = :userId
       ORDER BY status ASC, due_date IS NULL, due_date ASC,
         FIELD(priority, 'high', 'medium', 'low'), created_at DESC`,
      { userId }
    );
    res.json({ success: true, tasks });
  } catch (err) {
    next(err);
  }
};

exports.completeTask = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { taskId } = req.params;

    const [taskRows] = await pool.query(
      `SELECT * FROM study_tasks WHERE id = :taskId AND user_id = :userId`,
      { taskId, userId }
    );
    if (taskRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    if (taskRows[0].status === 'completed') {
      return res.status(409).json({ success: false, message: 'Task already completed.' });
    }

    await pool.query(
      `UPDATE study_tasks SET status = 'completed', completed_at = NOW() WHERE id = :taskId AND user_id = :userId`,
      { taskId, userId }
    );

    const reward = await awardActivity(userId, 'study_task_complete');

    res.json({ success: true, message: 'Task complete! 📝', reward });
  } catch (err) {
    next(err);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { taskId } = req.params;
    await pool.query(`DELETE FROM study_tasks WHERE id = :taskId AND user_id = :userId`, { taskId, userId });
    res.json({ success: true, message: 'Task removed.' });
  } catch (err) {
    next(err);
  }
};

// ============ STUDY PROGRESS ============

exports.getProgress = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [[weekMinutes]] = await pool.query(
      `SELECT COALESCE(SUM(duration_minutes), 0) as minutes
       FROM focus_sessions
       WHERE user_id = :userId AND session_type = 'study' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)`,
      { userId }
    );

    const [[totals]] = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM study_tasks WHERE user_id = :userId AND status = 'completed') AS tasksCompleted,
         (SELECT COUNT(*) FROM study_tasks WHERE user_id = :userId AND status = 'pending') AS tasksPending,
         (SELECT COUNT(*) FROM study_goals WHERE user_id = :userId AND status = 'active') AS activeGoals,
         (SELECT COUNT(*) FROM study_goals WHERE user_id = :userId AND status = 'completed') AS completedGoals,
         (SELECT COUNT(*) FROM focus_sessions WHERE user_id = :userId AND session_type = 'study') AS totalStudySessions`,
      { userId }
    );

    const [subjectBreakdown] = await pool.query(
      `SELECT COALESCE(subject, 'General') AS subject, SUM(duration_minutes) AS minutes
       FROM focus_sessions
       WHERE user_id = :userId AND session_type = 'study'
       GROUP BY COALESCE(subject, 'General')
       ORDER BY minutes DESC
       LIMIT 6`,
      { userId }
    );

    const [dailyMinutes] = await pool.query(
      `SELECT DATE(created_at) AS day, SUM(duration_minutes) AS minutes
       FROM focus_sessions
       WHERE user_id = :userId AND session_type = 'study' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY DATE(created_at)
       ORDER BY day ASC`,
      { userId }
    );

    res.json({
      success: true,
      progress: {
        studyMinutesThisWeek: weekMinutes.minutes,
        tasksCompleted: totals.tasksCompleted,
        tasksPending: totals.tasksPending,
        activeGoals: totals.activeGoals,
        completedGoals: totals.completedGoals,
        totalStudySessions: totals.totalStudySessions,
        subjectBreakdown,
        dailyMinutes,
      },
    });
  } catch (err) {
    next(err);
  }
};
