// The CBT companion's guide mode: a rule-based conversation that needs no download and works offline.
// Pure functions (no DOM, no network) — unit-tested in Node. The view renders the parts it returns and,
// when the on-device AI is switched on, uses the AI for open conversation while keeping these safety checks
// and guided exercises.
//
// reply(state, text, ctx) → { state, parts, save? }
//   parts: [{ type: 'text'|'list'|'chips'|'links'|'lines'|'traps'|'example'|'crisis'|'breathe'|'summary', ... }]
//   save:  { exercise: 'thought-record', data } when a guided thought record is finished and ready to keep.
import { detectCrisis, interpretText } from './paths.js';
import { detectTraps, examplesFor, TRAP_BY_ID } from './traps.js';
import { TRAP_INFO } from '../data/traps.js';
import { linesFor, pickSeeded, trapLineObjects } from './selftalk.js';
import { lead } from './knowledge.js';
import { ACTIVITIES, STARTERS } from '../data/chat.js';
import { AREA_BY_ID } from '../data/areas.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';

const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const text = (t) => ({ type: 'text', text: t });
const chips = (items) => ({ type: 'chips', items });
const MENU = [
  { label: 'Work through a thought', send: 'Help me with a thought' },
  { label: 'Calm my body', send: 'Breathe with me' },
  { label: 'Plan one small step', send: 'I can’t get started on anything' },
  { label: 'Sort out a worry', send: 'I keep worrying' },
  { label: 'Be kinder to myself', send: 'I’m being really hard on myself' },
  { label: 'A line to say to myself', send: 'Give me a line to say to myself' },
];
const exLink = (id) => (EXERCISE_BY_ID[id] ? { title: EXERCISE_BY_ID[id].title, url: `#/exercise/${id}?tab=do`, text: EXERCISE_BY_ID[id].tagline } : null);
const links = (items) => ({ type: 'links', items: items.filter(Boolean) });
const seedOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function newChat() { return { flow: null, turns: 0 }; }

/* ------------------------------------------------------------------------------------------ crisis */

/** Shown whenever someone may be in danger. Every reply path checks this first. */
export function crisisReply() {
  return [
    text('I’m really glad you told me. What you’re feeling sounds very painful, and you deserve support right now — more than I can give as a self-help tool.'),
    { type: 'crisis' },
    text('If you can, tell someone near you how you’re feeling, and move away from anything you could use to hurt yourself. If you’re in immediate danger, call your local emergency number now.'),
    chips([{ label: 'Crisis lines and my safety plan', href: '#/help' }]),
  ];
}

/* ------------------------------------------------------------------------------------------ parsing */

const FEELINGS = {
  sad: 'Sad', down: 'Sad', low: 'Sad', unhappy: 'Sad', depressed: 'Sad', miserable: 'Sad', upset: 'Sad',
  anxious: 'Anxious', nervous: 'Anxious', worried: 'Anxious', stressed: 'Anxious', tense: 'Anxious', panicky: 'Anxious', uneasy: 'Anxious',
  angry: 'Angry', mad: 'Angry', furious: 'Angry', annoyed: 'Irritable', irritated: 'Irritable', irritable: 'Irritable',
  guilty: 'Guilty', ashamed: 'Ashamed', shame: 'Ashamed', lonely: 'Lonely', alone: 'Lonely', hopeless: 'Hopeless', frustrated: 'Frustrated',
  embarrassed: 'Embarrassed', overwhelmed: 'Overwhelmed', jealous: 'Jealous', scared: 'Scared', afraid: 'Scared', frightened: 'Scared', terrified: 'Scared',
  disappointed: 'Disappointed', numb: 'Numb', hurt: 'Hurt', restless: 'Restless', bored: 'Bored', calm: 'Calm', hopeful: 'Hopeful', content: 'Content', proud: 'Proud',
};

