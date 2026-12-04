require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { verifyConnection } = require('./config/db');
const { ensureAuthSchema } = require('./utils/authSchema');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const moodRoutes = require('./routes/moodRoutes');
const habitRoutes = require('./routes/habitRoutes');
const journalRoutes = require('./routes/journalRoutes');
const gamificationRoutes = require('./routes/gamificationRoutes');
const communityRoutes = require('./routes/communityRoutes');
const miscRoutes = require('./routes/miscRoutes');
const adminRoutes = require('./routes/adminRoutes');
const studyRoutes = require('./routes/studyRoutes');
const teachBackRoutes = require('./routes/teachBackRoutes');
const wellnessRoutes = require('./routes/wellnessRoutes');
const mentalHealthRoutes = require('./routes/mentalHealthRoutes');

const app = express();

// ---------- Security & core middleware ----------
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ---------- Health check ----------
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'CampusBloom API is blooming 🌱', timestamp: new Date().toISOString() });
});

// ---------- Routes ----------
app.use('/api/auth', authRoutes);
app.use('/api/mood', moodRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/community', communityRoutes);
app.use('/api', miscRoutes); // challenges, resources, appointments, notifications
app.use('/api/admin', adminRoutes);
app.use('/api/study', studyRoutes); // Study Hub: academic goals, planner tasks, progress
app.use('/api/teachback', teachBackRoutes); // Teach Me Back: AI self-assessment + skill-gap resources
app.use('/api/wellness', wellnessRoutes); // Structured, day-by-day Wellness Challenges
app.use('/api/mental-health', mentalHealthRoutes); // Mental Health Check: screening + AI-personalized analysis

// ---------- 404 + error handling ----------
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

(async () => {
  await verifyConnection();
  await ensureAuthSchema(); // adds Google sign-in columns to `users` if missing
  if (!require('./utils/anthropicClient').isAiAvailable()) {
    console.warn('⚠️  No AI key found in backend/.env — add GROQ_API_KEY (free), GEMINI_API_KEY (free) or ANTHROPIC_API_KEY and restart. Teach Me Back will not respond until then.');
  } else {
    const ai = require('./utils/anthropicClient');
    console.log(`🤖 AI provider: ${ai.PROVIDER} (${ai.MODEL})`);
  }
  app.listen(PORT, () => {
    console.log(`🚀 CampusBloom API running on http://localhost:${PORT}`);
  });
})();
