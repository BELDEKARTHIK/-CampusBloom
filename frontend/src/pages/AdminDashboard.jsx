import React, { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip);

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [moodTrend, setMoodTrend] = useState([]);

  useEffect(() => {
    api.get('/admin/overview').then(({ data }) => {
      setOverview(data.overview);
      setMoodTrend(data.moodTrend);
    });
  }, []);

  const chartData = {
    labels: moodTrend.map((t) => new Date(t.entry_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    datasets: [
      {
        label: 'Platform Avg Mood',
        data: moodTrend.map((t) => Number(t.avgMood)),
        borderColor: '#22c374',
        backgroundColor: 'rgba(34,195,116,0.15)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const cards = overview
    ? [
        { label: 'Total Students', value: overview.totalStudents, icon: '🎓' },
        { label: 'Active Today', value: overview.activeToday, icon: '🔥' },
        { label: 'Total Check-ins', value: overview.totalCheckins, icon: '😊' },
        { label: 'Journal Entries', value: overview.totalJournalEntries, icon: '📓' },
      ]
    : [];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Admin Console" subtitle="Platform-wide wellness engagement analytics." />

        <div className="px-6 md:px-8 pb-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {cards.map((c) => (
              <div key={c.label} className="glass-card p-5 text-center">
                <div className="text-3xl mb-1">{c.icon}</div>
                <p className="text-2xl font-bold">{c.value}</p>
                <p className="text-xs text-slate-400">{c.label}</p>
              </div>
            ))}
          </div>

          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">Platform Mood Trend (30 Days)</h3>
            {moodTrend.length > 0 ? (
              <Line data={chartData} options={{ scales: { y: { min: 1, max: 5 } }, plugins: { legend: { display: false } } }} />
            ) : (
              <p className="text-sm text-slate-400">No data yet.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
