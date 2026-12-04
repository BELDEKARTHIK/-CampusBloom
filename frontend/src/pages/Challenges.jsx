import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import MentalHealthCheck from '../components/wellness/MentalHealthCheck';
import QuizProgress from '../components/wellness/QuizProgress';

const TABS = [
  { key: 'check', label: 'Mental Health Check', icon: '💚' },
  { key: 'progress', label: 'Quiz Progress', icon: '📈' },
];

export default function Challenges() {
  const [tab, setTab] = useState('check');

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Challenges" subtitle="Check in on how you're really doing and watch your progress over time." />

        <div className="px-6 md:px-8 pb-10">
          <div className="flex flex-wrap gap-2 mb-6">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 ${
                  tab === t.key
                    ? 'bg-bloom-gradient text-white shadow-md'
                    : 'glass-card text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'check' && <MentalHealthCheck />}
          {tab === 'progress' && <QuizProgress onStartCheck={() => setTab('check')} />}
        </div>
      </main>
    </div>
  );
}
