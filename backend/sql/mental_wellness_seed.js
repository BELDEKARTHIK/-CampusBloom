/**
 * CampusBloom Mental Wellness seed data.
 * Run with: npm run seed:wellness  (from the backend folder)
 * Safe to re-run — every insert is skipped if data already exists.
 *
 * Seeds:
 *  - 8 Wellness Challenges + their day-by-day activity checklists
 *  - ~30 Resource Library items (mental wellness, academic wellness, CS/study)
 */
require('dotenv').config();
const { pool } = require('../config/db');
const CHALLENGES = require('./wellnessChallengesData');

async function seedWellnessChallenges() {
  const [[{ count }]] = await pool.query('SELECT COUNT(*) as count FROM wellness_challenges');
  if (count > 0) return console.log('↷ Wellness challenges already seeded.');

  let sortOrder = 0;
  for (const c of CHALLENGES) {
    const [result] = await pool.query(
      `INSERT INTO wellness_challenges (slug, title, description, category, icon, duration_days, xp_reward, coin_reward, sort_order)
       VALUES (:slug, :title, :description, :category, :icon, :durationDays, :xpReward, :coinReward, :sortOrder)`,
      {
        slug: c.slug,
        title: c.title,
        description: c.description,
        category: c.category,
        icon: c.icon,
        durationDays: c.duration_days,
        xpReward: c.xp_reward,
        coinReward: c.coin_reward,
        sortOrder: sortOrder++,
      }
    );
    const challengeId = result.insertId;

    for (let i = 0; i < c.days.length; i++) {
      const day = c.days[i];
      await pool.query(
        `INSERT INTO wellness_challenge_days (challenge_id, day_number, title, activities)
         VALUES (:challengeId, :dayNumber, :title, :activities)`,
        {
          challengeId,
          dayNumber: i + 1,
          title: day.title || null,
          activities: JSON.stringify(day.activities),
        }
      );
    }
  }
  console.log(`✅ Seeded ${CHALLENGES.length} wellness challenges with day-by-day checklists.`);
}