/** "anxious 80 and sad 50" → [{ name: 'Anxious', v: 80 }, { name: 'Sad', v: 50 }]. Ratings are 0–100; "8/10" style answers are scaled. */
export function parseFeelings(input) {
  const t = norm(input);
  const tokens = t.match(/[a-z]+|\d{1,3}%?/g) || [];
  const nums = tokens.filter((x) => /^\d/.test(x)).map((x) => parseInt(x, 10));
  const tenScale = nums.length > 0 && nums.every((v) => v <= 10) && !/%|\/ ?100|out of 100/.test(t);
  const out = [];
  let last = null, spare = null;
  for (const tok of tokens) {
    if (/^\d/.test(tok)) {
      const v = Math.max(0, Math.min(100, parseInt(tok, 10) * (tenScale ? 10 : 1)));
      const target = last && last.v == null ? last : out.find((f) => f.v == null);
      if (target) target.v = v; else if (spare == null) spare = v;
      continue;
    }
    const name = FEELINGS[tok];
    if (name && !out.some((f) => f.name === name)) { last = { name, v: spare }; spare = null; out.push(last); }
  }
  return out;
}

/** A single 0–100 rating from text ("about 40", "4/10", "40%"). A lone digit is read as out of 10. */
export function parseRating(input) {
  const t = norm(input);
  const m = t.match(/(\d{1,3})(?:\s*(?:\/|out of)\s*(10|100))?/);
  if (!m) return null;
  let v = Number(m[1]);
  if (m[2] === '10' || /^\d$/.test(t)) v *= 10;
  return Math.max(0, Math.min(100, v));
}

