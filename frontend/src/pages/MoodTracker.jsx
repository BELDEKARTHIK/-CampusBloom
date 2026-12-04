import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip);

const MOODS = [
  { score: 1, emoji: '😞', label: 'Rough' },
  { score: 2, emoji: '😕', label: 'Low' },
  { score: 3, emoji: '😐', label: 'Okay' },
  { score: 4, emoji: '🙂', label: 'Good' },
  { score: 5, emoji: '😄', label: 'Great' },
];

export default function MoodTracker() {
  const [todayStatus, setTodayStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const [todayRes, historyRes] = await Promise.all([api.get('/mood/today'), api.get('/mood/history')]);
    setTodayStatus(todayRes.data);
    setHistory(historyRes.data.entries.slice().reverse());
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!selected) return toast.error('Pick a mood first!');
    setSubmitting(true);
    try {
      const { data } = await api.post('/mood/checkin', { moodScore: selected, note });
      celebrateReward(data.reward);
      setNote('');
      setSelected(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Check-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = {
    labels: history.map((h) => new Date(h.entry_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    datasets: [
      {
        label: 'Mood',
        data: history.map((h) => h.mood_score),
        borderColor: '#22c374',
        backgroundColor: 'rgba(34,195,116,0.15)',
        tension: 0.4,
        fill: true,
        pointRadius: 4,
      },
    ],
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Mood Tracker" subtitle="Check in daily to understand your emotional patterns." />

        <div className="px-6 md:px-8 pb-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="glass-card p-6 lg:col-span-2">
            {todayStatus?.hasCheckedIn ? (
              <div className="text-center py-8">
                <div className="text-5xl mb-3">✅</div>
                <p className="font-semibold">You've already checked in today!</p>
                <p className="text-sm text-slate-400 mt-1">Come back tomorrow to keep your streak alive.</p>
              </div>
            ) : (
              <>
                <h3 className="font-semibold text-lg mb-4">How are you feeling right now?</h3>
                <div className="flex justify-between gap-2 mb-5">
                  {MOODS.map((m) => (
                    <motion.button
                      key={m.score}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setSelected(m.score)}
                      className={`flex-1 flex flex-col items-center gap-1 py-4 rounded-xl border-2 transition-all ${
                        selected === m.score ? 'border-bloom-500 bg-bloom-100/60 dark:bg-bloom-900/30' : 'border-transparent bg-white/50 dark:bg-slate-800/50'
                      }`}
                    >
                      <span className="text-3xl">{m.emoji}</span>
                      <span className="text-xs font-medium">{m.label}</span>
                    </motion.button>
                  ))}
                </div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Anything on your mind? (optional)"
                  className="input-field h-24 resize-none"
                  maxLength={500}
                />
                <button onClick={submit} disabled={submitting} className="btn-primary mt-4 w-full">
                  {submitting ? 'Saving...' : 'Complete Check-In'}
                </button>
              </>
            )}
          </div>

          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">Your Mood, Last 30 Entries</h3>
            {history.length > 0 ? (
              <Line data={chartData} options={{ scales: { y: { min: 1, max: 5, ticks: { stepSize: 1 } } }, plugins: { legend: { display: false } } }} />
            ) : (
              <p className="text-sm text-slate-400">Check in a few times to see your trend here.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