// resource_type: 'article' | 'video' | 'course' | 'tool' | 'guide' | 'reference' | 'practice'
// is_wellness: 1 = Mental/Academic Wellness tabs, 0 = Study Resources (CS) tab
// Every entry links directly to a real page (no search-result links).
const RESOURCES = [
  // ---------------- MENTAL WELLNESS ----------------
  ['Understanding Stress (APA)', 'How stress affects the body and mind, and evidence-based ways to manage it.', 'stress-management', 'article', 'https://www.apa.org/topics/stress', 'stress,coping', 1],
  ['Stress Management Strategies', 'Practical, everyday strategies for handling stressful periods like exam season.', 'stress-management', 'article', 'https://www.helpguide.org/mental-health/stress/stress-management', 'stress,coping', 1],
  ['How to Make Stress Your Friend (TED)', 'Health psychologist Kelly McGonigal on changing how you think about stress.', 'stress-management', 'video', 'https://www.ted.com/talks/kelly_mcgonigal_how_to_make_stress_your_friend', 'stress,video', 1],
  ['Anxiety Disorders — NIMH Overview', 'A clear, reliable overview of what anxiety is and when it becomes an anxiety disorder.', 'anxiety', 'article', 'https://www.nimh.nih.gov/health/topics/anxiety-disorders', 'anxiety,education', 1],
  ['Anxiety & Depression Association of America', 'Education, self-help tips and support resources focused on anxiety and related conditions.', 'anxiety', 'article', 'https://adaa.org', 'anxiety,support', 1],
  ['Depression — NIMH Overview', 'A clear, reliable overview of depression: symptoms, causes, and treatment options.', 'depression', 'article', 'https://www.nimh.nih.gov/health/topics/depression', 'depression,education', 1],
  ['Mental Health America — Free Screening Tools', 'Anonymous, free screenings plus next-step guidance (screening only, not a diagnosis).', 'depression', 'tool', 'https://screening.mhanational.org/screening-tools/', 'depression,screening', 1],
  ['Active Minds — Student Mental Health', 'A student-focused mental health organisation with stories, tools and campus resources.', 'emotional-wellbeing', 'article', 'https://www.activeminds.org', 'students,support', 1],
  ['Why We All Need Emotional First Aid (TED)', 'Psychologist Guy Winch on treating emotional hurts as seriously as physical ones.', 'emotional-wellbeing', 'video', 'https://www.ted.com/talks/guy_winch_why_we_all_need_to_practice_emotional_first_aid', 'emotions,video', 1],
  ['The Jed Foundation', 'Mental health resources and guidance made for teens and college students.', 'emotional-wellbeing', 'article', 'https://jedfoundation.org', 'students,support', 1],
  ['Burn-out — WHO Definition', 'The World Health Organization’s description of burn-out and what it involves.', 'burnout', 'article', 'https://www.who.int/news/item/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases', 'burnout,academic', 1],
  ['Job and Study Burnout — Mayo Clinic', 'Symptoms, causes and ways to handle burnout before it takes over.', 'burnout', 'article', 'https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/burnout/art-20046642', 'burnout,self-care', 1],
  ['Every Mind Matters — Self-Care (NHS)', 'Simple, free self-care tips and a personalised Mind Plan.', 'self-care', 'article', 'https://www.nhs.uk/every-mind-matters/', 'self-care,habits', 1],
  ['Greater Good in Action — Science-Based Practices', 'Research-backed well-being exercises (gratitude, kindness, compassion) from UC Berkeley.', 'self-care', 'tool', 'https://ggia.berkeley.edu', 'self-care,gratitude', 1],
  ['Sleep Hygiene — Sleep Foundation', 'Why sleep matters for learning and mood, and how to protect it in college.', 'sleep', 'article', 'https://www.sleepfoundation.org/sleep-hygiene', 'sleep,routine', 1],
  ['Sleep Is Your Superpower (TED)', 'Neuroscientist Matt Walker on what sleep does for memory, mood and learning.', 'sleep', 'video', 'https://www.ted.com/talks/matt_walker_sleep_is_your_superpower', 'sleep,video', 1],
  ['Getting Started With Mindfulness', 'What mindfulness is (and isn’t), and simple ways to start practising it.', 'mindfulness', 'article', 'https://www.mindful.org/meditation/mindfulness-getting-started/', 'mindfulness,meditation', 1],
  ['UCLA Free Guided Meditations', 'Free guided mindfulness meditations from UCLA’s Mindful Awareness Research Center.', 'mindfulness', 'tool', 'https://www.uclahealth.org/programs/marc/free-guided-meditations', 'mindfulness,audio', 1],
  ['All It Takes Is 10 Mindful Minutes (TED)', 'Andy Puddicombe on why a little daily mindfulness is worth it.', 'mindfulness', 'video', 'https://www.ted.com/talks/andy_puddicombe_all_it_takes_is_10_mindful_minutes', 'mindfulness,video', 1],
  ['Box Breathing Explained', 'A simple 4-4-4-4 breathing pattern you can use before an exam or a stressful moment.', 'breathing', 'guide', 'https://en.wikipedia.org/wiki/Box_breathing', 'breathing,calm', 1],
  ['Relaxation Techniques: Breath Control (Harvard Health)', 'How slow, deliberate breathing helps calm the body’s stress response.', 'breathing', 'article', 'https://www.health.harvard.edu/mind-and-mood/relaxation-techniques-breath-control-helps-quell-errant-stress-response', 'breathing,stress', 1],

  // ---------------- ACADEMIC WELLNESS ----------------
  ['Learning How to Learn (Coursera)', 'One of the most popular free courses on study techniques: focus, memory and beating procrastination.', 'study-techniques', 'course', 'https://www.coursera.org/learn/learning-how-to-learn', 'study,technique', 1],
  ['UNC Learning Center — Tips & Tools', 'A big library of study strategies: note-taking, reading, exam prep, writing and more.', 'study-techniques', 'guide', 'https://learningcenter.unc.edu/tips-and-tools/', 'study,technique', 1],
  ['The Pomodoro Technique', 'How the Pomodoro method works and why short focused sprints beat marathon studying.', 'pomodoro', 'article', 'https://en.wikipedia.org/wiki/Pomodoro_Technique', 'pomodoro,focus', 1],
  ['Exam Preparation Strategies', 'How to structure your revision in the weeks before an exam.', 'exam-prep', 'guide', 'https://learningcenter.unc.edu/tips-and-tools/', 'exams,revision', 1],
  ['Using a Weekly Schedule', 'A step-by-step method for planning study, classes and rest in one week view.', 'time-management', 'guide', 'https://learningcenter.unc.edu/tips-and-tools/using-a-weekly-schedule/', 'time-management,planning', 1],
  ['Inside the Mind of a Master Procrastinator (TED)', 'Tim Urban’s funny, honest look at why we procrastinate.', 'procrastination', 'video', 'https://www.ted.com/talks/tim_urban_inside_the_mind_of_a_master_procrastinator', 'procrastination,video', 1],
  ['Understanding Procrastination', 'Why we procrastinate (it’s about managing emotions, not laziness) and how to work with it.', 'procrastination', 'article', 'https://en.wikipedia.org/wiki/Procrastination', 'procrastination,motivation', 1],
  ['Focus & Concentration — Evidence-Based Tips', 'Ways to reduce distraction and build deeper focus while studying.', 'concentration', 'guide', 'https://www.helpguide.org/mental-health/wellbeing/improving-concentration', 'focus,concentration', 1],
  ['Coping With Academic Stress', 'How academic pressure builds up and healthier ways to respond to it.', 'academic-stress', 'article', 'https://www.apa.org/topics/stress', 'academic,stress', 1],
  ['The Jed Foundation — Student Well-Being', 'Guidance on balancing academic pressure with your mental health.', 'academic-stress', 'article', 'https://jedfoundation.org', 'academic,students', 1],
  ['Staying Motivated (Greater Good Magazine)', 'Research-based articles on motivation, purpose and resilience.', 'motivation', 'article', 'https://greatergood.berkeley.edu', 'motivation,students', 1],

  // ---------------- COMPUTER SCIENCE / STUDY ----------------
  ['CS50: Introduction to Computer Science (Harvard)', 'Harvard’s free flagship intro course — programming, algorithms and problem solving.', 'programming', 'course', 'https://cs50.harvard.edu/x/', 'programming,beginner', 0],
  ['freeCodeCamp', 'Free, project-based curriculum covering web development, Python, data and more.', 'programming', 'course', 'https://www.freecodecamp.org', 'programming,web', 0],
  ['The Odin Project', 'A free, open-source full-stack web development path with real projects.', 'programming', 'course', 'https://www.theodinproject.com', 'programming,web', 0],
  ['MDN Web Docs', 'The reference documentation most web developers use daily (HTML, CSS, JavaScript).', 'programming', 'reference', 'https://developer.mozilla.org', 'javascript,web', 0],
  ['Data Structures Tutorials (GeeksforGeeks)', 'Tutorials covering core data structures and algorithms.', 'data-structures-algorithms', 'course', 'https://www.geeksforgeeks.org/data-structures/', 'dsa,interview-prep', 0],
  ['VisuAlgo', 'Animated visualisations of data structures and algorithms.', 'data-structures-algorithms', 'tool', 'https://visualgo.net', 'dsa,visual', 0],
  ['NeetCode', 'A curated roadmap of coding-interview problems with video explanations.', 'data-structures-algorithms', 'practice', 'https://neetcode.io', 'dsa,practice', 0],
  ['LeetCode', 'The most popular platform for data structure and algorithm practice.', 'data-structures-algorithms', 'practice', 'https://leetcode.com', 'dsa,practice', 0],
  ['DBMS Tutorials (GeeksforGeeks)', 'Core DBMS concepts: normalization, transactions, indexing and SQL.', 'dbms', 'course', 'https://www.geeksforgeeks.org/dbms/', 'dbms,sql', 0],
  ['SQLBolt', 'Short interactive lessons that teach SQL by doing.', 'dbms', 'practice', 'https://sqlbolt.com', 'sql,practice', 0],
  ['Use The Index, Luke', 'A free guide to how SQL indexes work and how to make queries fast.', 'dbms', 'guide', 'https://use-the-index-luke.com', 'sql,performance', 0],
  ['Computer Network Tutorials (GeeksforGeeks)', 'Core networking concepts: the OSI model, TCP/IP, routing, and more.', 'computer-networks', 'course', 'https://www.geeksforgeeks.org/computer-network-tutorials/', 'networking,tcp-ip', 0],
  ['Cloudflare Learning Center', 'Plain-English explanations of DNS, HTTP, TLS, CDNs and how the internet works.', 'computer-networks', 'guide', 'https://www.cloudflare.com/learning/', 'networking,web', 0],
  ['Operating Systems Tutorials (GeeksforGeeks)', 'Processes, threads, scheduling, memory management and file systems.', 'operating-systems', 'course', 'https://www.geeksforgeeks.org/operating-systems/', 'os,systems', 0],
  ['Operating Systems: Three Easy Pieces', 'A free, widely loved OS textbook covering virtualization, concurrency and persistence.', 'operating-systems', 'reference', 'https://pages.cs.wisc.edu/~remzi/OSTEP/', 'os,book', 0],
  ['AWS Skill Builder', 'Official AWS training, including Cloud Practitioner Essentials for beginners.', 'aws', 'course', 'https://skillbuilder.aws', 'aws,cloud', 0],
  ['AWS Documentation', 'Official reference documentation for AWS services.', 'aws', 'reference', 'https://docs.aws.amazon.com', 'aws,docs', 0],
  ['DevOps Roadmap (roadmap.sh)', 'A step-by-step visual path through CI/CD, containers, cloud and monitoring.', 'devops', 'guide', 'https://roadmap.sh/devops', 'devops,ci-cd', 0],
  ['Docker — Get Started', 'Official hands-on introduction to containers and Docker.', 'devops', 'guide', 'https://docs.docker.com/get-started/', 'docker,containers', 0],
  ['Pro Git (free book)', 'The official free book on Git — essential for every developer.', 'devops', 'reference', 'https://git-scm.com/book', 'git,version-control', 0],
  ['Linux Journey', 'A friendly, beginner-first walk through the Linux command line and system.', 'linux', 'guide', 'https://linuxjourney.com', 'linux,terminal', 0],
  ['The Missing Semester of Your CS Education (MIT)', 'Shell, vim, git, debugging and other tools your courses skip.', 'linux', 'course', 'https://missing.csail.mit.edu', 'linux,tools', 0],
  ['Linux Kernel Documentation', 'Official documentation for the Linux kernel, for when you need the source of truth.', 'linux', 'reference', 'https://www.kernel.org/doc/html/latest/', 'linux,kernel', 0],
];

