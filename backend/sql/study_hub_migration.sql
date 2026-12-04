-- CampusBloom — Study Hub migration
-- Additive only: does not touch or drop any existing table/column/data.
-- Run against your EXISTING database:
--   mysql -u root -p campusbloom < backend/sql/study_hub_migration.sql

USE campusbloom;

-- Tag existing focus sessions with an optional subject (nullable, so
-- every current row and every current insert that omits it keeps working).
ALTER TABLE focus_sessions ADD COLUMN subject VARCHAR(100) DEFAULT NULL AFTER session_type;

-- ============ STUDY HUB ============
CREATE TABLE IF NOT EXISTS study_goals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  subject VARCHAR(100) DEFAULT NULL,
  target_date DATE DEFAULT NULL,
  progress_percent TINYINT DEFAULT 0,
  status ENUM('active','completed') DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME DEFAULT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS study_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  goal_id INT DEFAULT NULL,
  title VARCHAR(160) NOT NULL,
  subject VARCHAR(100) DEFAULT NULL,
  priority ENUM('low','medium','high') DEFAULT 'medium',
  due_date DATE DEFAULT NULL,
  status ENUM('pending','completed') DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME DEFAULT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (goal_id) REFERENCES study_goals(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- New badges for study milestones (safe to re-run: INSERT IGNORE on unique `code`)
INSERT IGNORE INTO badges (code, name, description, icon) VALUES
('task_master', 'Task Master', 'Completed 20 study tasks', '📝'),
('goal_getter', 'Goal Getter', 'Completed your first academic goal', '🎓');
