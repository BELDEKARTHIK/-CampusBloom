import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { celebrateReward } from '../utils/celebrate';
import useSpeechRecognition from '../utils/useSpeechRecognition';

const MODES = [
  { value: 'text', label: 'Type it', icon: '⌨️' },
  { value: 'voice', label: 'Say it', icon: '🎙️' },
  { value: 'image', label: 'Show my notes', icon: '📷' },
];

const RESOURCE_ICON = { video: '🎬', article: '📄', practice: '✍️', reference: '📚' };

const LEVEL_STYLE = {
  needs_review: { label: 'Needs review', color: 'text-red-500', bar: 'bg-red-400' },
  developing: { label: 'Developing', color: 'text-sunrise-500', bar: 'bg-sunrise-400' },
  solid: { label: 'Solid', color: 'text-bloom-600', bar: 'bg-bloom-500' },
  mastered: { label: 'Mastered', color: 'text-bloom-700', bar: 'bg-bloom-gradient' },
};

export default function TeachMeBack() {
  const [topic, setTopic] = useState('');
  const [mode, setMode] = useState('text');
  const [explanation, setExplanation] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const fileInputRef = useRef(null);
  const speech = useSpeechRecognition();

  useEffect(() => {
    loadHistory();
    api
      .get('/teachback/status')
      .then(({ data }) => setAiStatus(data))
      .catch(() => {});
  }, []);

  // Keep the textarea in sync with the live voice transcript (final + in-progress words).
  useEffect(() => {
    if (mode === 'voice') {
      setExplanation(speech.interim ? `${speech.transcript} ${speech.interim}`.trim() : speech.transcript);
    }
  }, [speech.transcript, speech.interim, mode]);

  const loadHistory = async () => {
    try {
      const { data } = await api.get('/teachback/history');
      setHistory(data.sessions);
    } catch {
      // history is a nice-to-have; fail silently rather than blocking the page
    } finally {
      setHistoryLoading(false);
    }
  };

  const switchMode = (next) => {
    if (speech.listening) speech.stop();
    setMode(next);
    // Carry any typed text into voice mode so it isn't wiped; new speech is appended to it.
    if (next === 'voice') speech.setTranscript(explanation);
    if (next !== 'voice') speech.reset();
    if (next !== 'image') clearImage();
  };

  const onImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const canSubmit =
    topic.trim().length > 1 && !submitting && (explanation.trim().length > 0 || (mode === 'image' && imageFile));

  const submit = async () => {
    if (!canSubmit) {
      toast.error('Add a topic and explain it by text, voice, or a photo first.');
      return;
    }
    if (speech.listening) speech.stop();

    setSubmitting(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('topic', topic.trim());
      form.append('mode', mode);
      form.append('explanationText', explanation.trim());
      if (mode === 'image' && imageFile) form.append('image', imageFile);

      // Don't set Content-Type by hand: the browser must add the multipart boundary itself.
      // (The axios instance default is application/json, so clear it for this request.)
      const { data } = await api.post('/teachback/analyze', form, {
        headers: { 'Content-Type': undefined },
        timeout: 60000,
      });

      setResult(data.analysis);
      celebrateReward(data.reward);
      loadHistory();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          (err.code === 'ECONNABORTED'
            ? 'The AI took too long to answer. Please try again.'
            : 'Could not reach the server. Is the backend running on port 5000?')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startOver = () => {
    setTopic('');
    setExplanation('');
    clearImage();
    speech.reset();
    setResult(null);
  };

  const levelStyle = result ? LEVEL_STYLE[result.masteryLevel] || LEVEL_STYLE.developing : null;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar
          title="Teach Me Back"
          subtitle="Explain what you just learned — the AI tutor finds your skill gaps and points you to what to review."
        />

        <div className="px-6 md:px-8 pb-10 flex flex-col gap-5">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            {/* ---- Explain form ---- */}
            <div className="glass-card p-6 lg:col-span-3">
              <h3 className="font-semibold text-lg mb-1">What are you teaching back?</h3>
              <p className="text-sm text-slate-400 mb-4">
                Pick a topic you just studied, then explain it like you would to a friend — the gaps in your
                explanation are usually the gaps in your understanding.
              </p>

              {aiStatus && !aiStatus.aiConfigured && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs border border-red-200">
                  The AI tutor isn't set up yet: add <code>GROQ_API_KEY</code>, <code>GEMINI_API_KEY</code> or{' '}
                  <code>ANTHROPIC_API_KEY</code> to <code>backend/.env</code> and restart the backend.
                </div>
              )}

              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Topic, e.g. 'Newton's second law' or 'SQL JOINs'"
                className="input-field mb-4"
              />

              <div className="flex gap-2 mb-4">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => switchMode(m.value)}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      mode === m.value
                        ? 'bg-bloom-gradient text-white shadow-md'
                        : 'bg-white/50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>{m.icon}</span>
                    {m.label}
                  </button>
                ))}
              </div>

              {mode !== 'image' && (
                <textarea
                  value={explanation}
                  onChange={(e) => {
                    setExplanation(e.target.value);
                    if (mode === 'voice') speech.setTranscript(e.target.value);
                  }}
                  rows={6}
                  placeholder={
                    mode === 'voice'
                      ? 'Your spoken explanation will appear here — you can edit it before submitting.'
                      : 'Explain the topic in your own words...'
                  }
                  className="input-field resize-none mb-3"
                />
              )}

              {mode === 'voice' && (
                <div className="flex items-center gap-3 mb-4">
                  {speech.isSupported ? (
                    <button
                      onClick={speech.listening ? speech.stop : speech.start}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium ${
                        speech.listening
                          ? 'bg-red-500 text-white animate-pulse'
                          : 'btn-primary'
                      }`}
                    >
                      {speech.listening ? '⏹ Stop recording' : '🎙️ Start recording'}
                    </button>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Voice input isn't supported in this browser — try Chrome, or switch to "Type it".
                    </p>
                  )}
                  {speech.listening && <span className="text-xs text-slate-400">Listening…</span>}
                </div>
              )}
              {mode === 'voice' && speech.error && (
                <p className="text-xs text-red-500 mb-4">{speech.error}</p>
              )}

              {mode === 'image' && (
                <div className="mb-4">
                  {!imagePreview ? (
                    <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl py-10 cursor-pointer hover:border-bloom-400 transition-colors">
                      <span className="text-3xl">📷</span>
                      <span className="text-sm text-slate-500">Upload a photo of your notes or diagram</span>
                      <input ref={fileInputRef} type="file" accept="image/*" onChange={onImageChange} className="hidden" />
                    </label>
                  ) : (
                    <div className="relative">
                      <img src={imagePreview} alt="Your notes" className="w-full max-h-72 object-contain rounded-xl border border-slate-200 dark:border-slate-700" />
                      <button
                        onClick={clearImage}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-slate-900/70 text-white flex items-center justify-center text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <textarea
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    rows={3}
                    placeholder="Optional: add a few words of context for the photo"
                    className="input-field resize-none mt-3"
                  />
                </div>
              )}

              <button onClick={submit} disabled={!canSubmit} className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed">
                {submitting ? 'Analysing your explanation…' : 'Get my skill-gap analysis'}
              </button>
            </div>

            {/* ---- Recent sessions ---- */}
            <div className="glass-card p-6 lg:col-span-2">
              <h3 className="font-semibold text-lg mb-4">Recent Teach-Backs</h3>
              {historyLoading ? (
                <p className="text-sm text-slate-400 text-center py-6">Loading…</p>
              ) : history.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">
                  Your past self-assessments will show up here once you try one.
                </p>
              ) : (
                <div className="flex flex-col gap-3 max-h-[28rem] overflow-y-auto pr-1">
                  {history.map((s) => {
                    const style = LEVEL_STYLE[s.mastery_level] || LEVEL_STYLE.developing;
                    return (
                      <div key={s.id} className="p-3 rounded-xl bg-white/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm truncate pr-2">{s.topic}</span>
                          <span className={`text-xs font-semibold shrink-0 ${style.color}`}>{s.mastery_score}%</span>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2">{s.summary}</p>
                        <span className="inline-block mt-2 text-[11px] px-2 py-0.5 rounded-full bg-bloom-100 text-bloom-700 dark:bg-bloom-900/40 dark:text-bloom-300">
                          {style.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ---- Results ---- */}
          <AnimatePresence>
            {result && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="glass-card p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-semibold text-lg">Your mastery: {result.masteryScore}%</h3>
                    <span className={`text-sm font-medium ${levelStyle.color}`}>{levelStyle.label}</span>
                  </div>
                  <button onClick={startOver} className="btn-secondary text-sm py-2 px-4 self-start sm:self-auto">
                    Teach back another topic
                  </button>
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${result.masteryScore}%` }}
                    transition={{ duration: 0.6 }}
                    className={`h-full rounded-full ${levelStyle.bar}`}
                  />
                </div>

                <p className="text-sm mb-5">{result.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <h4 className="font-medium text-sm mb-2 text-bloom-600">✓ What you nailed</h4>
                    {result.strengths.length ? (
                      <ul className="flex flex-col gap-1.5">
                        {result.strengths.map((s, i) => (
                          <li key={i} className="text-sm text-slate-600 dark:text-slate-300 flex gap-2">
                            <span>🌱</span>
                            {s}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-400">No strengths detected this time.</p>
                    )}
                  </div>

                  <div>
                    <h4 className="font-medium text-sm mb-2 text-sunrise-500">🎯 Skill gaps to close</h4>
                    {result.skillGaps.length === 0 ? (
                      <p className="text-sm text-slate-400">No real gaps found — nice work!</p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {result.skillGaps.map((gap, i) => (
                          <div key={i} className="p-3 rounded-xl bg-white/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                            <p className="font-medium text-sm">{gap.gap}</p>
                            <p className="text-xs text-slate-400 mt-1">{gap.why}</p>
                            {gap.resources?.length > 0 && (
                              <div className="flex flex-col gap-1 mt-2">
                                {gap.resources.map((r, ri) => (
                                  <a
                                    key={ri}
                                    href={r.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-bloom-600 hover:underline flex items-center gap-1.5"
                                  >
                                    <span>{RESOURCE_ICON[r.type] || '🔗'}</span>
                                    {r.title}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {result.nextStep && (
                  <div className="mt-5 p-4 rounded-xl bg-bloom-100/60 dark:bg-bloom-900/30">
                    <p className="text-sm">
                      <span className="font-semibold">Next step: </span>
                      {result.nextStep}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