async function seedResources() {
  // 1) Remove dead placeholders from the old demo seed ('#' links) and the
  //    earlier search-result links, so the library only has real pages.
  const [del] = await pool.query(
    `DELETE FROM resources
     WHERE resource_url = '#' OR resource_url LIKE 'https://www.google.com/search%' OR resource_url LIKE 'https://www.youtube.com/results%'`
  );
  if (del.affectedRows) console.log(`🧹 Removed ${del.affectedRows} placeholder/search-link resources.`);

  // 2) Insert anything not already present (matched by title). Safe to re-run;
  //    re-running also refreshes the link/description of existing rows.
  let added = 0;
  for (const [title, description, category, resourceType, resourceUrl, tags, isWellness] of RESOURCES) {
    const [[existing]] = await pool.query('SELECT id FROM resources WHERE title = :title LIMIT 1', { title });
    if (existing) {
      await pool.query(
        `UPDATE resources SET description = :description, category = :category, resource_type = :resourceType,
                resource_url = :resourceUrl, tags = :tags, is_wellness = :isWellness WHERE id = :id`,
        { id: existing.id, description, category, resourceType, resourceUrl, tags, isWellness }
      );
    } else {
      await pool.query(
        `INSERT INTO resources (title, description, category, resource_type, resource_url, tags, is_wellness)
         VALUES (:title, :description, :category, :resourceType, :resourceUrl, :tags, :isWellness)`,
        { title, description, category, resourceType, resourceUrl, tags, isWellness }
      );
      added++;
    }
  }
  console.log(`✅ Resource library ready: ${RESOURCES.length} resources (${added} new).`);
}

module.exports = { seedWellnessChallenges, seedResources };

if (require.main === module) (async () => {
  try {
    console.log('🌱 Seeding CampusBloom mental wellness data...\n');
    await seedWellnessChallenges();
    await seedResources();
    console.log('\n🌸 Done!\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Mental wellness seed failed:', err);
    process.exit(1);
  }
})();
