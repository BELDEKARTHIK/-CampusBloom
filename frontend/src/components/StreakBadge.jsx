import React from 'react';
import { motion } from 'framer-motion';

export default function StreakBadge({ currentStreak = 0, longestStreak = 0, activeToday = false }) {
  const streak = Number(currentStreak) || 0;
  const best = Math.max(Number(longestStreak) || 0, streak);

  let hint;
  if (activeToday) hint = "Today's activity is done — streak safe ✅";
  else if (streak > 0) hint = 'Do one activity today to keep it going';
  else hint = 'Do any activity today to start a streak';

  return (
    <motion.div whileHover={{ scale: 1.03 }} className="glass-card p-5 flex items-center gap-4">
      <div className={`text-4xl ${streak > 0 ? 'animate-floaty' : 'grayscale opacity-60'}`}>🔥</div>
      <div>
        <p className="text-2xl font-bold text-slate-800 dark:text-white">
          {streak} day{streak !== 1 ? 's' : ''}
        </p>
        <p className="text-xs text-slate-400">
          Current streak · Best: {best} day{best !== 1 ? 's' : ''}
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>
      </div>
    </motion.div>
  );
}