const isStop = (t) => /^(stop|cancel|quit|exit|never ?mind|nevermind|leave it|forget it|end)\b|\b(stop this|cancel this|start again)\b/.test(t);
const isSkip = (t) => /^(skip|pass|don'?t know|not sure|no idea|dunno|idk)\b/.test(t);

/* ------------------------------------------------------------------------------------------ flows */

const FLOWS = {
  thought: {
    start(data = {}) {
      const known = data.thought ? `Let’s look at this thought together: “${data.thought}”. ` : 'Let’s work through a thought together, step by step — a short thought record. You can say “stop” at any time. ';
      return { step: 'situation', data, parts: [text(`${known}First, what was happening when it came up? Where were you, and what was going on?`)] };
    },
    situation(f, input) {
      f.data.situation = input;
      if (f.data.thought) return feelingQ(f);
      f.step = 'thought';
      return [text('Thanks. What went through your mind? Write the thought just as it came — the one that upset you most.')];
    },
    thought(f, input) { f.data.thought = input; return feelingQ(f); },
    feeling(f, input) {
      const fl = parseFeelings(input);
      const num = parseRating(input);
      if (!fl.length && num == null && isSkip(norm(input))) fl.push({ name: 'Upset', v: null });
      if (!fl.length && num == null) return [text('What did you feel? One or two words is enough — like anxious, sad, angry or ashamed — and how strong, from 0 to 100.')];
      if (!fl.length) fl.push({ name: 'Upset', v: num });
      const guessed = fl.some((e) => e.v == null);
      for (const e of fl) if (e.v == null) e.v = num ?? 60;
      f.data.emotions = fl;
      f.data.traps = detectTraps(f.data.thought, 3).map((t) => t.id);
      f.step = 'evidenceFor';
      return [text(`${fl.map((e) => `${e.name} ${e.v}`).join(', ')}${guessed ? ' (my guess at how strong — that’s fine)' : ''}. That’s a lot to carry. Now let’s be a fair judge: what makes the thought feel true? Stick to facts, the kind that would stand up in court.`)];
    },
    evidenceFor(f, input) {
      f.data.evidenceFor = isSkip(norm(input)) ? '' : input;
      f.step = 'evidenceAgainst';
      const out = [];
      const traps = (f.data.traps || []).map((id) => TRAP_BY_ID[id]).filter(Boolean);
      if (traps.length) {
        out.push(text(`I notice the thought might include ${traps.map((t) => t.name.toLowerCase()).join(' and ')}.`));
        out.push({ type: 'traps', items: traps.map((t) => ({ id: t.id, name: t.name, question: TRAP_INFO[t.id].questions[0] })) });
      }
      out.push(text('Now, what doesn’t fit the thought? Has it turned out differently before? What would you say to a friend who thought this? Is there another explanation?'));
      return out;
    },
    evidenceAgainst(f, input) {
      f.data.evidenceAgainst = input;
      f.step = 'balanced';
      const trap = f.data.traps?.[0];
      const ex = trap ? pickSeeded(examplesFor({ trap }), seedOf(f.data.thought), 1)[0] : null;
      return [text('That’s really useful. Now try writing a more balanced thought — one that takes in all of the evidence and that you can mostly believe. It often starts with “Even though…” or “It’s true that…, and also…”.'),
        ex ? text(`For example, someone thinking “${ex.thought}” might say: “${ex.balanced}”`) : null].filter(Boolean);
    },
    balanced(f, input) {
      f.data.balanced = input;
      f.step = 'after';
      const main = f.data.emotions?.[0];
      return [text(`Read your balanced thought slowly once more. ${main ? `How ${main.name.toLowerCase()} do you feel now` : 'How strong is the feeling now'}, from 0 to 100?`)];
    },
    after(f, input) {
      const v = parseRating(input);
      if (v == null && !isSkip(norm(input)) && !f.data.asked) { f.data.asked = true; return [text('Just a number from 0 to 100 is fine — even a rough guess. Or say “skip”.')]; }
      f.data.after = v;
      f.step = 'done';
      const before = Math.max(...(f.data.emotions || []).map((e) => e.v ?? 0));
      const drop = v == null ? 0 : before - v;
      const d = f.data;
      const data = { situation: d.situation, emotions: d.emotions, thoughts: d.thought, hot: d.thought, traps: d.traps || [], evidenceFor: d.evidenceFor || '', evidenceAgainst: d.evidenceAgainst, balanced: d.balanced, after: v, source: 'chat' };
      const lines = (d.traps?.[0] ? trapLineObjects(d.traps[0]) : linesFor({ topic: 'general', moment: 'reframe' })).slice(0, 2);
      return {
        done: true,
        parts: [
          text(drop > 0 ? `From ${before} to ${v} — that’s a real shift, and you did it by looking at the evidence.` : 'Thank you for working through it. Even when the feeling doesn’t move much, looking at a thought this way gets easier with practice.'),
          { type: 'summary', title: 'Your thought record', rows: [['Situation', d.situation], ['Thought', d.thought], ['Feeling', (d.emotions || []).map((e) => `${e.name} ${e.v}`).join(', ')], ['Thinking traps', (d.traps || []).map((id) => TRAP_BY_ID[id]?.name).filter(Boolean).join(', ') || '—'], ['Balanced thought', d.balanced], ['Feeling now', v == null ? '—' : String(v)]], save: { exercise: 'thought-record', data } },
          text('Lines you could keep for next time:'),
          { type: 'lines', lines },
          chips([{ label: 'Something else', send: 'menu' }]),
        ],
      };
    },
  },

  worry: {
    start(data = {}) {
      if (data.worry) return { step: 'can', data, parts: [text(`Let’s sort this worry out with the worry tree: “${data.worry}”.`), ...canQ()] };
      return { step: 'what', data, parts: [text('Let’s sort out the worry with the worry tree. What are you worried about? One sentence is enough.')] };
    },
    what(f, input) { f.data.worry = input; f.step = 'can'; return canQ(); },
    can(f, input) {
      const t = norm(input);
      if (/^(y|yes|yeah|yep|i can|maybe|probably|some)/.test(t)) { f.step = 'plan'; return [text('Good — then it’s a problem to solve, not just a worry. What’s one small step you could take, and when? For example: “Email Sam on Tuesday morning.”')]; }
      if (/^(n|no|nope|not really|i can'?t|nothing)/.test(t)) {
        f.step = 'done';
        return { done: true, parts: [
          text('Then this is a worry you can’t solve right now — and going over it again won’t change it. Try this: notice it (“there’s a what-if”), let it be there without arguing, and gently bring your attention back to what you’re doing.'),
          text('If it keeps coming back, save it for a 15–20 minute “worry time” later today, when you can write it down and look at it properly.'),
          { type: 'lines', lines: pickSeeded(linesFor({ topic: 'anxiety', moment: 'storm' }), seedOf(f.data.worry), 2) },
          links([exLink('worry-time'), exLink('grounding')]),
          chips([{ label: 'Breathe with me', send: 'Breathe with me' }, { label: 'Something else', send: 'menu' }]),
        ] };
      }
      return [text('Take a moment: is there anything at all — even something tiny — that you could do about it this week?'), chips([{ label: 'Yes', send: 'Yes' }, { label: 'No', send: 'No' }])];
    },
    plan(f, input) {
      f.data.plan = input;
      f.step = 'done';
      return { done: true, parts: [
        text(`Your plan: ${input}`),
        text('Now that the worry has a job and a time, you can let it rest. If it pops up again, tell yourself: “I have a plan for this.” If the plan doesn’t work, you can make another one.'),
        links([exLink('problem-solving'), exLink('worry-tree')]),
        chips([{ label: 'Something else', send: 'menu' }]),
      ] };
    },
  },

  activate: {
    start() {
      return { step: 'energy', data: {}, parts: [text('Low energy and low mood feed each other — and the way out usually starts with one small action, before you feel like it. How much energy do you have right now?'),
        chips([{ label: 'Very little', send: 'very little energy' }, { label: 'Some', send: 'some energy' }, { label: 'Quite a lot', send: 'quite a lot of energy' }])] };
    },
    energy(f, input) {
      const t = norm(input);
      const n = parseRating(input);
      const level = /very little|none|no energy|exhausted|empty/.test(t) || (n != null && n <= 30) ? 'low' : /quite a lot|lots|loads|high|plenty/.test(t) || (n != null && n >= 70) ? 'high' : 'medium';
      f.data.level = level;
      f.step = 'pick';
      const ideas = pickSeeded(ACTIVITIES[level], seedOf(input) + Date.now() % 7, 3);
      return [text(level === 'low' ? 'Then let’s keep it really small. Which of these feels most doable?' : 'Which of these would you be willing to try? Or write your own.'),
        chips([...ideas.map((x) => ({ label: x, send: x })), { label: 'Something else', send: 'something else' }])];
    },
    pick(f, input) {
      if (/^something else$/.test(norm(input))) return [text('What would you like to do? Keep it small and specific — 2 to 20 minutes.')];
      f.data.activity = input;
      f.step = 'when';
      return [text('Great choice. When will you do it?'), chips(['Right now', 'In the next hour', 'This evening', 'Tomorrow morning'].map((x) => ({ label: x, send: x })))];
    },
    when(f, input) {
      f.data.when = input;
      f.step = 'done';
      return { done: true, parts: [
        text(`Your plan: ${f.data.activity.replace(/[.!]$/, '')} — ${input.toLowerCase()}.`),
        text('Doing comes before feeling like it. Notice how you feel afterwards, even if it’s only a tiny bit better — that’s your mood learning that action helps.'),
        { type: 'lines', lines: pickSeeded(linesFor({ topic: 'depression', moment: 'start' }), seedOf(f.data.activity), 2) },
        links([exLink('activity-scheduling')]),
        chips([{ label: 'Something else', send: 'menu' }]),
      ] };
    },
  },

  kind: {
    start() { return { step: 'what', data: {}, parts: [text('Being hard on yourself hurts — and it rarely helps you do better. Let’s try something different. What are you criticising yourself for?')] }; },
    what(f, input) {
      f.data.what = input;
      f.step = 'friend';
      const label = detectTraps(input, 2).find((t) => t.id === 'labelling');
      return [label ? text('I notice you’re putting a harsh label on yourself. A label sums up a whole person with one word — and nobody is that simple.') : null,
        text('Imagine a good friend told you this about themselves. What would you say to them?')].filter(Boolean);
    },
    friend(f, input) {
      f.data.friend = input;
      f.step = 'turn';
      return [text('That’s kind, and it’s probably fairer too. Could you say the same thing to yourself, in the same warm voice? Try writing it to yourself now.')];
    },
    turn(f, input) {
      f.data.self = input;
      f.step = 'done';
      return { done: true, parts: [
        text('That’s self-compassion: talking to yourself the way you would to someone you care about. It isn’t letting yourself off the hook — people who treat themselves kindly are more likely to learn from mistakes, and less likely to get stuck in low mood.'),
        { type: 'lines', lines: pickSeeded(linesFor({ topic: 'general', moment: 'kind' }), seedOf(input), 2) },
        links([exLink('self-compassion-break')]),
        chips([{ label: 'Something else', send: 'menu' }]),
      ] };
    },
  },
};

function feelingQ(f) { f.step = 'feeling'; return [text('What did you feel when you thought that, and how strong was it from 0 to 100? For example: “anxious 80, sad 40”.')]; }
function canQ() { return [text('Is this something you can do something about — now or soon?'), chips([{ label: 'Yes', send: 'Yes' }, { label: 'No', send: 'No' }, { label: 'Not sure', send: 'Not sure' }])]; }

function startFlow(state, id, data) {
  const r = FLOWS[id].start(data);
  state.flow = { id, step: r.step, data: r.data };
  return r.parts;
}

function stepFlow(state, input) {
  const f = state.flow;
  const res = FLOWS[f.id][f.step](f, input);
  const parts = Array.isArray(res) ? res : res.parts;
  if (!Array.isArray(res) && res.done) state.flow = null;
  return parts;
}

/* ------------------------------------------------------------------------------------------ intents */

const RE = {
  greet: /^(hi|hello|hey|hiya|yo|good (morning|afternoon|evening)|morning|evening)\b/,
  thanks: /^(thanks|thank you|thx|cheers|ty)\b/,
  menu: /^(menu|help|help me|options|what can you do|what do you do|what can we do|start|start again|something else|other options)[.!? ]*$/,
  thought: /\b(help (me )?with (a|this|my) thought|thought record|work (through|on) (a|this|my) thought|challenge (a|this|my) thought|negative thoughts?|can'?t stop thinking)\b/,
  breathe: /\b(breathe|breathing|breath)\b/,
  panic: /\b(panic|panicking|panic attack|heart (is )?(racing|pounding)|can'?t breathe|hyperventilat)/,
  worry: /\b(worr(y|ied|ies|ying)|overthink(ing)?|ruminat\w*)\b/,
  activate: /\b(can'?t (get )?(start|started|going|motivated)|procrastinat\w*|no (energy|motivation)|unmotivated|can'?t get out of bed|stuck in bed|nothing done|get anything done)\b/,
  kind: /\b(hard on myself|hate myself|self[- ]critic\w*|beat(ing)? myself up|(?<!(think|thinks|thought|believe|believes|say|says|said|know|knows|feel like) )i'?m (so |such )?(an? )?(stupid|useless|worthless|failure|pathetic|idiot|loser|disappointment))\b/,
  lines: /\b(lines?|affirmations?|say to myself|mantra|quote|something to tell myself|cheer me up)\b/,
  question: /\?\s*$|^(what|how|why|when|where|which|who|is|are|can|could|does|do|should|will|would|tell me|explain)\b/,
};
const AREA_REFLECT = {
  depression: 'That sounds really heavy. When mood is low, everything takes more effort — that’s the low mood talking, not a lack of willpower.',
  anxiety: 'Anxiety is exhausting. Your body is trying to protect you, even when there’s no real danger in front of you.',
  productivity: 'Getting started is often the hardest part — especially when a task feels big, unclear or unpleasant.',
  'self-discipline': 'Sticking with things is hard for everyone, especially when the reward feels far away.',
  'time-management': 'When there’s too much to do, it’s easy to feel like you’re always behind.',
  'sexual-desire': 'Changes in desire are really common, and often linked to stress, tiredness, health or what’s happening in a relationship.',
  impulsiveness: 'Urges can feel very strong in the moment — but they rise and fall like a wave, even if you don’t act on them.',
};

const TRAP_NAMES = Object.values(TRAP_BY_ID).map((x) => [x.id, x.name.toLowerCase().replace(/["“”]/g, '')]);

function menuParts(intro = 'Here are some things we can do together:') {
  return [text(intro), chips(MENU)];
}

/** Topic and moment for "give me a line", from what the person wrote. */
function linesFromText(t) {
  const areas = interpretText(t).areas.filter((a) => a.score > 0);
  const topic = areas[0]?.area && AREA_BY_ID[areas[0].area] ? areas[0].area : 'general';
  const moment = /panic|anxious|scared|storm|overwhelm/.test(t) ? 'storm' : /fail|mess|mistake|setback|relapse/.test(t) ? 'setback' : /hard on myself|kind|hate myself/.test(t) ? 'kind' : /start|begin|motivat/.test(t) ? 'start' : '';
  const pool = linesFor({ topic, moment });
  return pickSeeded(pool.length ? pool : linesFor({ topic: 'general' }), seedOf(t) + Date.now() % 97, 3);
}

/**
 * One turn of the conversation. ctx.retrieve(query) → passages (optional, for questions).
 * Returns { state, parts, save? }; `state` is updated in place and also returned.
 */
export function reply(state, input, ctx = {}) {
  state = state || newChat();
  const raw = String(input || '').slice(0, 2000);
  const t = norm(raw);
  state.turns = (state.turns || 0) + 1;
  if (!t) return { state, parts: [] };

  // 1. Safety always comes first, even in the middle of an exercise.
  if (detectCrisis(raw)) { state.flow = null; return { state, parts: crisisReply(), crisis: true }; }

  // 2. A guided exercise in progress.
  if (state.flow) {
    if (isStop(t)) { state.flow = null; return { state, parts: menuParts('Okay, we can stop there. Is there something else I can help with?') }; }
    const parts = stepFlow(state, raw);
    const save = parts.find((p) => p.type === 'summary')?.save;
    return { state, parts, ...(save ? { save } : {}) };
  }

  // 3. Small talk and the menu.
  if (RE.thanks.test(t)) return { state, parts: [text('You’re welcome. Be kind to yourself today.'), chips(MENU.slice(0, 3))] };
  if (RE.menu.test(t)) return { state, parts: menuParts() };
  if (RE.greet.test(t) && t.split(' ').length <= 4) return { state, parts: menuParts('Hi, it’s good to see you. How are you feeling right now? You can tell me in your own words, or pick something:') };

  // 4. Things to do together.
  if (RE.panic.test(t)) {
    return { state, parts: [
      text('It sounds like panic. It feels frightening, but panic isn’t dangerous: it peaks and then passes, usually within minutes. Let’s slow your breathing together — breathe out for longer than you breathe in.'),
      { type: 'breathe' },
      links([exLink('grounding'), exLink('paced-breathing')]),
      chips([{ label: 'Help me with the thought', send: 'Help me with a thought' }, { label: 'Something else', send: 'menu' }]),
    ] };
  }
  if (RE.breathe.test(t)) return { state, parts: [text('Let’s breathe together for a minute. Follow the circle: in as it grows, out as it shrinks. Breathing out slowly tells your body it’s safe to calm down.'), { type: 'breathe' }, chips([{ label: 'Something else', send: 'menu' }])] };
  if (RE.thought.test(t)) {
    const own = raw.match(/\bthought\s*(?::|is|that)\s*(.{6,})$/i)?.[1]?.trim();
    return { state, parts: startFlow(state, 'thought', own ? { thought: own } : {}) };
  }
  if (RE.kind.test(t)) return { state, parts: startFlow(state, 'kind') };
  if (RE.activate.test(t)) return { state, parts: startFlow(state, 'activate') };
  if (RE.worry.test(t)) {
    const about = raw.match(/\bworr(?:y|ied|ying)\s+(?:about|that)\s+(.{6,})$/i)?.[1];
    return { state, parts: startFlow(state, 'worry', about ? { worry: about.trim() } : {}) };
  }
  if (RE.lines.test(t)) {
    const trap = TRAP_NAMES.find(([, name]) => t.includes(name));
    const lines = trap ? pickSeeded(trapLineObjects(trap[0]), seedOf(t) + Date.now() % 97, 3) : linesFromText(t);
    const again = trap ? `Give me a line for ${trap[1]}` : 'Give me another line';
    return { state, parts: [text(trap ? `Here are lines that answer ${trap[1]}. Pick one you can mostly believe, and say it slowly. Tap the heart to keep it.` : 'Here are a few lines to try. Pick one you can mostly believe, and say it slowly. Tap the heart to keep it.'), { type: 'lines', lines }, chips([{ label: 'Another few', send: again }, { label: 'Something else', send: 'menu' }])] };
  }

  // 5. A thought with a likely thinking trap.
  const traps = detectTraps(raw, 2);
  if (traps.length && !RE.question.test(t)) {
    const first = traps[0];
    const ex = pickSeeded(examplesFor({ trap: first.id }), seedOf(raw), 1)[0];
    return { state, parts: [
      text(`That sounds hard. I notice this thought might be ${first.name.toLowerCase()}${traps[1] ? `, and maybe ${traps[1].name.toLowerCase()}` : ''}. Everyone’s mind falls into these traps, especially under stress.`),
      { type: 'traps', items: traps.map((x) => ({ id: x.id, name: x.name, hits: x.hits, question: TRAP_INFO[x.id].questions[0] })) },
      ex ? { type: 'example', example: ex } : null,
      chips([{ label: 'Work through it with me', send: `Help me with this thought: ${raw.slice(0, 300)}` }, { label: 'A line to answer it', send: `Give me a line for ${first.name.toLowerCase()}` }, { label: 'Something else', send: 'menu' }]),
    ].filter(Boolean) };
  }

  // 6. Questions: answer from the site's guide and the person's library.
  if (RE.question.test(t) && ctx.retrieve) {
    const found = ctx.retrieve(raw) || [];
    if (found.length) {
      const top = found[0];
      return { state, parts: [
        text(lead(top.text, 320)),
        { type: 'source', title: top.title, source: top.source, url: top.url },
        found.length > 1 ? text('You might also find these useful:') : null,
        found.length > 1 ? links(found.slice(1, 4).map((p) => ({ title: p.title, url: p.url, text: p.library ? `From your library: ${p.source}` : p.source }))) : null,
      ].filter(Boolean) };
    }
  }

  // 7. Feelings in their own words.
  const areas = interpretText(raw).areas.filter((a) => a.score > 0);
  if (areas.length) {
    const a = AREA_BY_ID[areas[0].area];
    const start = (a?.startHere || [])[0];
    return { state, parts: [
      text(AREA_REFLECT[areas[0].area] || 'Thank you for telling me.'),
      text('Would one of these help right now?'),
      chips([
        ...(areas[0].area === 'anxiety' ? [{ label: 'Calm my body', send: 'Breathe with me' }, { label: 'Sort out a worry', send: 'I keep worrying' }] : []),
        ...(areas[0].area === 'depression' ? [{ label: 'Plan one small step', send: 'I can’t get started on anything' }, { label: 'Be kinder to myself', send: 'I’m being really hard on myself' }] : []),
        { label: 'Work through a thought', send: 'Help me with a thought' },
        { label: 'A line to say to myself', send: `Give me a line about ${a?.name.toLowerCase() || 'this'}` },
      ]),
      links([start ? exLink(start) : null, a ? { title: `More about ${a.name.toLowerCase()}`, url: `#/area/${a.id}`, text: a.tagline } : null]),
    ] };
  }

  // 8. Not sure yet: reflect and offer choices.
  return { state, parts: [
    text(RE.question.test(t) ? 'I don’t have a good answer to that in my guide. You could try the search, or ask me in a different way.' : 'Thank you for telling me. I’m a simple guide, so I might not understand everything — but I can help you work through it.'),
    chips(MENU),
  ] };
}

export const STARTER_CHIPS = STARTERS;

const CHIP_SENDS = new Set([...MENU, ...STARTERS].map((c) => norm(c.send)));

/**
 * Who answers when the on-device AI is on, worked out without changing anything. Safety ('crisis') and an
 * exercise in progress ('flow') always stay with the guide, as do the guided exercises and the buttons ('guide').
 * Everything else is open conversation for the AI ('open').
 */
export function intentOf(state, input) {
  const raw = String(input || '').slice(0, 2000);
  const t = norm(raw);
  if (!t) return 'empty';
  if (detectCrisis(raw)) return 'crisis';
  if (state?.flow) return 'flow';
  if (CHIP_SENDS.has(t) || RE.menu.test(t) || (RE.greet.test(t) && t.split(' ').length <= 4) || (RE.thanks.test(t) && t.split(' ').length <= 3)) return 'guide';
  if (RE.panic.test(t) || RE.breathe.test(t) || RE.thought.test(t) || RE.lines.test(t)) return 'guide';
  return 'open';
}

/** Guided exercises worth offering under an AI reply, from what the person wrote (at most three). */
export function suggestionsFor(input) {
  const raw = String(input || '').slice(0, 2000);
  const t = norm(raw);
  const out = [];
  if (detectTraps(raw, 1).length) out.push({ label: 'Work through this thought', send: `Help me with this thought: ${raw.slice(0, 300)}` });
  if (RE.worry.test(t)) out.push({ label: 'Sort out the worry', send: 'I keep worrying' });
  if (RE.activate.test(t)) out.push({ label: 'Plan one small step', send: 'I can’t get started on anything' });
  if (RE.kind.test(t)) out.push({ label: 'Be kinder to myself', send: 'I’m being really hard on myself' });
  return out.slice(0, 3);
}
