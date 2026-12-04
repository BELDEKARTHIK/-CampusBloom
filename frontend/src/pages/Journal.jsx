import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';

const TABS = [
  { key: 'journal', label: 'Journal', icon: '📓' },
  { key: 'gratitude', label: 'Gratitude', icon: '🙏' },
  { key: 'reflection', label: 'Reflection', icon: '💭' },
];

export default function Journal() {
  const [tab, setTab] = useState('journal');
  const [entries, setEntries] = useState([]);
  const [content, setContent] = useState('');
  const [title, setTitleText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async (type) => {
    const { data } = await api.get('/journal', { params: { type } });
    setEntries(data.entries);
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  const save = async () => {
    if (!content.trim()) return toast.error('Write something first.');
    setSaving(true);
    try {
      const { data } = await api.post('/journal', { title, content, entryType: tab });
      celebrateReward(data.reward);
      setContent('');
      setTitleText('');
      load(tab);
    } catch (err) {
      toast.error('Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    await api.delete(`/journal/${id}`);
    load(tab);
  };

  const prompt = {
    journal: "What's on your mind today?",
    gratitude: 'What are three things you feel grateful for today?',
    reflection: 'Looking back at this week, what stood out?',
  }[tab];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Journal" subtitle="Your private space — encrypted and yours alone." />

        <div className="px-6 md:px-8 pb-10">
          <div className="flex gap-2 mb-5">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  tab === t.key ? 'bg-bloom-gradient text-white shadow-md' : 'glass-card text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          <div className="glass-card p-6 mb-6">
            <p className="text-sm text-slate-400 mb-3 italic">{prompt}</p>
            <input
              value={title}
              onChange={(e) => setTitleText(e.target.value)}
              placeholder="Title (optional)"
              className="input-field mb-3"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Start writing..."
              className="input-field h-32 resize-none"
            />
            <button onClick={save} disabled={saving} className="btn-primary mt-3">
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((e) => (
              <motion.div key={e.id} layout className="glass-card p-5">
                <div className="flex justify-between items-start mb-2">
                  <p className="font-semibold text-sm">{e.title || 'Untitled'}</p>
                  <button onClick={() => remove(e.id)} className="text-slate-300 hover:text-red-400 text-xs">
                    ✕
                  </button>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 whitespace-pre-wrap line-clamp-5">{e.content}</p>
                <p className="text-xs text-slate-300 mt-2">{new Date(e.entryDate).toLocaleDateString()}</p>
              </motion.div>
            ))}
            {entries.length === 0 && (
              <p className="text-sm text-slate-400 col-span-full text-center py-10">No entries yet in this section.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
