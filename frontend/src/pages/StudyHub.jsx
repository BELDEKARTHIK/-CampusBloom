import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, BarElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';

ChartJS.register(BarElement, LinearScale, CategoryScale, Tooltip);

const PRIORITIES = [
  { value: 'high', label: 'High', color: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300' },
  { value: 'medium', label: 'Medium', color: 'bg-sunrise-400/20 text-sunrise-500' },
  { value: 'low', label: 'Low', color: 'bg-slate-100 text-slate-500 dark:bg-slate-800' },
];

function priorityStyle(p) {
  return PRIORITIES.find((x) => x.value === p)?.color || PRIORITIES[1].color;
}

export default function StudyHub() {
  const [progress, setProgress] = useState(null);
  const [goals, setGoals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalSubject, setGoalSubject] = useState('');
  const [goalDate, setGoalDate] = useState('');

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDue, setTaskDue] = useState('');

  const loadAll = async () => {
    try {
      const [progressRes, goalsRes, tasksRes] = await Promise.all([
        api.get('/study/progress'),
        api.get('/study/goals'),
        api.get('/study/tasks'),
      ]);
      setProgress(progressRes.data.progress);
      setGoals(goalsRes.data.goals);
      setTasks(tasksRes.data.tasks);
    } catch (err) {
      toast.error('Could not load your Study Hub right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // ---- Goals ----
  const addGoal = async () => {
    if (!goalTitle.trim()) return toast.error('Give your goal a title.');
    try {
      await api.post('/study/goals', { title: goalTitle, subject: goalSubject, targetDate: goalDate || null });
      toast.success('Goal added! 🎯');
      setGoalTitle('');
      setGoalSubject('');
      setGoalDate('');
      setShowGoalForm(false);
      loadAll();
    } catch (err) {
      toast.error('Could not add goal.');
    }
  };

  const bumpGoalProgress = async (goal, delta) => {
    const next = Math.max(0, Math.min(100, goal.progress_percent + delta));
    try {
      const { data } = await api.patch(`/study/goals/${goal.id}/progress`, { progressPercent: next });
      if (data.reward) celebrateReward(data.reward);
      loadAll();
    } catch (err) {
      toast.error('Could not update goal.');
    }
  };

  const removeGoal = async (goalId) => {
    await api.delete(`/study/goals/${goalId}`);
    loadAll();
  };

  // ---- Tasks ----
  const addTask = async () => {
    if (!taskTitle.trim()) return toast.error('Give your task a title.');
    try {
      await api.post('/study/tasks', {
        title: taskTitle,
        subject: taskSubject,
        priority: taskPriority,
        dueDate: taskDue || null,
      });
      toast.success('Task added to your planner! 📝');
      setTaskTitle('');
      setTaskSubject('');
      setTaskPriority('medium');
      setTaskDue('');
      setShowTaskForm(false);
      loadAll();
    } catch (err) {
      toast.error('Could not add task.');
    }
  };

  const completeTask = async (taskId) => {
    try {
      const { data } = await api.post(`/study/tasks/${taskId}/complete`);
      celebrateReward(data.reward);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete task.');
    }
  };

  const removeTask = async (taskId) => {
    await api.delete(`/study/tasks/${taskId}`);
    loadAll();
  };

  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const completedTasks = tasks.filter((t) => t.status === 'completed');

  const chartData = {
    labels: (progress?.dailyMinutes || []).map((d) =>
      new Date(d.day).toLocaleDateString(undefined, { weekday: 'short' })
    ),
    datasets: [
      {
        label: 'Study minutes',
        data: (progress?.dailyMinutes || []).map((d) => d.minutes),
        backgroundColor: '#22c374',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Study Hub" subtitle="Plan your work, track your goals, and watch your progress grow." />

        <div className="px-6 md:px-8 pb-10 flex flex-col gap-5">
          {/* ---- Stat cards ---- */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-5">
              <div className="text-2xl mb-1">⏱️</div>
              <p className="text-xl font-bold font-display">{progress?.studyMinutesThisWeek ?? 0}</p>
              <p className="text-xs text-slate-400">study minutes this week</p>
            </motion.div>
            <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-5">
              <div className="text-2xl mb-1">✅</div>
              <p className="text-xl font-bold font-display">{progress?.tasksCompleted ?? 0}</p>
              <p className="text-xs text-slate-400">tasks completed</p>
            </motion.div>
            <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-5">
              <div className="text-2xl mb-1">🎯</div>
              <p className="text-xl font-bold font-display">{progress?.activeGoals ?? 0}</p>
              <p className="text-xs text-slate-400">active goals</p>
            </motion.div>
            <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-5">
              <div className="text-2xl mb-1">🎓</div>
              <p className="text-xl font-bold font-display">{progress?.completedGoals ?? 0}</p>
              <p className="text-xs text-slate-400">goals achieved</p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* ---- Weekly progress chart ---- */}
            <div className="glass-card p-6 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-lg">Study Progress</h3>
                <Link to="/focus" className="text-sm text-bloom-600 font-medium hover:underline">
                  Start a session →
                </Link>
              </div>
              {progress?.dailyMinutes?.length ? (
                <div className="h-48">
                  <Bar data={chartData} options={{ maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
                </div>
              ) : (
                <p className="text-sm text-slate-400 py-10 text-center">
                  No study sessions logged yet — head to Focus & Breathe and start a Study Timer to see your progress here.
                </p>
              )}
            </div>

            {/* ---- Subject breakdown ---- */}
            <div className="glass-card p-6">
              <h3 className="font-semibold text-lg mb-4">By Subject</h3>
              {progress?.subjectBreakdown?.length ? (
                <div className="flex flex-col gap-3">
                  {progress.subjectBreakdown.map((s) => {
                    const max = Math.max(...progress.subjectBreakdown.map((x) => x.minutes), 1);
                    return (
                      <div key={s.subject}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium truncate">{s.subject}</span>
                          <span className="text-slate-400">{s.minutes}m</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-bloom-gradient rounded-full"
                            style={{ width: `${Math.max(6, (s.minutes / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-400 text-center py-6">
                  Tag a subject next time you start a study session to see this fill in.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* ---- Academic Goals ---- */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-lg">Academic Goals</h3>
                <button onClick={() => setShowGoalForm((s) => !s)} className="btn-primary text-sm py-2 px-4">
                  + New Goal
                </button>
              </div>

              <AnimatePresence>
                {showGoalForm && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mb-4"
                  >
                    <div className="flex flex-col gap-2 p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                      <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="e.g. Finish Calculus II with a B+" className="input-field" />
                      <div className="flex gap-2">
                        <input value={goalSubject} onChange={(e) => setGoalSubject(e.target.value)} placeholder="Subject (optional)" className="input-field" />
                        <input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} className="input-field" />
                      </div>
                      <button onClick={addGoal} className="btn-primary self-end mt-1">
                        Add Goal
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-col gap-3">
                {goals.map((g) => (
                  <motion.div key={g.id} layout className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className={`font-medium text-sm ${g.status === 'completed' ? 'line-through text-slate-400' : ''}`}>{g.title}</p>
                        <p className="text-xs text-slate-400">
                          {g.subject || 'General'}
                          {g.target_date ? ` · due ${new Date(g.target_date).toLocaleDateString()}` : ''}
                        </p>
                      </div>
                      <button onClick={() => removeGoal(g.id)} className="text-slate-300 hover:text-red-400 text-sm shrink-0">
                        ✕
                      </button>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-3">
                      <div className="h-full bg-bloom-gradient rounded-full transition-all" style={{ width: `${g.progress_percent}%` }} />
                    </div>

                    {g.status !== 'completed' && (
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-slate-400">{g.progress_percent}% complete</span>
                        <div className="flex gap-1">
                          <button onClick={() => bumpGoalProgress(g, -10)} className="w-7 h-7 rounded-lg bg-white/70 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs">
                            −
                          </button>
                          <button onClick={() => bumpGoalProgress(g, 10)} className="w-7 h-7 rounded-lg bg-white/70 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs">
                            +
                          </button>
                        </div>
                      </div>
                    )}
                    {g.status === 'completed' && <p className="text-xs text-bloom-600 mt-2">Achieved 🎓</p>}
                  </motion.div>
                ))}
                {goals.length === 0 && !showGoalForm && (
                  <p className="text-sm text-slate-400 text-center py-6">No academic goals yet — set your first one above.</p>
                )}
              </div>
            </div>

            {/* ---- Study Planner (tasks) ---- */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-lg">Study Planner</h3>
                <button onClick={() => setShowTaskForm((s) => !s)} className="btn-primary text-sm py-2 px-4">
                  + New Task
                </button>
              </div>

              <AnimatePresence>
                {showTaskForm && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mb-4"
                  >
                    <div className="flex flex-col gap-2 p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                      <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. Read chapter 4 & take notes" className="input-field" />
                      <div className="flex gap-2">
                        <input value={taskSubject} onChange={(e) => setTaskSubject(e.target.value)} placeholder="Subject (optional)" className="input-field" />
                        <input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className="input-field" />
                      </div>
                      <div className="flex gap-2">
                        {PRIORITIES.map((p) => (
                          <button
                            key={p.value}
                            onClick={() => setTaskPriority(p.value)}
                            className={`text-xs px-3 py-1.5 rounded-full font-medium border ${
                              taskPriority === p.value ? 'border-bloom-500 ring-2 ring-bloom-200' : 'border-slate-200 dark:border-slate-700'
                            } ${p.color}`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <button onClick={addTask} className="btn-primary self-end mt-1">
                        Add Task
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                {pendingTasks.map((t) => (
                  <motion.div key={t.id} layout className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50">
                    <button
                      onClick={() => completeTask(t.id)}
                      className="w-7 h-7 rounded-full border border-slate-300 dark:border-slate-600 hover:bg-bloom-100 dark:hover:bg-bloom-900/30 shrink-0"
                      aria-label="Mark complete"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{t.title}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {t.subject || 'General'}
                        {t.due_date ? ` · due ${new Date(t.due_date).toLocaleDateString()}` : ''}
                      </p>
                    </div>
                    <span className={`text-[10px] px-2 py-1 rounded-full font-semibold shrink-0 ${priorityStyle(t.priority)}`}>{t.priority}</span>
                    <button onClick={() => removeTask(t.id)} className="text-slate-300 hover:text-red-400 text-sm shrink-0">
                      ✕
                    </button>
                  </motion.div>
                ))}
                {pendingTasks.length === 0 && !showTaskForm && (
                  <p className="text-sm text-slate-400 text-center py-6">No tasks pending — add one to start planning.</p>
                )}

                {completedTasks.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-400 mb-2">Completed ({completedTasks.length})</p>
                    {completedTasks.slice(0, 5).map((t) => (
                      <div key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm text-slate-400">
                        <span className="w-5 h-5 rounded-full bg-bloom-500 text-white flex items-center justify-center text-xs shrink-0">✓</span>
                        <span className="line-through truncate">{t.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ---- Quick links ---- */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link to="/focus" className="glass-card p-5 flex items-center gap-4 hover:scale-[1.01] transition-transform">
              <div className="text-3xl">🧘</div>
              <div>
                <p className="font-semibold text-sm">Start a Focus Session</p>
                <p className="text-xs text-slate-400">Study timer, breathing, or meditation</p>
              </div>
            </Link>
            <Link to="/resources" className="glass-card p-5 flex items-center gap-4 hover:scale-[1.01] transition-transform">
              <div className="text-3xl">📚</div>
              <div>
                <p className="font-semibold text-sm">Study Techniques & Resources</p>
                <p className="text-xs text-slate-400">Time management, exam prep, and more</p>
              </div>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
