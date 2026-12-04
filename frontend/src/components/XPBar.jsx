import React from 'react';
import { motion } from 'framer-motion';

export default function XPBar({ level, xpIntoLevel, xpNeededForNext, coins }) {
  const percent = Math.min(100, Math.round((xpIntoLevel / xpNeededForNext) * 100));

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-full bg-lavender-gradient flex items-center justify-center text-white font-bold text-sm">
            {level}
          </span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">Level {level}</span>
        </div>
        <div className="flex items-center gap-1 text-sunrise-500 font-semibold text-sm">
          🪙 {coins}
        </div>
      </div>

      <div className="w-full h-3 bg-slate-200/70 dark:bg-slate-700 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-bloom-gradient rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <p className="text-xs text-slate-400 mt-1">
        {xpIntoLevel} / {xpNeededForNext} XP to next level
      </p>
    </div>
  );
}
