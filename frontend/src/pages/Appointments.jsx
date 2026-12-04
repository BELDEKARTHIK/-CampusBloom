import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';

export default function Appointments() {
  const [availability, setAvailability] = useState([]);
  const [mine, setMine] = useState([]);
  const [note, setNote] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);

  const load = async () => {
    const [availRes, mineRes] = await Promise.all([
      api.get('/appointments/availability'),
      api.get('/appointments/mine'),
    ]);
    setAvailability(availRes.data.availability);
    setMine(mineRes.data.appointments);
  };

  useEffect(() => {
    load();
  }, []);

  const book = async () => {
    if (!selectedSlot) return toast.error('Pick a time slot first.');
    try {
      await api.post('/appointments/book', { availabilityId: selectedSlot, note });
      toast.success('Appointment booked! 🩵');
      setSelectedSlot(null);
      setNote('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not book appointment.');
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Counselor Appointments" subtitle="Talking to someone is a sign of strength, not weakness." />

        <div className="px-6 md:px-8 pb-10 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">Available Time Slots</h3>
            <div className="flex flex-col gap-2 max-h-80 overflow-y-auto mb-4">
              {availability.map((slot) => (
                <button
                  key={slot.id}
                  onClick={() => setSelectedSlot(slot.id)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    selectedSlot === slot.id
                      ? 'border-bloom-500 bg-bloom-100/60 dark:bg-bloom-900/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50'
                  }`}
                >
                  <p className="text-sm font-medium">{slot.counselor_name}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(slot.slot_start).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </p>
                </button>
              ))}
              {availability.length === 0 && <p className="text-sm text-slate-400">No open slots right now — check back soon.</p>}
            </div>

            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything you'd like the counselor to know beforehand? (optional)"
              className="input-field h-20 resize-none mb-3"
            />
            <button onClick={book} className="btn-primary w-full">
              Book Appointment
            </button>
          </div>

          <div className="glass-card p-6">
            <h3 className="font-semibold text-lg mb-4">Your Appointments</h3>
            <div className="flex flex-col gap-3">
              {mine.map((a) => (
                <motion.div key={a.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-sm">{a.counselor_name}</p>
                    <p className="text-xs text-slate-400">{new Date(a.slot_start).toLocaleString()}</p>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-bloom-100 text-bloom-700 dark:bg-bloom-900/40 dark:text-bloom-300 capitalize">
                    {a.status}
                  </span>
                </motion.div>
              ))}
              {mine.length === 0 && <p className="text-sm text-slate-400">You have no appointments booked yet.</p>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
