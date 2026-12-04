// Maps a wellness-challenge activity's `linked_feature` (set on the backend
// in sql/wellnessChallengesData.js) to the existing CampusBloom page that
// already provides that functionality — so challenge activities deep-link
// into Focus & Breathe / Study Hub / Journal / Mood Tracker / Habit Tracker
// instead of duplicating them.
export const LINKED_FEATURE_ROUTES = {
  focus_breathe: '/focus',
  study_timer: '/focus', // Study Timer lives inside the Focus & Breathe page
  journal: '/journal',
  mood_tracker: '/mood',
  habit_tracker: '/habits',
};

export const LINKED_FEATURE_LABELS = {
  focus_breathe: 'Open Focus & Breathe',
  study_timer: 'Open Study Timer',
  journal: 'Open Journal',
  mood_tracker: 'Open Mood Tracker',
  habit_tracker: 'Open Habit Tracker',
};
