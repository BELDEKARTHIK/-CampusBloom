import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';

const ICONS = ['🌱', '💧', '📚', '🏃', '🧘', '😴', '🥗', '🎯'];

export default function HabitTracker() {
  const [habits, setHabits] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('🌱');

  const load = async () => {
    const { data } = await api.get('/habits');
    setHabits(data.habits);
  };

  useEffect(() => {
    load();
  }, []);

  const addHabit = async () => {
    if (!title.trim()) return toast.error('Give your habit a name.');
    try {
      await api.post('/habits', { title, icon });
      toast.success('Habit added! 🌱');
      setTitle('');
      setShowForm(false);
      load();
    } catch (err) {
      toast.error('Could not add habit.');
    }
  };

  const complete = async (habitId) => {
    try {
      const { data } = await api.post(`/habits/${habitId}/complete`);
      celebrateReward(data.reward);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Already completed today.');
    }
  };

  const remove = async (habitId) => {
    await api.delete(`/habits/${habitId}`);
    load();
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Habit Tracker" subtitle="Small daily actions build a thriving life." />

        <div className="px-6 md:px-8 pb-10">
          <div className="flex justify-end mb-4">
            <button onClick={() => setShowForm((s) => !s)} className="btn-primary text-sm">
              + New Habit
            </button>
          </div>

          <AnimatePresence>
            {showForm && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="glass-card p-5 mb-5 overflow-hidden"
              >
                <div className="flex gap-2 mb-3 flex-wrap">
                  {ICONS.map((i) => (
                    <button
                      key={i}
                      onClick={() => setIcon(i)}
                      className={`text-2xl w-10 h-10 rounded-lg flex items-center justify-center ${icon === i ? 'bg-bloom-200 dark:bg-bloom-800' : 'bg-white/50 dark:bg-slate-800/50'}`}
                    >
                      {i}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Drink 8 glasses of water" className="input-field" />
                  <button onClick={addHabit} className="btn-primary shrink-0">
                    Add
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {habits.map((h) => (
              <motion.div key={h.id} layout className="glass-card p-5 flex items-center gap-4">
                <div className="text-3xl">{h.icon}</div>
                <div className="flex-1">
                  <p className="font-semibold text-sm">{h.title}</p>
                  <p className="text-xs text-slate-400 capitalize">{h.frequency}</p>
                </div>
                <button
                  onClick={() => complete(h.id)}
                  disabled={!!h.completed_today}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all ${
                    h.completed_today ? 'bg-bloom-500 text-white' : 'bg-white/60 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-bloom-100'
                  }`}
                >
                  {h.completed_today ? '✓' : ''}
                </button>
                <button onClick={() => remove(h.id)} className="text-slate-300 hover:text-red-400 text-sm">
                  ✕
                </button>
              </motion.div>
            ))}
            {habits.length === 0 && !showForm && (
              <p className="text-sm text-slate-400 col-span-full text-center py-10">No habits yet. Add your first one above!</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
