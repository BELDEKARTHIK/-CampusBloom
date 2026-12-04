import React from 'react';
import { motion } from 'framer-motion';

// Growth is driven by the student's streak, so the plant visibly changes as they keep showing up.
const STAGES = [
  { min: 0, name: 'Seed', hint: 'Check in today to plant your first sprout.' },
  { min: 1, name: 'Sprout', hint: 'A little green is showing — keep going!' },
  { min: 3, name: 'Seedling', hint: 'Strong stem and leaves are forming.' },
  { min: 7, name: 'Budding', hint: 'A bud is on its way — almost there!' },
  { min: 14, name: 'In Full Bloom', hint: 'Your flower is in full bloom. Beautiful work! 🌸' },
];

export function getPlantStage(streak = 0, savedStage = 0) {
  let idx = 0;
  STAGES.forEach((s, i) => {
    if (streak >= s.min) idx = i;
  });
  return Math.min(Math.max(idx, Number(savedStage) || 0), STAGES.length - 1);
}

const grow = (delay = 0) => ({
  initial: { scale: 0, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  transition: { type: 'spring', stiffness: 120, damping: 14, delay },
  style: { transformBox: 'fill-box', transformOrigin: 'center bottom' },
});

function Leaf({ x, y, rotate, flip = 1, delay }) {
  return (
    <motion.g {...grow(delay)}>
      <path
        d="M0 0 C 10 -12, 26 -12, 32 -2 C 22 8, 8 8, 0 0 Z"
        fill="#34d399"
        stroke="#059669"
        strokeWidth="1"
        transform={`translate(${x} ${y}) rotate(${rotate}) scale(${flip} 1)`}
      />
    </motion.g>
  );
}

function Flower({ cx, cy, scale = 1, open = true }) {
  const petals = 8;
  return (
    <motion.g {...grow(0.15)}>
      <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
        {open ? (
          <>
            {Array.from({ length: petals }).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-15"
                rx="7.5"
                ry="13"
                fill={i % 2 ? '#f9a8d4' : '#f472b6'}
                stroke="#db2777"
                strokeWidth="0.8"
                transform={`rotate(${(360 / petals) * i})`}
              />
            ))}
            <circle r="9" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
            <circle cx="-2.5" cy="-2.5" r="2" fill="#fde68a" />
            <circle cx="3" cy="2" r="1.6" fill="#f59e0b" />
          </>
        ) : (
          // closed bud
          <>
            <path d="M0 -22 C 12 -16, 12 0, 0 4 C -12 0, -12 -16, 0 -22 Z" fill="#f9a8d4" stroke="#db2777" strokeWidth="1" />
            <path d="M0 -22 C 4 -14, 4 -4, 0 4" fill="none" stroke="#db2777" strokeWidth="0.8" />
            <path d="M-8 2 C -6 -4, -2 -4, 0 4 C 2 -4, 6 -4, 8 2 C 4 8, -4 8, -8 2 Z" fill="#34d399" stroke="#059669" strokeWidth="0.8" />
          </>
        )}
      </g>
    </motion.g>
  );
}

export default function WellnessPlant({ streak = 0, savedStage = 0 }) {
  const stage = getPlantStage(streak, savedStage);
  const info = STAGES[stage];
  const next = STAGES[stage + 1];
  const daysToNext = next ? Math.max(next.min - streak, 0) : 0;

  return (
    <div className="flex flex-col items-center text-center">
      <motion.svg
        key={stage}
        viewBox="0 0 120 150"
        className="w-36 h-44"
        role="img"
        aria-label={`Wellness plant: ${info.name}`}
      >
        {/* soft glow behind a blooming plant */}
        {stage >= 4 && <circle cx="60" cy="50" r="44" fill="#fbcfe8" opacity="0.35" />}

        {/* ground */}
        <ellipse cx="60" cy="136" rx="40" ry="9" fill="#a16207" opacity="0.9" />
        <ellipse cx="60" cy="133" rx="32" ry="6" fill="#854d0e" />

        {/* the whole plant sways gently */}
        <motion.g
          animate={{ rotate: stage >= 1 ? [-1.8, 1.8, -1.8] : 0 }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: 0.5, originY: 0.9 }}
        >
          {stage === 0 && (
            <motion.g {...grow()}>
              <ellipse cx="60" cy="130" rx="7" ry="4.5" fill="#78350f" stroke="#451a03" strokeWidth="1" />
              <path d="M57 127 Q60 124 63 127" stroke="#a16207" strokeWidth="1" fill="none" />
            </motion.g>
          )}

          {stage >= 1 && (
            <motion.path
              d={stage >= 3 ? 'M60 132 C 58 104, 62 80, 60 60' : stage === 2 ? 'M60 132 C 59 112, 61 98, 60 86' : 'M60 132 C 60 124, 60 120, 60 116'}
              stroke="#16a34a"
              strokeWidth={stage >= 3 ? 4.5 : 3.5}
              strokeLinecap="round"
              fill="none"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9 }}
            />
          )}

          {stage === 1 && (
            <>
              <Leaf x={60} y={117} rotate={-35} flip={-1} delay={0.5} />
              <Leaf x={60} y={117} rotate={-35} delay={0.6} />
            </>
          )}
          {stage === 2 && (
            <>
              <Leaf x={60} y={112} rotate={-20} flip={-1} delay={0.4} />
              <Leaf x={60} y={102} rotate={-25} delay={0.55} />
              <Leaf x={60} y={90} rotate={-30} flip={-1} delay={0.7} />
            </>
          )}
          {stage >= 3 && (
            <>
              <Leaf x={60} y={120} rotate={-15} flip={-1} delay={0.3} />
              <Leaf x={60} y={110} rotate={-20} delay={0.4} />
              <Leaf x={60} y={98} rotate={-25} flip={-1} delay={0.5} />
              <Leaf x={60} y={86} rotate={-30} delay={0.6} />
              <Leaf x={60} y={74} rotate={-30} flip={-1} delay={0.7} />
            </>
          )}

          {stage === 3 && <Flower cx={60} cy={56} scale={0.8} open={false} />}
          {stage >= 4 && <Flower cx={60} cy={52} scale={1.15} open />}
        </motion.g>
      </motion.svg>

      <p className="font-semibold text-sm mt-1">Your Wellness Plant · {info.name}</p>
      <p className="text-xs text-slate-400 mt-0.5 max-w-[14rem]">{info.hint}</p>
      {next && (
        <p className="text-[11px] text-bloom-600 mt-1.5">
          {daysToNext} more streak {daysToNext === 1 ? 'day' : 'days'} until “{next.name}”
        </p>
      )}
    </div>
  );
}
