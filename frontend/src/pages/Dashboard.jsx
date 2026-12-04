import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import XPBar from '../components/XPBar';
import StreakBadge from '../components/StreakBadge';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import SpinWheel from '../components/SpinWheel';
import WellnessPlant from '../components/WellnessPlant';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [moodStatus, setMoodStatus] = useState(null);
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    try {
      const [statsRes, moodRes, habitsRes] = await Promise.all([
        api.get('/gamification/stats'),
        api.get('/mood/today'),
        api.get('/habits'),
      ]);
      setStats(statsRes.data.stats);
      setMoodStatus(moodRes.data);
      setHabits(habitsRes.data.habits);
    } catch (err) {
      toast.error('Could not load your dashboard right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title={`${greeting()}, ${user?.name?.split(' ')[0] || 'friend'} 👋`} subtitle="Here's your wellness snapshot for today." />

        <div className="px-6 md:px-8 pb-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
          {stats && (
            <>
              <XPBar level={stats.level} xpIntoLevel={stats.xpIntoLevel} xpNeededForNext={stats.xpNeededForNext} coins={stats.coins} />
              <StreakBadge currentStreak={stats.current_streak} longestStreak={stats.longest_streak} activeToday={stats.active_today} />
            </>
          )}

          {/* Virtual Plant Card — grows with the student's streak */}
          <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-6 flex items-center justify-center">
            <WellnessPlant streak={stats?.current_streak || 0} savedStage={stats?.plant_growth_stage || 0} />
          </motion.div>

          <div className="lg:col-span-2 flex flex-col gap-5">
          {/* Mood Check-in Card */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-lg">Daily Check-In</h3>
                <p className="text-sm text-slate-400">
                  {moodStatus?.hasCheckedIn ? "You've already checked in today. Nicely done! 🌤️" : 'How are you feeling today?'}
                </p>
              </div>
              {!moodStatus?.hasCheckedIn && (
                <Link to="/mood" className="btn-primary text-sm py-2 px-4">
                  Check In
                </Link>
              )}
            </div>
          </motion.div>

          {/* Study Hub Card */}
          <motion.div whileHover={{ scale: 1.02 }} className="glass-card p-6 flex items-center gap-4">
            <div className="text-4xl">📘</div>
            <div className="flex-1">
              <p className="font-semibold text-slate-700 dark:text-slate-200">Study Hub</p>
              <p className="text-xs text-slate-400">Academic goals, your study planner, and focus progress — all in one place.</p>
            </div>
            <Link to="/study-hub" className="btn-primary text-sm py-2 px-4">
              Open
            </Link>
          </motion.div>

          </div>

          {/* Daily Spin Wheel */}
          <SpinWheel onSpun={loadAll} />

          {/* Today's Habits Preview */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6 lg:col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">Today's Habits</h3>
              <Link to="/habits" className="text-sm text-bloom-600 font-medium hover:underline">
                View all →
              </Link>
            </div>
            {habits.length === 0 ? (
              <p className="text-sm text-slate-400">No habits yet — add one to start building your routine.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {habits.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className={`p-4 rounded-xl border text-center ${
                      h.completed_today ? 'bg-bloom-100/60 border-bloom-300 dark:bg-bloom-900/30' : 'bg-white/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-2xl mb-1">{h.icon}</div>
                    <p className="text-xs font-medium truncate">{h.title}</p>
                    {h.completed_today && <p className="text-[10px] text-bloom-600 mt-1">Done ✓</p>}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
