-- CampusBloom — Mental Wellness migration
-- Additive only: does not touch, rename, or drop any existing table/column/data.
-- Run against your EXISTING database:
--   mysql -u root -p campusbloom < backend/sql/mental_wellness_migration.sql

USE campusbloom;

-- ============================================================
-- PART A — STRUCTURED WELLNESS CHALLENGES
-- (separate from the pre-existing simple `challenges` /
--  `challenge_participants` tables, which stay untouched and keep working
--  exactly as they do today. These new tables support day-by-day,
--  multi-activity challenges with a checklist per day.)
-- ============================================================

CREATE TABLE IF NOT EXISTS wellness_challenges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(500) NOT NULL,
  category VARCHAR(60) NOT NULL, -- 'stress','sleep','focus','mindfulness','habits','motivation','digital-detox','self-care'
  icon VARCHAR(20) DEFAULT '🌟',
  duration_days TINYINT NOT NULL,
  xp_reward INT DEFAULT 50,
  coin_reward INT DEFAULT 25,
  is_active TINYINT(1) DEFAULT 1,
  sort_order INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- One row per day of a challenge. `activities` holds the checklist for that
-- day as JSON: [{ "key": "breathing_3min", "label": "...", "linked_feature": "focus_breathe" }]
-- linked_feature values map to existing CampusBloom features so the frontend
-- can deep-link a checklist item straight into Focus & Breathe / Study Hub /
-- Journal / Mood Tracker instead of duplicating that functionality here.
-- linked_feature is one of: focus_breathe, study_timer, journal, mood_tracker,
-- habit_tracker, null (a simple self-reported action with no existing page).
CREATE TABLE IF NOT EXISTS wellness_challenge_days (
  id INT AUTO_INCREMENT PRIMARY KEY,
  challenge_id INT NOT NULL,
  day_number TINYINT NOT NULL,
  title VARCHAR(160) DEFAULT NULL,
  activities JSON NOT NULL,
  UNIQUE KEY unique_challenge_day (challenge_id, day_number),
  FOREIGN KEY (challenge_id) REFERENCES wellness_challenges(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- A student's participation in a challenge (one row per user per challenge).
CREATE TABLE IF NOT EXISTS wellness_challenge_participants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  challenge_id INT NOT NULL,
  user_id INT NOT NULL,
  current_day TINYINT DEFAULT 1,
  progress_percent TINYINT DEFAULT 0,
  completed TINYINT(1) DEFAULT 0,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME DEFAULT NULL,
  UNIQUE KEY unique_challenge_user (challenge_id, user_id),
  FOREIGN KEY (challenge_id) REFERENCES wellness_challenges(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- One row per completed checklist item, so progress survives across
-- sessions and can't be replayed twice for the same day+activity.
CREATE TABLE IF NOT EXISTS wellness_challenge_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  participant_id INT NOT NULL,
  user_id INT NOT NULL,
  challenge_id INT NOT NULL,
  day_number TINYINT NOT NULL,
  activity_key VARCHAR(80) NOT NULL,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_activity_completion (participant_id, day_number, activity_key),
  FOREIGN KEY (participant_id) REFERENCES wellness_challenge_participants(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (challenge_id) REFERENCES wellness_challenges(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PART B — MENTAL HEALTH SCREENING
-- ============================================================

-- One row per completed questionnaire. Scoring is computed deterministically
-- in the backend (utils/screeningInstruments.js) — never by the AI.
-- ai_analysis stores the AI's supportive, personalized write-up (nullable —
-- screening still works and is stored even if AI is unavailable).
CREATE TABLE IF NOT EXISTS mental_health_assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  assessment_type ENUM('depression','anxiety','stress') NOT NULL,
  total_score SMALLINT NOT NULL,
  max_score SMALLINT NOT NULL,
  severity_category VARCHAR(60) NOT NULL, -- e.g. 'minimal','mild','moderate','moderately_severe','severe'
  safety_flag TINYINT(1) DEFAULT 0, -- true if the self-harm/safety question was answered concerningly
  academic_stress_flagged TINYINT(1) DEFAULT 0,
  sleep_flagged TINYINT(1) DEFAULT 0,
  ai_available TINYINT(1) DEFAULT 1,
  ai_analysis JSON DEFAULT NULL, -- { explanation, whatItMayIndicate, dailyActions[], studySuggestions[], sleepSuggestions[], breathingSuggestions[], whenToTalkToSomeone, disclaimer }
  recommended_resource_ids JSON DEFAULT NULL, -- [resource.id, ...] chosen by the backend, never invented by the AI
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_assessments_user (user_id, created_at)
) ENGINE=InnoDB;

-- Individual item responses — kept minimal (question key + numeric answer
-- only, no free-text) since this is sensitive data and we only need it to
-- reconstruct/audit a score, not to store extra personal detail.
CREATE TABLE IF NOT EXISTS assessment_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT NOT NULL,
  question_key VARCHAR(40) NOT NULL,
  response_value TINYINT NOT NULL,
  FOREIGN KEY (assessment_id) REFERENCES mental_health_assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PART C — RESOURCE LIBRARY ENRICHMENT (additive columns only)
-- ============================================================

-- Note: "ADD COLUMN IF NOT EXISTS" requires MySQL 8.0.29+. If your MySQL is
-- older, drop the "IF NOT EXISTS" clauses below (safe on a first run of this
-- migration either way, since these columns are new).
ALTER TABLE resources
  ADD COLUMN IF NOT EXISTS resource_type VARCHAR(40) DEFAULT 'article' AFTER category,
  ADD COLUMN IF NOT EXISTS difficulty_level VARCHAR(20) DEFAULT NULL AFTER resource_type,
  ADD COLUMN IF NOT EXISTS tags VARCHAR(255) DEFAULT NULL AFTER thumbnail_url,
  ADD COLUMN IF NOT EXISTS is_wellness TINYINT(1) DEFAULT 1 AFTER tags;

-- ============================================================
-- New badges (safe to re-run: INSERT IGNORE on unique `code`)
-- ============================================================
INSERT IGNORE INTO badges (code, name, description, icon) VALUES
('wellness_challenge_complete', 'Bloom Builder', 'Completed a full Wellness Challenge', '🌸'),
('first_check_in', 'Checking In', 'Completed your first Mental Health Check', '💚'),
('wellness_streaker', 'Wellness Streaker', 'Completed 3 Wellness Challenges', '🌼');
