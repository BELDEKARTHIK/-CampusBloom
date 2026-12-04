import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const studentLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { to: '/mood', label: 'Mood Tracker', icon: '😊' },
  { to: '/habits', label: 'Habit Tracker', icon: '✅' },
  { to: '/journal', label: 'Journal', icon: '📓' },
  { to: '/focus', label: 'Focus & Breathe', icon: '🧘' },
  { to: '/study-hub', label: 'Study Hub', icon: '📘' },
  { to: '/teach-back', label: 'Teach Me Back', icon: '🧑‍🏫' },
  { to: '/challenges', label: 'Challenges', icon: '🎯' },
  { to: '/community', label: 'Community', icon: '💬' },
  { to: '/resources', label: 'Resource Library', icon: '📚' },
  { to: '/appointments', label: 'Appointments', icon: '🩵' },
  { to: '/profile', label: 'My Room', icon: '🌳' },
];

const counselorLinks = [
  { to: '/counselor', label: 'Counselor Hub', icon: '🩵' },
];

const adminLinks = [{ to: '/admin', label: 'Admin Console', icon: '⚙️' }];

export default function Sidebar() {
  const { user } = useAuth();
  const links =
    user?.role === 'admin' ? adminLinks : user?.role === 'counselor' ? counselorLinks : studentLinks;

  return (
    <motion.aside
      initial={{ x: -40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="hidden md:flex flex-col w-64 shrink-0 h-[100vh] h-[100dvh] max-h-screen sticky top-0 p-4 gap-2"
    >
      <div className="glass-card p-4 flex flex-col gap-1 h-full min-h-0 overflow-hidden">
        <div className="flex items-center gap-2 mb-3 px-1 shrink-0">
          <span className="text-2xl">🌸</span>
          <span className="font-display font-bold text-lg text-bloom-700 dark:text-bloom-300">CampusBloom</span>
        </div>

        <nav className="sidebar-nav flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto pr-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all font-medium text-sm shrink-0 ${
                  isActive
                    ? 'bg-bloom-gradient text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-bloom-100/70 dark:hover:bg-slate-800'
                }`
              }
            >
              <span className="text-lg">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 pt-3 px-1 text-xs text-slate-400 dark:text-slate-500">
          Grow. Learn. Smile. Thrive. 🌱
        </div>
      </div>
    </motion.aside>
  );
}
