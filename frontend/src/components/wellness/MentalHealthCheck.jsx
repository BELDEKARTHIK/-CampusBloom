import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { celebrateReward } from '../../utils/celebrate';

const TYPE_META = {
  depression: { label: 'Depression Symptom Check', icon: '💭' },
  anxiety: { label: 'Anxiety Symptom Check', icon: '🌊' },
  stress: { label: 'Stress Level Check', icon: '🌪️' },
};

const FEATURE_ROUTES = {
  'Mood Tracker': '/mood',
  Journal: '/journal',
  'Focus & Breathe': '/focus',
  'Habit Tracker': '/habits',
  'Study Planner': '/study-hub',
  'Study Hub': '/study-hub',
};

const CONCERNS = [
  { key: 'academic_stress', label: 'Academic workload' },
  { key: 'sleep', label: 'Sleep' },
  { key: 'social', label: 'Social life' },
  { key: 'financial', label: 'Financial stress' },
  { key: 'family', label: 'Family' },
  { key: 'other', label: 'Something else' },
];

// view: 'select' | 'form' | 'crisis' | 'result'
export default function MentalHealthCheck() {
  const [view, setView] = useState('select');
  const [questionnaires, setQuestionnaires] = useState([]);
  const [loadingQ, setLoadingQ] = useState(true);
  const [activeType, setActiveType] = useState(null);
  const [responses, setResponses] = useState({});
  const [concerns, setConcerns] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [crisisResources, setCrisisResources] = useState(null);
  const [resultData, setResultData] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api
      .get('/mental-health/questionnaires')
      .then(({ data }) => setQuestionnaires(data.questionnaires))
      .catch(() => toast.error('Could not load the questionnaires right now.'))
      .finally(() => setLoadingQ(false));
    loadHistory();
  }, []);

  const loadHistory = () => {
    api
      .get('/mental-health/assessments')
      .then(({ data }) => setHistory(data.assessments))
      .catch(() => {});
  };

  const startQuestionnaire = (type) => {
    setActiveType(type);
    setResponses({});
    setConcerns([]);
    setView('form');
  };

  const questionnaire = questionnaires.find((q) => q.type === activeType);
  const allAnswered = questionnaire && questionnaire.questions.every((q) => responses[q.key] !== undefined);

  const toggleConcern = (key) => {
    setConcerns((prev) => (prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]));
  };

  const submit = async () => {
    if (!allAnswered) {
      toast.error('Please answer every question before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/mental-health/assessments', {
        assessmentType: activeType,
        responses,
        concerns,
      });

      if (data.safetyFlag) {
        setCrisisResources(data.crisisResources);
        setView('crisis');
        return;
      }

      setResultData(data);
      setView('result');
      if (data.reward) celebrateReward(data.reward);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit your responses right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setView('select');
    setActiveType(null);
    setResponses({});
    setConcerns([]);
    setCrisisResources(null);
    setResultData(null);
  };

  // ---------------- CRISIS VIEW ----------------
  if (view === 'crisis' && crisisResources) {
    return (
      <div className="glass-card p-6 border-2 border-red-300 dark:border-red-700">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-3xl">💛</span>
          <h3 className="font-semibold text-lg">You're not alone in this</h3>
        </div>
        <p className="text-sm mb-4">{crisisResources.message}</p>
        <p className="text-xs text-slate-400 mb-5">{crisisResources.disclaimer}</p>

        <h4 className="font-medium text-sm mb-2">Right now, you could:</h4>
        <ul className="flex flex-col gap-1.5 mb-5">
          {crisisResources.immediateSteps.map((s, i) => (
            <li key={i} className="text-sm flex gap-2">
              <span>•</span>
              {s}
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 mb-5">
          {crisisResources.hotlines.map((h, i) => (
            <a
              key={i}
              href={h.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-bloom-400 transition-colors"
            >
              <p className="text-sm font-medium">{h.name} <span className="text-xs text-slate-400">({h.region})</span></p>
              {h.contact && <p className="text-xs text-slate-500">{h.contact}</p>}
            </a>
          ))}
        </div>

        <button onClick={reset} className="btn-secondary text-sm">Back to Mental Health Check</button>
      </div>
    );
  }

  // ---------------- RESULT VIEW ----------------
  if (view === 'result' && resultData) {
    const { result, analysis, recommendedResources, suggestedFeatures, aiAvailable } = resultData;
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">{TYPE_META[activeType]?.label} — Your Result</h3>
          <button onClick={reset} className="btn-secondary text-xs py-1.5 px-3">Take another check</button>
        </div>

        <p className="text-sm mb-1">
          Score: <span className="font-semibold">{result.totalScore} / {result.maxScore}</span> — your responses are
          consistent with <span className="font-semibold">{result.category.label}</span>.
        </p>
        <p className="text-xs text-slate-400 mb-4">{analysis.disclaimer}</p>

        {!aiAvailable && (
          <p className="text-xs px-3 py-2 rounded-lg bg-sunrise-400/10 text-sunrise-500 mb-4">
            Personalized AI analysis is temporarily unavailable right now — here's a general, pre-written guide instead.
          </p>
        )}

        <p className="text-sm mb-4">{analysis.explanation}</p>
        {analysis.whatItMayIndicate && <p className="text-sm text-slate-500 mb-4">{analysis.whatItMayIndicate}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
          {analysis.dailyActions?.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-2 text-bloom-600">🌱 Small things to try today</h4>
              <ul className="flex flex-col gap-1.5">
                {analysis.dailyActions.map((a, i) => <li key={i} className="text-sm">• {a}</li>)}
              </ul>
            </div>
          )}
          {(analysis.studySuggestions?.length > 0 || analysis.sleepSuggestions?.length > 0) && (
            <div>
              <h4 className="font-medium text-sm mb-2 text-skyglow-500">📘 Also worth trying</h4>
              <ul className="flex flex-col gap-1.5">
                {[...(analysis.studySuggestions || []), ...(analysis.sleepSuggestions || [])].map((a, i) => (
                  <li key={i} className="text-sm">• {a}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {analysis.breathingSuggestions?.length > 0 && (
          <div className="mb-5 p-3 rounded-xl bg-bloom-100/60 dark:bg-bloom-900/30">
            <p className="text-sm font-medium mb-1">🌬️ Breathing tip</p>
            {analysis.breathingSuggestions.map((b, i) => <p key={i} className="text-sm">{b}</p>)}
          </div>
        )}

        {suggestedFeatures?.length > 0 && (
          <div className="mb-5">
            <h4 className="font-medium text-sm mb-2">Try these CampusBloom features</h4>
            <div className="flex flex-wrap gap-2">
              {suggestedFeatures.filter((f) => FEATURE_ROUTES[f]).map((f) => (
                <a key={f} href={FEATURE_ROUTES[f]} className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/60 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-bloom-400">
                  {f}
                </a>
              ))}
            </div>
          </div>
        )}

        {recommendedResources?.length > 0 && (
          <div className="mb-5">
            <h4 className="font-medium text-sm mb-2">Recommended resources</h4>
            <div className="flex flex-col gap-2">
              {recommendedResources.slice(0, 4).map((r) => (
                <a
                  key={r.id}
                  href={r.resource_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-bloom-600 hover:underline"
                >
                  📄 {r.title}
                </a>
              ))}
            </div>
          </div>
        )}

        {analysis.whenToTalkToSomeone && (
          <div className="p-4 rounded-xl bg-lavender-400/10">
            <p className="text-sm"><span className="font-semibold">When to consider talking to someone: </span>{analysis.whenToTalkToSomeone}</p>
          </div>
        )}
      </motion.div>
    );
  }

  // ---------------- FORM VIEW ----------------
  if (view === 'form' && questionnaire) {
    return (
      <div className="glass-card p-6">
        <button onClick={reset} className="text-sm text-bloom-600 mb-4 hover:underline">← Back</button>
        <h3 className="font-semibold text-lg mb-1">{questionnaire.title}</h3>
        <p className="text-sm text-slate-400 mb-5">{questionnaire.intro}</p>

        <div className="flex flex-col gap-4 mb-6">
          {questionnaire.questions.map((q, qi) => (
            <div key={q.key} className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-sm font-medium mb-3">{qi + 1}. {q.text}</p>
              <div className="flex flex-wrap gap-2">
                {questionnaire.scaleLabels.map((label, value) => (
                  <button
                    key={value}
                    onClick={() => setResponses((prev) => ({ ...prev, [q.key]: value }))}
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                      responses[q.key] === value
                        ? 'bg-bloom-gradient text-white shadow-md'
                        : 'bg-white/60 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mb-6">
          <p className="text-sm font-medium mb-2">Anything currently feeling especially heavy? (optional)</p>
          <div className="flex flex-wrap gap-2">
            {CONCERNS.map((c) => (
              <button
                key={c.key}
                onClick={() => toggleConcern(c.key)}
                className={`px-3 py-2 rounded-xl text-xs font-medium ${
                  concerns.includes(c.key)
                    ? 'bg-lavender-500 text-white'
                    : 'bg-white/60 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <button onClick={submit} disabled={!allAnswered || submitting} className="btn-primary w-full disabled:opacity-50">
          {submitting ? 'Submitting…' : 'See my result'}
        </button>
      </div>
    );
  }

  // ---------------- SELECT VIEW ----------------
  return (
    <div>
      <div className="glass-card p-5 mb-5">
        <p className="text-sm text-slate-500">
          These are short, screening-style check-ins — not a diagnosis. Only a licensed professional can diagnose a
          mental health condition. Your answers are private to your account.
        </p>
      </div>

      {loadingQ ? (
        <p className="text-sm text-slate-400 text-center py-10">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          {questionnaires.map((q) => (
            <motion.button
              key={q.type}
              whileHover={{ scale: 1.02 }}
              onClick={() => startQuestionnaire(q.type)}
              className="glass-card p-6 text-left"
            >
              <div className="text-4xl mb-3">{TYPE_META[q.type]?.icon}</div>
              <h3 className="font-semibold">{TYPE_META[q.type]?.label}</h3>
              <p className="text-xs text-slate-400 mt-1">{q.questions.length} questions · ~2 minutes</p>
            </motion.button>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <div className="glass-card p-6">
          <h4 className="font-semibold mb-3">Your recent check-ins</h4>
          <div className="flex flex-col gap-2">
            {history.slice(0, 6).map((h) => (
              <div key={h.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-white/40 dark:bg-slate-800/40">
                <span className="capitalize">{TYPE_META[h.assessment_type]?.icon} {h.assessment_type}</span>
                <span className="text-slate-400">
                  {h.safety_flag ? 'Support resources shown' : `${h.total_score}/${h.max_score} · ${h.severity_category.replace('_', ' ')}`}
                </span>
                <span className="text-xs text-slate-400">{new Date(h.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
