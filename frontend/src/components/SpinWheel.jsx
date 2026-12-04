import React, { useEffect, useMemo, useState } from 'react';
import { motion, useAnimation } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';

const COLORS = ['#34d399', '#38bdf8', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c'];
const SIZE = 220;
const R = SIZE / 2;

const labelOf = (seg) => (seg.type === 'coins' ? `${seg.value} 🪙` : `${seg.value} XP`);

// Slice i covers angles [i*slice, (i+1)*slice) measured clockwise from 12 o'clock.
function slicePath(i, n) {
  const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
  const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
  const x0 = R + R * Math.cos(a0);
  const y0 = R + R * Math.sin(a0);
  const x1 = R + R * Math.cos(a1);
  const y1 = R + R * Math.sin(a1);
  return `M${R} ${R} L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} Z`;
}

export default function SpinWheel({ onSpun }) {
  const [segments, setSegments] = useState([]);
  const [spunToday, setSpunToday] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [lastReward, setLastReward] = useState(null);
  const controls = useAnimation();
  const rotationRef = React.useRef(0);

  useEffect(() => {
    api
      .get('/gamification/spin/status')
      .then(({ data }) => {
        setSegments(data.segments);
        setSpunToday(data.spunToday);
        setLastReward(data.lastReward);
      })
      .catch(() => {});
  }, []);

  const n = segments.length;
  const slice = n ? 360 / n : 60;

  const labels = useMemo(
    () =>
      segments.map((seg, i) => {
        const mid = ((i + 0.5) * slice - 90) * (Math.PI / 180);
        const rr = R * 0.66;
        return { text: labelOf(seg), x: R + rr * Math.cos(mid), y: R + rr * Math.sin(mid), angle: (i + 0.5) * slice };
      }),
    [segments, slice]
  );

  const handleSpin = async () => {
    if (spinning || spunToday || !n) return;
    setSpinning(true);
    try {
      // The server decides the prize; the wheel then lands on that slice.
      const { data } = await api.post('/gamification/spin');
      const idx = segments.findIndex((s) => s.type === data.reward.type && s.value === data.reward.value);
      const targetIdx = idx >= 0 ? idx : 0;
      // Land at a random point inside the winning slice (not always the exact middle).
      const jitter = (Math.random() - 0.5) * slice * 0.6;
      const landing = 360 - ((targetIdx + 0.5) * slice + jitter);
      const current = rotationRef.current;
      const next = current + 360 * 5 + (((landing - current) % 360) + 360) % 360;
      rotationRef.current = next;

      await controls.start({ rotate: next, transition: { duration: 4.2, ease: [0.12, 0.7, 0.1, 1] } });

      setLastReward(data.reward);
      setSpunToday(true);
      toast.success(`You won ${labelOf(data.reward)}!`);
      onSpun && onSpun();
    } catch (err) {
      if (err.response?.status === 409) setSpunToday(true);
      toast.error(err.response?.data?.message || 'Spin failed.');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="glass-card p-6 flex flex-col items-center text-center">
      <h3 className="font-semibold text-lg">Daily Spin</h3>
      <p className="text-xs text-slate-400 mb-3">One free spin every day — win coins or XP.</p>

      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        {/* pointer */}
        <div
          className="absolute left-1/2 -translate-x-1/2 -top-2 z-10"
          style={{ width: 0, height: 0, borderLeft: '9px solid transparent', borderRight: '9px solid transparent', borderTop: '18px solid #e11d48', filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.3))' }}
        />
        <motion.svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} animate={controls} initial={{ rotate: 0 }} className="rounded-full shadow-lg">
          <circle cx={R} cy={R} r={R - 1} fill="#fff" />
          {segments.map((seg, i) => (
            <path key={i} d={slicePath(i, n)} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth="2" />
          ))}
          {labels.map((l, i) => (
            <text
              key={i}
              x={l.x}
              y={l.y}
              fill="#fff"
              fontSize="13"
              fontWeight="700"
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${l.angle} ${l.x} ${l.y})`}
              style={{ textShadow: '0 1px 2px rgba(0,0,0,.35)' }}
            >
              {l.text}
            </text>
          ))}
          <circle cx={R} cy={R} r="16" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
          <text x={R} y={R} textAnchor="middle" dominantBaseline="central" fontSize="14">🌸</text>
        </motion.svg>
      </div>

      <button
        onClick={handleSpin}
        disabled={spinning || spunToday || !n}
        className="btn-primary text-sm py-2 px-6 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {spinning ? 'Spinning…' : spunToday ? 'Come back tomorrow' : 'Spin the wheel'}
      </button>
      {spunToday && lastReward && (
        <p className="text-xs text-slate-400 mt-2">Today's prize: {labelOf(lastReward)}</p>
      )}
    </div>
  );
}
