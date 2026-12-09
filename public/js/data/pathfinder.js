// "Find my path": a short, adaptive set of questions that recommends a personal path of levels.
//
// The questions come from the research, not from guesswork:
//  - PHQ-2 and GAD-2: the two core items of the PHQ-9 and GAD-7, validated as quick screeners
//    (Kroenke et al., 2003; 2007). Wording is verbatim (no permission required to reproduce).
//  - Safety: asked kindly and early — asking about suicide does not increase it (Dazzi et al., 2014).
//  - Everyday impact, time and energy, and how people like to work: matching a person's preferences
//    reduces drop-out and improves outcomes (Swift et al., 2018); low mood makes concentration and
//    planning harder (Rock et al., 2014), so paths for hard days use tiny steps.
// Free text is understood on this device with a transparent word list — nothing is sent anywhere.

export const FREQ = [
  { value: 0, label: 'Not at all' }, { value: 1, label: 'Several days' },
  { value: 2, label: 'More than half the days' }, { value: 3, label: 'Nearly every day' },
];

export const CONCERNS = [
  { value: 'depression', label: 'Feeling low, flat or unmotivated', icon: 'cloud' },
  { value: 'anxiety', label: 'Worry, stress or anxiety', icon: 'wave' },
  { value: 'productivity', label: 'Putting things off, or hard to focus', icon: 'target' },
  { value: 'self-discipline', label: 'Sticking to habits and good intentions', icon: 'mountain' },
  { value: 'time-management', label: 'Never enough time; feeling disorganised', icon: 'clock' },
  { value: 'sexual-desire', label: 'Desire, intimacy or sex', icon: 'heart' },
  { value: 'impulsiveness', label: 'Urges, anger or acting on impulse', icon: 'hand' },
  { value: 'wellbeing', label: 'Nothing specific — I want to feel better overall', icon: 'sun' },
  { value: 'unsure', label: 'I’m not sure — help me work it out', icon: 'info' },
];

/** Every question: id, text, optional help, options, and the research behind it ("Why we ask"). */
export const QUESTIONS = {
  feeling: {
    text: 'How are you feeling today?', help: 'There’s no right or wrong answer. This helps me pitch things at the right pace.',
    options: [
      { value: 1, label: 'Really struggling' }, { value: 2, label: 'Low or stressed' }, { value: 3, label: 'Okay' },
      { value: 4, label: 'Pretty good' }, { value: 5, label: 'Great' },
    ],
    why: 'How you feel today decides the pace. On hard days, concentration and planning take more effort, so the path uses tiny steps.', refs: ['rock2014'],
  },
  safety: {
    text: 'Before we go on — are you safe right now?', help: 'I ask because it matters. You can be honest here; your answers stay on this device.',
    options: [
      { value: 'safe', label: 'Yes, I’m safe' },
      { value: 'unsure', label: 'I’m not sure' },
      { value: 'unsafe', label: 'No — I’m thinking about hurting myself or ending my life' },
    ],
    why: 'Asking about suicide does not put the idea in anyone’s head — talking about it can reduce it and helps people get support.', refs: ['dazzi2014', 'stanley2018'],
  },
  concerns: {
    text: 'What would you like help with?', help: 'Choose as many as you like — or tell me in your own words.', multi: true, options: CONCERNS,
    why: 'CBT has strong evidence for many specific problems, so we start by naming what matters to you.', refs: ['hofmann2012'],
  },
  main: {
    text: 'Which one matters most right now?', help: 'We’ll start there. You can work on the others later.',
    why: 'Therapists usually agree on one main problem to start with; clear, agreed goals go with better outcomes.', refs: ['tryon2018'],
  },
  phq2a: {
    text: 'Over the last 2 weeks, how often have you been bothered by little interest or pleasure in doing things?', options: FREQ, screener: 'phq2',
    why: 'These two questions (the PHQ-2) are a validated quick check for low mood: a total of 3 or more spotted 83% of depression.', refs: ['kroenke2003'],
  },
  phq2b: {
    text: 'Over the last 2 weeks, how often have you been bothered by feeling down, depressed, or hopeless?', options: FREQ, screener: 'phq2',
    why: 'The second PHQ-2 question. Together they show whether low mood is worth working on first.', refs: ['kroenke2003'],
  },
  gad2a: {
    text: 'Over the last 2 weeks, how often have you been bothered by feeling nervous, anxious, or on edge?', options: FREQ, screener: 'gad2',
    why: 'These two questions (the GAD-2) are a validated quick check for anxiety in everyday healthcare.', refs: ['kroenke2007'],
  },
  gad2b: {
    text: 'Over the last 2 weeks, how often have you been bothered by not being able to stop or control worrying?', options: FREQ, screener: 'gad2',
    why: 'The second GAD-2 question. A total of 3 or more is the usual sign to look more closely.', refs: ['kroenke2007'],
  },
  impact: {
    text: 'How much is this getting in the way of everyday life — work, home or relationships?',
    options: [{ value: 0, label: 'Not at all' }, { value: 1, label: 'A little' }, { value: 2, label: 'Quite a lot' }, { value: 3, label: 'Very much' }],
    why: 'How much a problem affects daily life matters as much as symptoms when choosing the right level of support — NICE steps up care when there is marked impairment.', refs: ['mundt2002', 'nice-cg113'],
  },
  time: {
    text: 'How much time could you give this on most days?',
    options: [{ value: 'tiny', label: 'About 2–5 minutes' }, { value: 'short', label: 'About 10–15 minutes' }, { value: 'long', label: 'About 20–30 minutes' }],
    why: 'Small, regular practice beats occasional big efforts — and a plan that fits your day is one you’ll keep.', refs: ['mausbach2010', 'lally2010'],
  },
  style: {
    text: 'What would help you most?',
    options: [
      { value: 'tiny', label: 'Tiny steps, one at a time' },
      { value: 'practice', label: 'Clear exercises I can practise' },
      { value: 'course', label: 'A structured course, like weekly therapy sessions' },
      { value: 'learn', label: 'Understanding how it all works first' },
    ],
    why: 'People do better — and stick with it — when the approach matches how they like to work.', refs: ['swift2018'],
  },
};

