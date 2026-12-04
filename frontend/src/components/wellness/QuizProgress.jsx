import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

const TYPES = [
  { key: 'anxiety', label: 'Anxiety', icon: '🌊' },
  { key: 'depression', label: 'Depression', icon: '💭' },
  { key: 'stress', label: 'Stress', icon: '🌪️' },
];

const prettyCategory = (c) => (c || '').replace(/_/g, ' ');
const fmtDate = (d) =>
  new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtResult = (a) => `${prettyCategory(a.severity_category)} (${a.total_score}/${a.max_score})`;

// For these screenings a LOWER score means fewer symptoms, so a drop is good news.
function getTrend(latest, previous) {
  if (!previous) return { label: 'First check', tone: 'text-slate-400', arrow: '•' };
  const diff = latest.total_score - previous.total_score;
  if (diff < 0) return { label: `Improved (${diff})`, tone: 'text-emerald-600', arrow: '↓' };
  if (diff > 0) return { label: `Higher (+${diff})`, tone: 'text-amber-600', arrow: '↑' };
  return { label: 'No change', tone: 'text-slate-500', arrow: '→' };
}

export default function QuizProgress({ onStartCheck }) {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/mental-health/assessments')
      .then(({ data }) => setAssessments(data.assessments || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your progress right now.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-slate-400 text-center py-10">Loading…</p>;
  if (error) return <p className="text-sm text-rose-500 text-center py-10">{error}</p>;

  // assessments arrive newest-first
  const byType = (type) => assessments.filter((a) => a.assessment_type === type);

  return (
    <div className="flex flex-col gap-6">
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="font-semibold text-lg">Quiz progress</h3>
          {onStartCheck && (
            <button onClick={onStartCheck} className="btn-primary text-sm py-2 px-4">
              Take a check
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Your latest result for each check, compared with the one before it. Lower scores mean fewer symptoms.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-200 dark:border-slate-700">
                <th className="py-2 pr-3 font-medium">Assessment</th>
                <th className="py-2 pr-3 font-medium">Date completed</th>
                <th className="py-2 pr-3 font-medium">Result</th>
                <th className="py-2 pr-3 font-medium">Previous result</th>
                <th className="py-2 font-medium">Trend</th>
              </tr>
            </thead>
            <tbody>
              {TYPES.map((t) => {
                const [latest, previous] = byType(t.key);
                if (!latest) {
                  return (
                    <tr key={t.key} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-3 pr-3 font-medium">{t.icon} {t.label}</td>
                      <td className="py-3 pr-3 text-slate-400" colSpan={4}>Not taken yet</td>
                    </tr>
                  );
                }
                const trend = getTrend(latest, previous);
                return (
                  <tr key={t.key} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-3 pr-3 font-medium">{t.icon} {t.label}</td>
                    <td className="py-3 pr-3">{fmtDate(latest.created_at)}</td>
                    <td className="py-3 pr-3 capitalize">{fmtResult(latest)}</td>
                    <td className="py-3 pr-3 capitalize text-slate-500">
                      {previous ? `${fmtResult(previous)} · ${fmtDate(previous.created_at)}` : '—'}
                    </td>
                    <td className={`py-3 font-medium ${trend.tone}`}>{trend.arrow} {trend.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card p-6">
        <h3 className="font-semibold text-lg mb-4">History</h3>
        {assessments.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">
            No check-ins yet — take your first one from the Mental Health Check tab.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[420px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Assessment</th>
                  <th className="py-2 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {assessments.map((a) => {
                  const meta = TYPES.find((t) => t.key === a.assessment_type);
                  return (
                    <tr key={a.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2.5 pr-3">{fmtDate(a.created_at)}</td>
                      <td className="py-2.5 pr-3">{meta?.icon} {meta?.label || a.assessment_type}</td>
                      <td className="py-2.5 capitalize">
                        {fmtResult(a)}
                        {a.safety_flag ? <span className="normal-case text-xs text-slate-400"> · support resources shown</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-400 text-center">
        These are screening results, not medical diagnoses. If you're worried about how you feel, please talk to a counselor or someone you trust.
      </p>
    </div>
  );
}
