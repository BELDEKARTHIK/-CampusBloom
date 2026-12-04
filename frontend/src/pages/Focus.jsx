import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';

const PRESETS = [
  { type: 'study', label: 'Study Timer', minutes: 25, icon: '📚' },
  { type: 'breathing', label: 'Breathing Exercise', minutes: 3, icon: '🌬️' },
  { type: 'meditation', label: 'Meditation Timer', minutes: 10, icon: '🧘' },
];

const STUDY_DURATIONS = [15, 25, 45, 60];

export default function Focus() {
  const [active, setActive] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [studySetup, setStudySetup] = useState(null); // preset the user is configuring before starting
  const [subject, setSubject] = useState('');
  const [studyMinutes, setStudyMinutes] = useState(25);
  const intervalRef = useRef(null);

  const start = (preset) => {
    if (preset.type === 'study') {
      // Study sessions get an optional subject + duration picker first (Study Hub ties into these).
      setStudySetup(preset);
      return;
    }
    setActive(preset);
    setSecondsLeft(preset.minutes * 60);
  };

  const startStudySession = () => {
    const preset = { ...studySetup, minutes: studyMinutes, subject: subject.trim() || null };
    setActive(preset);
    setSecondsLeft(preset.minutes * 60);
    setStudySetup(null);
  };

  useEffect(() => {
    if (!active) return;
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(intervalRef.current);
          finish(active);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [active]);

  const finish = async (preset) => {
    try {
      const { data } = await api.post('/gamification/focus-session', {
        sessionType: preset.type,
        durationMinutes: preset.minutes,
        subject: preset.subject || undefined,
      });
      toast.success(`${preset.label} complete! 🎉`);
      celebrateReward(data.reward);
    } catch (err) {
      toast.error('Could not log session.');
    } finally {
      setActive(null);
      setSubject('');
    }
  };

  const cancel = () => {
    clearInterval(intervalRef.current);
    setActive(null);
  };

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Focus & Breathe" subtitle="Give your mind a moment to reset and recharge." />

        <div className="px-6 md:px-8 pb-10">
          {studySetup ? (
            <div className="glass-card p-8 flex flex-col items-center text-center gap-5 max-w-md mx-auto">
              <div className="text-5xl animate-floaty">📚</div>
              <h3 className="font-semibold text-xl">Set up your study session</h3>

              <div className="w-full text-left">
                <label className="text-xs font-medium text-slate-500 mb-1 block">Subject (optional)</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Organic Chemistry"
                  className="input-field"
                />
              </div>

              <div className="w-full text-left">
                <label className="text-xs font-medium text-slate-500 mb-2 block">Duration</label>
                <div className="flex gap-2 flex-wrap">
                  {STUDY_DURATIONS.map((m) => (
                    <button
                      key={m}
                      onClick={() => setStudyMinutes(m)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                        studyMinutes === m
                          ? 'bg-bloom-gradient text-white border-transparent shadow-md'
                          : 'bg-white/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 w-full mt-2">
                <button onClick={() => setStudySetup(null)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button onClick={startStudySession} className="btn-primary flex-1">
                  Start
                </button>
              </div>
            </div>
          ) : active ? (
            <div className="glass-card p-10 flex flex-col items-center text-center">
              <div className="text-6xl mb-4 animate-floaty">{active.icon}</div>
              <h3 className={`font-semibold text-xl ${active.subject ? 'mb-1' : 'mb-6'}`}>{active.label}</h3>
              {active.subject && <p className="text-sm text-slate-400 mb-5">{active.subject}</p>}
              <motion.div
                key={secondsLeft}
                initial={{ scale: 0.95 }}
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="text-6xl font-bold font-display text-bloom-600 mb-8"
              >
                {minutes}:{seconds}
              </motion.div>
              <button onClick={cancel} className="btn-secondary">
                Stop Session
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {PRESETS.map((p) => (
                <motion.button
                  key={p.type}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => start(p)}
                  className="glass-card p-8 flex flex-col items-center gap-3"
                >
                  <span className="text-5xl">{p.icon}</span>
                  <span className="font-semibold">{p.label}</span>
                  <span className="text-xs text-slate-400">{p.minutes} minutes</span>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