/** Words that suggest each area (matched on word stems, plus a few phrases). Shown to the user for transparency. */
export const LEXICON = {
  depression: { words: ['low', 'down', 'sad', 'empty', 'hopeless', 'worthless', 'numb', 'depressed', 'depression', 'miserable', 'unhappy', 'lonely', 'alone', 'crying', 'cry', 'pointless', 'unmotivated', 'flat', 'grief', 'heartbroken', 'useless', 'failure'],
    phrases: ['no motivation', 'can\'t get out of bed', 'cant get out of bed', 'no interest', 'don\'t enjoy', 'dont enjoy', 'hate myself', 'nothing matters', 'feel nothing'] },
  anxiety: { words: ['anxious', 'anxiety', 'worry', 'worried', 'worrying', 'nervous', 'panic', 'panicky', 'scared', 'afraid', 'fear', 'stress', 'stressed', 'tense', 'overthinking', 'restless', 'dread', 'phobia', 'shaky', 'uneasy', 'overwhelmed'],
    phrases: ['on edge', 'heart racing', 'can\'t relax', 'cant relax', 'what if', 'social anxiety', 'panic attack'] },
  productivity: { words: ['procrastinate', 'procrastinating', 'procrastination', 'focus', 'distracted', 'distraction', 'concentrate', 'concentration', 'unproductive', 'productive', 'deadline', 'deadlines', 'study', 'studying', 'assignment', 'essay', 'thesis', 'lazy'],
    phrases: ['putting off', 'put off', 'putting things off', 'put things off', 'putting it off', 'put it off', 'leave things', 'leaving things', 'can\'t start', 'cant start', 'can\'t focus', 'cant focus', 'last minute', 'getting started'] },
  'self-discipline': { words: ['habit', 'habits', 'discipline', 'willpower', 'consistent', 'consistency', 'routine', 'gym', 'diet', 'temptation', 'tempted', 'quit', 'relapse'],
    phrases: ['stick to', 'give up', 'keep going', 'self control', 'self-control', 'good intentions'] },
  'time-management': { words: ['busy', 'schedule', 'disorganised', 'disorganized', 'organised', 'organized', 'rushing', 'rushed', 'juggling', 'prioritise', 'prioritize', 'priorities', 'calendar', 'planning', 'overloaded'],
    phrases: ['no time', 'not enough time', 'too much to do', 'running late', 'always late', 'all over the place', 'manage my time', 'time management'] },
  'sexual-desire': { words: ['sex', 'sexual', 'libido', 'desire', 'intimacy', 'intimate', 'arousal', 'aroused', 'erection', 'orgasm', 'porn', 'pornography'],
    phrases: ['in the mood', 'sex drive', 'not interested in sex', 'bedroom'] },
  impulsiveness: { words: ['impulsive', 'impulse', 'impulses', 'urge', 'urges', 'anger', 'angry', 'temper', 'rage', 'binge', 'bingeing', 'binging', 'spending', 'shopping', 'gambling', 'scrolling', 'craving', 'cravings', 'snap', 'snapped', 'regret', 'irritable'],
    phrases: ['can\'t stop', 'cant stop', 'lose my temper', 'lost my temper', 'spur of the moment', 'without thinking'] },
};

