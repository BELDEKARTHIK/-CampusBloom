/**
 * CampusBloom demo data seeder.
 * Run with: npm run seed  (from the backend folder)
 *
 * Creates:
 *  - 1 demo counselor account + 1 demo admin account (safe to re-run, skips if they exist)
 *  - 5 resource library items
 *  - 3 active wellness challenges
 *  - 2 upcoming campus events
 *  - a week of open counselor appointment slots
 */
require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');

const DEMO_COUNSELOR = { name: 'Dr. Maya Chen', email: 'counselor@campusbloom.test', password: 'Counselor@123' };
const DEMO_ADMIN = { name: 'Alex Rivera', email: 'admin@campusbloom.test', password: 'Admin@123' };

async function ensureUser({ name, email, password, role }) {
  const [rows] = await pool.query('SELECT id FROM users WHERE email = :email', { email });
  if (rows.length > 0) {
    console.log(`↷ ${role} account already exists: ${email}`);
    return rows[0].id;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :passwordHash, :role)`,
    { name, email, passwordHash, role }
  );
  await pool.query('INSERT INTO user_stats (user_id) VALUES (:id)', { id: result.insertId });
  console.log(`✅ Created ${role} account: ${email} / ${password}`);
  return result.insertId;
}

// Resources are seeded by `npm run db:setup` (sql/mental_wellness_seed.js) with real links.
async function seedResources() {
  console.log('↷ Resource library is populated by "npm run db:setup" — skipping placeholder resources.');
}

async function seedChallenges() {
  const [[{ count }]] = await pool.query('SELECT COUNT(*) as count FROM challenges');
  if (count > 0) return console.log('↷ Challenges already seeded.');

  const challenges = [
    ['Hydration Week', 'Log a glass of water 5 times this week.', 'hydration', 5],
    ['7-Day Gratitude Sprint', 'Write one gratitude journal entry every day for a week.', 'gratitude', 7],
    ['Sleep Reset Challenge', 'Check in your mood consistently for 10 days to build a steady routine.', 'sleep', 10],
  ];
  for (const [title, description, type, target] of challenges) {
    await pool.query(
      `INSERT INTO challenges (title, description, challenge_type, xp_reward, coin_reward, start_date, end_date, is_active)
       VALUES (:title, :description, :type, 30, 15, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 1)`,
      { title, description, type }
    );
  }
  console.log('✅ Seeded 3 wellness challenges.');
}

async function seedEvents(createdBy) {
  const [[{ count }]] = await pool.query('SELECT COUNT(*) as count FROM campus_events');
  if (count > 0) return console.log('↷ Campus events already seeded.');

  const events = [
    ['Campus Wellness Fair', 'Free workshops, therapy dogs, and healthy snacks on the main lawn.', 'Main Quad', 7],
    ['Sunset Yoga & Mindfulness', 'A relaxed evening yoga session open to all skill levels.', 'Recreation Field', 14],
  ];
  for (const [title, description, location, daysFromNow] of events) {
    await pool.query(
      `INSERT INTO campus_events (title, description, location, event_date, created_by)
       VALUES (:title, :description, :location, DATE_ADD(NOW(), INTERVAL :daysFromNow DAY), :createdBy)`,
      { title, description, location, daysFromNow, createdBy }
    );
  }
  console.log('✅ Seeded 2 campus events.');
}

async function seedAvailabilityClean(counselorId) {
  const [[{ count }]] = await pool.query(
    'SELECT COUNT(*) as count FROM counselor_availability WHERE counselor_id = :counselorId',
    { counselorId }
  );
  if (count > 0) return console.log('↷ Counselor availability already seeded.');

  for (let i = 1; i <= 5; i++) {
    await pool.query(
      `INSERT INTO counselor_availability (counselor_id, slot_start, slot_end)
       VALUES (
         :counselorId,
         DATE_ADD(CONCAT(CURDATE(), ' 14:00:00'), INTERVAL :days DAY),
         DATE_ADD(CONCAT(CURDATE(), ' 14:30:00'), INTERVAL :days DAY)
       )`,
      { counselorId, days: i }
    );
  }
  console.log('✅ Seeded 5 upcoming counselor appointment slots.');
}

(async () => {
  try {
    console.log('🌱 Seeding CampusBloom demo data...\n');
    const counselorId = await ensureUser({ ...DEMO_COUNSELOR, role: 'counselor' });
    await ensureUser({ ...DEMO_ADMIN, role: 'admin' });

    await seedResources();
    await seedChallenges();
    await seedEvents(counselorId);
    await seedAvailabilityClean(counselorId);

    console.log('\n🌸 Done! Demo logins:');
    console.log(`   Counselor -> ${DEMO_COUNSELOR.email} / ${DEMO_COUNSELOR.password}`);
    console.log(`   Admin     -> ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
    console.log('   Student   -> register your own at /register\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  }
})();
