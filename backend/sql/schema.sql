-- CampusBloom Database Schema
-- Run: mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS campusbloom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE campusbloom;

-- ============ USERS & AUTH ============
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','counselor','admin') NOT NULL DEFAULT 'student',
  university VARCHAR(180) DEFAULT NULL,
  avatar_url VARCHAR(255) DEFAULT NULL,
  theme_preference ENUM('light','dark') DEFAULT 'light',
  is_active TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(120) NOT NULL,
  details TEXT,
  ip_address VARCHAR(64),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============ GAMIFICATION CORE ============
CREATE TABLE user_stats (
  user_id INT PRIMARY KEY,
  xp INT DEFAULT 0,
  level INT DEFAULT 1,
  coins INT DEFAULT 0,
  current_streak INT DEFAULT 0,
  longest_streak INT DEFAULT 0,
  last_active_date DATE DEFAULT NULL,
  plant_growth_stage INT DEFAULT 0,
  pet_happiness INT DEFAULT 50,
  pet_growth_stage INT DEFAULT 0,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE xp_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  source VARCHAR(80) NOT NULL, -- e.g. 'mood_checkin','habit_complete','journal_entry'
  xp_amount INT NOT NULL,
  coin_amount INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE badges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255),
  icon VARCHAR(120)
) ENGINE=InnoDB;

CREATE TABLE user_badges (
  user_id INT NOT NULL,
  badge_id INT NOT NULL,
  earned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, badge_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE spin_wheel_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  reward_type VARCHAR(60),
  reward_value INT,
  spun_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ MOOD TRACKER / DAILY CHECK-IN ============
CREATE TABLE mood_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  mood_score TINYINT NOT NULL, -- 1 (rough) - 5 (great)
  mood_label VARCHAR(40) NOT NULL, -- e.g. 'stressed','calm','excited'
  energy_level TINYINT DEFAULT 3,
  note VARCHAR(500),
  entry_date DATE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_day (user_id, entry_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ HABIT TRACKER ============
CREATE TABLE habits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(120) NOT NULL,
  icon VARCHAR(60) DEFAULT '🌱',
  frequency ENUM('daily','weekly') DEFAULT 'daily',
  target_per_period INT DEFAULT 1,
  is_active TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE habit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  habit_id INT NOT NULL,
  user_id INT NOT NULL,
  log_date DATE NOT NULL,
  completed TINYINT(1) DEFAULT 1,
  UNIQUE KEY unique_habit_day (habit_id, log_date),
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ JOURNAL (encrypted content at rest, app-layer) ============
CREATE TABLE journal_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(160),
  content_encrypted TEXT NOT NULL,
  iv VARCHAR(64) NOT NULL,
  entry_type ENUM('journal','gratitude','reflection') DEFAULT 'journal',
  entry_date DATE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ WELLNESS TOOLS ============
CREATE TABLE focus_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  session_type ENUM('study','breathing','meditation') NOT NULL,
  subject VARCHAR(100) DEFAULT NULL, -- optional subject tag for 'study' sessions (Study Hub)
  duration_minutes INT NOT NULL,
  completed TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ STUDY HUB (academic goals + study planner) ============
CREATE TABLE study_goals (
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

CREATE TABLE study_tasks (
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

-- ============ CHALLENGES ============
CREATE TABLE challenges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(400),
  challenge_type VARCHAR(60), -- 'hydration','sleep','gratitude','steps'
  xp_reward INT DEFAULT 20,
  coin_reward INT DEFAULT 10,
  start_date DATE,
  end_date DATE,
  is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE challenge_participants (
  challenge_id INT NOT NULL,
  user_id INT NOT NULL,
  progress INT DEFAULT 0,
  completed TINYINT(1) DEFAULT 0,
  joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (challenge_id, user_id),
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ COMMUNITY ============
CREATE TABLE community_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  content VARCHAR(500) NOT NULL,
  is_anonymous TINYINT(1) DEFAULT 0,
  post_type ENUM('feed','compliment') DEFAULT 'feed',
  recipient_id INT DEFAULT NULL, -- for anonymous compliments
  reactions_count INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE post_reactions (
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  reaction_type VARCHAR(30) DEFAULT 'heart',
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ CAMPUS EVENTS ============
CREATE TABLE campus_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(500),
  location VARCHAR(160),
  event_date DATETIME NOT NULL,
  created_by INT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============ COUNSELOR / APPOINTMENTS ============
CREATE TABLE counselor_availability (
  id INT AUTO_INCREMENT PRIMARY KEY,
  counselor_id INT NOT NULL,
  slot_start DATETIME NOT NULL,
  slot_end DATETIME NOT NULL,
  is_booked TINYINT(1) DEFAULT 0,
  FOREIGN KEY (counselor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  counselor_id INT NOT NULL,
  availability_id INT NOT NULL,
  status ENUM('booked','completed','cancelled') DEFAULT 'booked',
  student_note VARCHAR(400),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (counselor_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (availability_id) REFERENCES counselor_availability(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============ RESOURCE LIBRARY ============
CREATE TABLE resources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description VARCHAR(500),
  category VARCHAR(80), -- 'anxiety','sleep','study-skills','breathing'
  resource_url VARCHAR(255),
  thumbnail_url VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============ NOTIFICATIONS ============
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  message VARCHAR(400),
  is_read TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Seed badges
INSERT INTO badges (code, name, description, icon) VALUES
('first_checkin','First Bloom','Completed your first daily check-in','🌱'),
('streak_7','Week Warrior','Maintained a 7-day streak','🔥'),
('streak_30','Consistency Champion','Maintained a 30-day streak','🏆'),
('journal_10','Reflective Mind','Wrote 10 journal entries','📓'),
('habit_master','Habit Master','Completed a habit 30 times','✅'),
('kindness','Kindness Ambassador','Sent 5 anonymous compliments','💌'),
('task_master','Task Master','Completed 20 study tasks','📝'),
('goal_getter','Goal Getter','Completed your first academic goal','🎓');