export const LOW_ENERGY = { words: ['exhausted', 'tired', 'drained', 'burnt', 'burned', 'fatigue', 'fatigued', 'weary', 'shattered'],
  phrases: ['no energy', 'can\'t be bothered', 'cant be bothered', 'burnt out', 'burned out', 'too much'] };

/**
 * Phrases that need an immediate safety response. Deliberately broad: a false alarm costs a moment,
 * a missed one could cost much more.
 */
export const CRISIS_PATTERNS = [
  /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting)\s+(my ?self|myself)\b/i,
  /\bsuicid/i,
  /\bself[\s-]?harm/i,
  /\bend(ing)?\s+(it all|my life|things|everything)\b/i,
  /\btake\s+my\s+(own\s+)?life\b/i,
  /\b(don'?t|do not|dont)\s+want\s+to\s+(live|be alive|be here|wake up|exist)\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\b(want|wanting|wish)\s+(to\s+)?(die|be dead)\b/i,
  /\bno\s+(reason|point)\s+(to|in)\s+(live|living|go on|going on)\b/i,
  /\bwish\s+(i\s+)?(was|were)\s+dead\b/i,
  /\bnothing\s+(left\s+)?to\s+live\s+for\b/i,
  /\b(not|isn'?t|is not|wasn'?t)\s+worth\s+living\b/i,
  /\b(can'?t|cannot|cant)\s+go\s+on\b/i,
  /\b(want|wanted|going|planning|thinking about|thought about)\s+(to\s+)?end(ing)?\s+it\b(?!\s+(with|between|for)\b)/i,
  /\b(want|wish)\s+(to|i could)\s+disappear\b/i,
  /\b(unalive|kms|overdose|od)\b/i,
];

/** The first small step on a gentle path, and the programme a quick start leads into, for each area. */
export const TINY_STEP = {
  depression: 'activity-scheduling', anxiety: 'worry-tree', productivity: 'task-breakdown', 'self-discipline': 'habit-builder',
  'time-management': 'brain-dump', 'sexual-desire': 'mindful-sensing', impulsiveness: 'stop-skill', wellbeing: 'three-good-things',
};
export const PROGRAM_FOR = {
  depression: 'mood-lift', anxiety: 'calm', productivity: 'focus', 'self-discipline': 'habits', 'time-management': 'time',
  'sexual-desire': 'intimacy', impulsiveness: 'urge-control', wellbeing: 'foundations',
};
export const CHECKIN_FOR = {
  depression: 'phq9', anxiety: 'gad7', productivity: 'checkin-productivity', 'self-discipline': 'checkin-self-discipline',
  'time-management': 'checkin-time-management', 'sexual-desire': 'checkin-sexual-desire', impulsiveness: 'checkin-impulsiveness', wellbeing: 'who5',
};
export const AREA_LABEL = {
  depression: 'low mood', anxiety: 'worry and anxiety', productivity: 'procrastination and focus', 'self-discipline': 'habits and self-control',
  'time-management': 'time and priorities', 'sexual-desire': 'desire and intimacy', impulsiveness: 'urges and impulses', wellbeing: 'feeling better overall',
};

export const PATHFINDER_REFS = [...new Set(Object.values(QUESTIONS).flatMap((q) => q.refs || []))];
