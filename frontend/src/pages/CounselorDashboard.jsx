import React, { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip);

export default function CounselorDashboard() {
  const [trend, setTrend] = useState([]);
  const [appointments, setAppointments] = useState([]);

  useEffect(() => {
    api.get('/admin/wellness-trend').then(({ data }) => setTrend(data.trend));
    api.get('/admin/appointments').then(({ data }) => setAppointments(data.appointments));
  }, []);

  const chartData = {
    labels: trend.map((t) => new Date(t.entry_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    datasets: [
      {
        label: 'Average Cohort Mood',
        data: trend.map((t) => Number(t.avgMood)),
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139,92,246,0.15)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Counselor Hub" subtitle="Aggregate, anonymized wellness trends across campus." />

        <div className="px-6 md:px-8 pb-10 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">14-Day Cohort Mood Trend</h3>
            <p className="text-xs text-slate-400 mb-3">Individual entries are never shown here — only anonymized averages.</p>
            {trend.length > 0 ? (
              <Line data={chartData} options={{ scales: { y: { min: 1, max: 5 } }, plugins: { legend: { display: false } } }} />
            ) : (
              <p className="text-sm text-slate-400">No data yet.</p>
            )}
          </div>

          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">Upcoming Appointments</h3>
            <div className="flex flex-col gap-3 max-h-96 overflow-y-auto">
              {appointments.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-white/50 dark:bg-slate-800/50 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-sm">{a.student_name}</p>
                    <p className="text-xs text-slate-400">{new Date(a.slot_start).toLocaleString()}</p>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-bloom-100 text-bloom-700 dark:bg-bloom-900/40 dark:text-bloom-300 capitalize">
                    {a.status}
                  </span>
                </div>
              ))}
              {appointments.length === 0 && <p className="text-sm text-slate-400">No appointments booked yet.</p>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
