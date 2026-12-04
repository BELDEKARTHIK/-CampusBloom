# 🌸 CampusBloom — Student Wellness & Growth Platform

**Grow. Learn. Smile. Thrive.**

A production-structured student wellness platform: mood tracking, habit building,
encrypted journaling, focus/breathing timers, gamification (XP/coins/streaks/badges/
spin wheel), a supportive community feed with anonymous compliments, counselor
appointment booking, and role-based dashboards for students, counselors, and admins.

**Almost no AI/ML.** Every reward, badge, and recommendation is rule-based
(see `backend/utils/xp.js` for the entire gamification engine). The one
exception is **Teach Me Back** (`backend/utils/aiTutor.js`): a Feynman-technique
self-assessment tool where a student explains a topic — by text, voice, or a
photo of their notes — and Claude reads the explanation, scores mastery,
and returns specific skill gaps with recommended resources for each gap.

---

## 🏗️ Stack

- **Frontend:** React 18 + Vite, Tailwind CSS, Framer Motion, React Router, Axios, Chart.js, React Hook Form
- **Backend:** Node.js + Express, MySQL (mysql2), JWT auth, bcrypt, Helmet, rate limiting
- **Database:** MySQL 8+

---

## 📁 Structure

```
campusbloom/
├── backend/
│   ├── config/db.js            # MySQL connection pool
│   ├── middleware/              # auth (JWT + roles), error handling
│   ├── utils/xp.js              # Gamification engine (XP/levels/streaks/badges)
│   ├── utils/crypto.js          # AES-256 journal encryption
│   ├── controllers/             # Business logic per module
│   ├── routes/                  # REST endpoints
│   ├── sql/schema.sql           # Full MySQL schema + seed badges
│   ├── sql/study_hub_migration.sql   # Adds Study Hub tables (additive)
│   ├── sql/teach_back_migration.sql  # Adds Teach Me Back tables (additive)
│   ├── utils/aiTutor.js         # Claude-powered "Teach Me Back" analysis
│   └── server.js                # App entry point
└── frontend/
    └── src/
        ├── context/              # Auth + Theme (dark/light) global state
        ├── components/           # Sidebar, Navbar, XPBar, StreakBadge
        ├── pages/                 # One page per module
        └── api/axios.js           # JWT-attached HTTP client
```

---

## 🚀 Getting Started

### 1. Database

```bash
mysql -u root -p < backend/sql/schema.sql
```

This creates the `campusbloom` database, all tables, and seeds the starter badges.

Then apply every additive migration and seed the Resource Library with ONE command
(safe to re-run, uses the DB settings in your `.env`):

```bash
cd backend
npm install
npm run db:setup
```

This creates the Study Hub, Teach Me Back and Mental Health tables
(`mental_health_assessments`, `assessment_responses`, `wellness_challenges`, …) and fills the
Resource Library with ~55 categorized mental-health, academic-wellness and CS resources.
If you ever see *"Table … doesn't exist"*, run `npm run db:setup` again and restart the server.

### 2. Backend

```bash
cd backend
cp .env.example .env
# edit .env with your MySQL credentials, a long random JWT_SECRET,
# and ONE AI key for Teach Me Back: ANTHROPIC_API_KEY (console.anthropic.com),
# or a free one for testing: GROQ_API_KEY (console.groq.com/keys) or
# GEMINI_API_KEY (aistudio.google.com/apikey). Auto-detected; force with AI_PROVIDER=groq|gemini|anthropic.
npm install
npm run dev        # starts on http://localhost:5000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev         # starts on http://localhost:5173
```

Vite is pre-configured to proxy `/api` requests to `http://localhost:5000`, so the
two servers talk to each other with zero extra config.

### 4. Create your first users

Register through the UI at `http://localhost:5173/register` — new signups are
always students. To create a **counselor** or **admin** account, register normally
then update the role directly in MySQL:

```sql
UPDATE users SET role = 'counselor' WHERE email = 'counselor@example.com';
UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
```

---

## 🎮 How the gamification engine works (rule-based, no AI)

Every rewarding action (`mood_checkin`, `habit_complete`, `journal_entry`,
`focus_session`, `community_compliment`, `challenge_complete`) goes through
`awardActivity()` in `backend/utils/xp.js`, which:

