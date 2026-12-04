import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';

const CATEGORY_ICON = {
  'stress-management': '🌪️', anxiety: '🌊', depression: '💭', 'emotional-wellbeing': '💚',
  burnout: '🔥', 'self-care': '🌸', sleep: '😴', mindfulness: '🧘', breathing: '🌬️',
  'study-techniques': '📚', pomodoro: '⏱️', 'exam-prep': '📝', 'time-management': '🗓️',
  procrastination: '⏳', concentration: '🎯', 'academic-stress': '🎓', motivation: '🚀',
  programming: '💻', 'data-structures-algorithms': '🧮', dbms: '🗄️', 'computer-networks': '🌐',
  'operating-systems': '🖥️', aws: '☁️', devops: '🔁', linux: '🐧',
};

const SECTIONS = [
  { key: 'recommended', label: 'Recommended', icon: '✨' },
  { key: 'mental', label: 'Mental Wellness', icon: '💚' },
  { key: 'academic', label: 'Academic Wellness', icon: '🎓' },
  { key: 'study', label: 'Study Resources', icon: '💻' },
];

const MENTAL_CATEGORIES = ['stress-management', 'anxiety', 'depression', 'emotional-wellbeing', 'burnout', 'self-care', 'sleep', 'mindfulness', 'breathing'];
const ACADEMIC_CATEGORIES = ['study-techniques', 'pomodoro', 'exam-prep', 'time-management', 'procrastination', 'concentration', 'academic-stress', 'motivation'];
const STUDY_CATEGORIES = ['programming', 'data-structures-algorithms', 'dbms', 'computer-networks', 'operating-systems', 'aws', 'devops', 'linux'];

const CATEGORIES_BY_SECTION = { mental: MENTAL_CATEGORIES, academic: ACADEMIC_CATEGORIES, study: STUDY_CATEGORIES };

export default function ResourceLibrary() {
  const [section, setSection] = useState('mental');
  const [category, setCategory] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [search, setSearch] = useState('');
  const [resources, setResources] = useState([]);
  const [recommendedBasedOn, setRecommendedBasedOn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setCategory('');
    setResourceType('');
  }, [section]);

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const load = async () => {
      try {
        if (section === 'recommended') {
          const { data } = await api.get('/resources/recommended');
          setResources(data.resources);
          setRecommendedBasedOn(data.basedOn);
        } else {
          const params = {};
          if (category) params.category = category;
          if (resourceType) params.resourceType = resourceType;
          if (search) params.search = search;
          params.section = section === 'study' ? 'study' : 'wellness';
          const { data } = await api.get('/resources', { params });
          setResources(data.resources);
        }
      } catch (err) {
        setResources([]);
        setLoadError(err.response?.data?.message || 'Could not load resources right now.');
      } finally {
        setLoading(false);
      }
    };
    const t = setTimeout(load, search ? 300 : 0); // light debounce for search typing
    return () => clearTimeout(t);
  }, [section, category, resourceType, search]);

  const categories = CATEGORIES_BY_SECTION[section] || [];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Resource Library" subtitle="Curated guides for mental wellness, academic wellness, and CS study." />

        <div className="px-6 md:px-8 pb-10">
          <div className="flex flex-wrap gap-2 mb-5">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSection(s.key)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 ${
                  section === s.key ? 'bg-bloom-gradient text-white shadow-md' : 'glass-card text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{s.icon}</span>
                {s.label}
              </button>
            ))}
          </div>

          {section !== 'recommended' && (
            <>
              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search resources…"
                  className="input-field sm:max-w-xs"
                />
                <select value={resourceType} onChange={(e) => setResourceType(e.target.value)} className="input-field sm:max-w-[10rem]">
                  <option value="">All types</option>
                  <option value="article">Article</option>
                  <option value="video">Video</option>
                  <option value="course">Course</option>
                  <option value="guide">Guide</option>
                  <option value="reference">Reference</option>
                  <option value="tool">Tool</option>
                  <option value="practice">Practice</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2 mb-6">
                <button
                  onClick={() => setCategory('')}
                  className={`px-4 py-2 rounded-xl text-sm font-medium ${!category ? 'bg-bloom-gradient text-white' : 'glass-card text-slate-600 dark:text-slate-300'}`}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium capitalize ${category === c ? 'bg-bloom-gradient text-white' : 'glass-card text-slate-600 dark:text-slate-300'}`}
                  >
                    {CATEGORY_ICON[c] || '📖'} {c.replace(/-/g, ' ')}
                  </button>
                ))}
              </div>
            </>
          )}

          {section === 'recommended' && (
            <p className="text-sm text-slate-400 mb-5">
              {recommendedBasedOn
                ? `Based on your most recent Mental Health Check (${recommendedBasedOn}).`
                : 'Complete a Mental Health Check to get resources picked for you.'}
            </p>
          )}

          {loading ? (
            <p className="text-sm text-slate-400 text-center py-10">Loading…</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {resources.map((r) => (
                <motion.div key={r.id} whileHover={{ scale: 1.02 }} className="glass-card p-6 flex flex-col">
                  <div className="text-3xl mb-3">{CATEGORY_ICON[r.category] || '📖'}</div>
                  <h3 className="font-semibold">{r.title}</h3>
                  <p className="text-sm text-slate-400 mt-1 flex-1">{r.description}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <span className="inline-block text-xs px-2 py-1 rounded-full bg-bloom-100 text-bloom-700 dark:bg-bloom-900/40 dark:text-bloom-300 capitalize">
                      {r.category?.replace(/-/g, ' ')}
                    </span>
                    {r.resource_type && (
                      <span className="inline-block text-xs px-2 py-1 rounded-full bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300 capitalize">
                        {r.resource_type}
                      </span>
                    )}
                  </div>
                  {r.resource_url && (
                    <a
                      href={r.resource_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary text-sm mt-4 text-center"
                    >
                      Open Resource
                    </a>
                  )}
                </motion.div>
              ))}
              {resources.length === 0 && (
                <p className="text-sm text-slate-400 col-span-full text-center py-10">
                  {loadError ||
                    (section === 'recommended' ? 'No recommendations yet.' : 'No resources match your filters yet.')}
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
