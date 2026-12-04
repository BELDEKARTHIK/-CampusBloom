import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [badges, setBadges] = useState([]);
  const [wrapped, setWrapped] = useState(null);

  useEffect(() => {
    api.get('/gamification/stats').then(({ data }) => {
      setStats(data.stats);
      setBadges(data.badges);
    });
    api.get('/gamification/wrapped').then(({ data }) => setWrapped(data.wrapped));
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="My Room" subtitle="Your personal growth space." />

        <div className="px-6 md:px-8 pb-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-8 flex flex-col items-center text-center lg:col-span-1">
            <div className="w-24 h-24 rounded-full bg-bloom-gradient flex items-center justify-center text-white text-4xl font-bold mb-4">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <h3 className="font-semibold text-lg">{user?.name}</h3>
            <p className="text-sm text-slate-400">{user?.university || 'CampusBloom Student'}</p>
            {stats && <p className="text-sm mt-2 text-bloom-600 font-medium">Level {stats.level} · {stats.coins} 🪙</p>}

            <div className="mt-6 flex gap-4 text-4xl">
              <span className="animate-floaty">{stats?.plant_growth_stage >= 3 ? '🌳' : stats?.plant_growth_stage === 2 ? '🌿' : '🌱'}</span>
              <span className="animate-floaty" style={{ animationDelay: '0.5s' }}>
                {stats?.pet_growth_stage >= 2 ? '🐢' : '🐣'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-2">Your plant & companion grow with your streak</p>
          </motion.div>

          <div className="glass-card p-6 lg:col-span-2">
            <h3 className="font-semibold text-lg mb-4">Badges Earned</h3>
            {badges.length === 0 ? (
              <p className="text-sm text-slate-400">No badges yet — keep showing up daily!</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
                {badges.map((b) => (
                  <div key={b.code} className="flex flex-col items-center text-center p-3 rounded-xl bg-white/50 dark:bg-slate-800/50">
                    <span className="text-3xl mb-1">{b.icon}</span>
                    <p className="text-xs font-medium">{b.name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {wrapped && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6 lg:col-span-3 bg-lavender-gradient text-white">
              <h3 className="font-semibold text-lg mb-4">Your Monthly Wrapped 🎉</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold">{wrapped.checkins}</p>
                  <p className="text-xs opacity-80">Check-ins</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{wrapped.avgMood || '–'}</p>
                  <p className="text-xs opacity-80">Avg. Mood</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{wrapped.habitsCompleted}</p>
                  <p className="text-xs opacity-80">Habits Done</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{wrapped.focusMinutes}</p>
                  <p className="text-xs opacity-80">Focus Minutes</p>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