1. Looks up a fixed XP/coin reward from `REWARD_TABLE`
2. Updates the daily streak (consecutive-day logic based on `last_active_date`)
3. Recomputes level from total XP using a simple `level * 150` curve
4. Checks deterministic badge thresholds (e.g. 7-day streak, 10 journal entries)
5. Returns a summary the frontend uses to fire toast celebrations and level-up
   animations (`frontend/src/utils/celebrate.js`)

The daily Spin Wheel uses a fixed weighted-probability table — no learning,
no personalization, entirely inspectable and tunable in one file.

---

## 🔒 Security notes

- Passwords hashed with **bcrypt** (12 rounds)
- **JWT** auth with role claims (`student` / `counselor` / `admin`)
- Journal entries encrypted at rest with **AES-256-CBC** before hitting MySQL
- Parameterized queries throughout (mysql2 named placeholders) — no string-built SQL
- `express-rate-limit` on auth endpoints, `helmet` security headers
- `audit_logs` table records login attempts and registrations
- Counselors only ever see **anonymized, aggregated** mood trends — never a
  single student's private journal or mood entries — to protect student privacy
- A simple keyword-based content filter runs on community posts and compliments;
  flagged posts redirect students toward the Appointments/counselor flow rather
  than silently disappearing

---

## 🧩 What's fully built vs. scaffolded

**Fully working end-to-end:** Auth (register/login/JWT), Mood Tracker + mood
history chart, Habit Tracker, Journal (journal/gratitude/reflection, encrypted),
Focus/Study/Breathing/Meditation timers, XP/Level/Coins/Streaks/Badges engine,
Daily Spin Wheel, Community Feed + Anonymous Compliments, Leaderboard, Monthly
Wrapped report, Counselor Hub (cohort trends + appointments), Admin Console
(platform analytics, user management, audit logs), Appointment booking,
Resource library, Campus events, Notifications, Study Hub (goals/tasks/progress),
**Teach Me Back** (AI self-assessment by text/voice/image → mastery score +
skill gaps + resources).

**API-complete, UI intentionally left for you to extend:** Virtual Pet/Plant
visual progression (stats already tracked in `user_stats`; wire up richer
animations/art), Avatar customization, Room decoration/unlockables shop,
Wellness Challenges UI (backend fully supports join/progress/complete).
These were left as thin UI surfaces on top of complete APIs so you can make
the visual/illustration choices yourself rather than inheriting mine.

---

## 🎨 Design system

Tailwind tokens live in `frontend/tailwind.config.js`: a bloom-green primary
palette, lavender and sunrise accents, glassmorphism (`.glass-card`), rounded
`xl2`/`xl3` radii, and `floaty`/`popIn` micro-animations — tuned to feel like
Duolingo/Headspace/Finch rather than an admin panel. Dark mode is a single
`toggleTheme()` call away via `ThemeContext`.

---

## 🔐 Sign in with Google (verified email)

Students can sign in or sign up with **Continue with Google**. Google verifies the person and their
email, and the backend re-verifies Google's signed token (signature, expiry, audience) and requires
`email_verified = true` before logging anyone in. Existing accounts with the same email are linked
automatically; new Google users become students. Counselor/admin roles are never granted by Google.

One-time setup:

1. Open https://console.cloud.google.com/ → *APIs & Services* → *Credentials* → *Create credentials* → *OAuth client ID* → **Web application**
   (if asked, first configure the *OAuth consent screen*, user type **External**, and add your Gmail as a test user).
2. Under **Authorized JavaScript origins** add `http://localhost:5173` (and your real domain when you deploy).
3. Copy the **Client ID** into `backend/.env` as `GOOGLE_CLIENT_ID=...` and restart the backend.
   The frontend needs no extra config — the button appears automatically.

Optional settings in `backend/.env`:

- `GOOGLE_ALLOWED_DOMAINS=gmail.com` — only accept these email domains (comma separated)
- `REQUIRE_GOOGLE_SIGNUP=true` — stop password signups so every NEW account has a Google-verified email

The needed `users` columns (`google_id`, `email_verified`, `auth_provider`) are added automatically on server start.

## 🔥 Streaks

Streak days are now calculated by MySQL itself (one clock, one timezone) and count once per day.
The dashboard shows 0 once a full day has been missed. If you have data from an older version with
inflated streaks, run once (from `backend/`): `npm run fix:streaks` — it rebuilds every streak from the
real activity history and never touches XP, coins, badges or levels.
