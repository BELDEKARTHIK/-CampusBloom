-- CampusBloom — "Teach Me Back" migration
-- Additive only: does not touch or drop any existing table/column/data.
-- Run against your EXISTING database:
--   mysql -u root -p campusbloom < backend/sql/teach_back_migration.sql

USE campusbloom;

-- ============ TEACH ME BACK (AI self-assessment) ============
-- A student "teaches" a topic back (by typed text, a voice transcript, or a
-- photo of notes/diagrams). The AI tutor analyses the explanation, scores
-- mastery, and returns skill gaps + recommended resources for each gap.
CREATE TABLE IF NOT EXISTS teach_back_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  topic VARCHAR(200) NOT NULL,
  input_mode ENUM('text','voice','image') NOT NULL DEFAULT 'text',
  explanation_text MEDIUMTEXT DEFAULT NULL,       -- typed text, or voice transcript, or image caption/context
  had_image TINYINT(1) DEFAULT 0,
  mastery_score TINYINT DEFAULT NULL,             -- 0-100, from the AI tutor
  mastery_level ENUM('needs_review','developing','solid','mastered') DEFAULT NULL,
  summary TEXT DEFAULT NULL,                      -- 1-2 sentence overall AI feedback
  strengths JSON DEFAULT NULL,                    -- ["...", "..."]
  skill_gaps JSON DEFAULT NULL,                   -- [{ gap, why, resources:[{title,type,url}] }]
  next_step TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_teach_back_user (user_id, created_at)
) ENGINE=InnoDB;

-- New badges for the Teach Me Back milestone (safe to re-run: INSERT IGNORE on unique `code`)
INSERT IGNORE INTO badges (code, name, description, icon) VALUES
('teach_back_5', 'Teach-Back Pro', 'Completed 5 Teach Me Back self-assessments', '🧑‍🏫'),
('teach_back_master', 'Concept Master', 'Scored 90+ mastery explaining a topic in Teach Me Back', '🧠');
