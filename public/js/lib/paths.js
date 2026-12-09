// Paths: the recommended journey, one level at a time.
// Pure functions (no DOM, no network) — unit-tested in Node.
//
//  nextQuestion(answers)          which question "Find my path" asks next (adaptive)
//  interpretText(text)            on-device reading of "how I'm feeling" in your own words
//  recommendPaths(answers)        the recommended path, with reasons, support advice and alternatives
//  buildPath(spec)                the levels of a path (gentle, quick start, CBT course or programme)
//  pathProgress / autoAdvance     where the user is, and levels completed automatically from saved work
import { QUESTIONS, LEXICON, LOW_ENERGY, CRISIS_PATTERNS, TINY_STEP, PROGRAM_FOR, CHECKIN_FOR, AREA_LABEL } from '../data/pathfinder.js';
import { AREA_BY_ID } from '../data/areas.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { ASSESSMENT_BY_ID } from '../data/assessments.js';
import { PROGRAM_BY_ID } from '../data/programs.js';
import { COURSE_BY_ID, SESSION_COUNT } from '../data/courses.js';
import { sessionPlan } from './therapy.js';
import { dayTarget } from './coach.js';
import { stem } from './stemmer.js';

const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'");
const isArea = (id) => !!AREA_BY_ID[id];
const exTitle = (id) => EXERCISE_BY_ID[id]?.title || id;

/* ---------------------------------------------------------------- understanding free text */

export const detectCrisis = (text) => CRISIS_PATTERNS.some((re) => re.test(norm(text)));

function matches(list, text, stems) {
  const found = [], seen = new Set();
  for (const p of list.phrases || []) if (text.includes(p)) found.push(p);
  for (const w of list.words || []) { const st = stem(w); if (stems.has(st) && !seen.has(st)) { seen.add(st); found.push(w); } }
  return [...new Set(found)];
}

/** Reads a short description of how someone feels. Returns detected areas (with the words that matched), energy and crisis signals. */
export function interpretText(text) {
  const t = norm(text);
  const stems = new Set((t.match(/[a-z]+(?:'[a-z]+)?/g) || []).map((w) => stem(w.replace(/'/g, ''))));
  const areas = Object.entries(LEXICON).map(([area, list]) => { const words = matches(list, t, stems); return { area, words, score: words.length }; })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const energyWords = matches(LOW_ENERGY, t, stems);
  return { crisis: detectCrisis(text), areas, lowEnergy: energyWords.length > 0, energyWords, empty: !t.trim() };
}

/* ---------------------------------------------------------------- the adaptive questions */

/** A numeric answer, or null when skipped/unknown. */
const num = (v) => (v === null || v === undefined || v === '' || v === 'skip' || Number.isNaN(Number(v)) ? null : Number(v));
export const phq2 = (a) => { const x = num(a.phq2a), y = num(a.phq2b); return x == null || y == null ? null : x + y; };
export const gad2 = (a) => { const x = num(a.gad2a), y = num(a.gad2b); return x == null || y == null ? null : x + y; };
const realConcerns = (a) => (a.concerns || []).filter(isArea);

/** The area to work on first. */
export function mainArea(a) {
  const real = realConcerns(a);
  if (a.main && isArea(a.main)) return a.main;
  if (real.length) return real[0];
  const p = phq2(a), g = gad2(a);
  if ((p ?? 0) >= 3 || (g ?? 0) >= 3) return (p ?? 0) >= (g ?? 0) ? 'depression' : 'anxiety';
  return 'wellbeing';
}

/** Which question to ask next, or 'crisis' (stop and support), or null when there is enough to recommend a path. */
export function nextQuestion(a = {}) {
  if (a.feeling == null) return 'feeling';
  if (a.safety == null && Number(a.feeling) <= 2) return 'safety';
  if ((a.safety === 'unsafe' || a.safety === 'unsure' || a.crisisText) && !a.safetyAck) return 'crisis';
  if (!a.concerns || !a.concerns.length) return 'concerns';
  const real = realConcerns(a);
  if (real.length > 1 && !a.main) return 'main';
  const unsure = a.concerns.includes('unsure') && !real.length;
  const main = real.length ? (a.main || real[0]) : null;
  const askPHQ = main === 'depression' || unsure || (!main && Number(a.feeling) <= 2);
  const askGAD = main === 'anxiety' || unsure;
  if (askPHQ && a.phq2a == null) return 'phq2a';
  if (askPHQ && a.phq2b == null) return 'phq2b';
  if (a.safety == null && (phq2(a) ?? 0) >= 3) return 'safety';
  if ((a.safety === 'unsafe' || a.safety === 'unsure') && !a.safetyAck) return 'crisis';
  if (askGAD && a.gad2a == null) return 'gad2a';
  if (askGAD && a.gad2b == null) return 'gad2b';
  if (a.impact == null && mainArea(a) !== 'wellbeing') return 'impact';
  if (a.time == null) return 'time';
  if (a.style == null) return 'style';
  return null;
}

/** Rough count of questions for the progress indicator. */
export function questionsEstimate(a = {}) {
  let n = 5; // feeling, concerns, impact, time, style
  if (Number(a.feeling) <= 2) n += 1;
  if (realConcerns(a).length > 1) n += 1;
  const main = mainArea(a);
  if (main === 'depression' || main === 'anxiety') n += 2;
  if ((a.concerns || []).includes('unsure')) n += 4;
  return n;
}

/* ---------------------------------------------------------------- recommending a path */

const spec = (kind, area) => (kind === 'program' ? { kind, area, programId: PROGRAM_FOR[area], id: `program:${PROGRAM_FOR[area]}` } : { kind, area, id: `${kind}:${area}` });

/** The recommended path, the reasons for it, any advice to get support alongside, and up to three alternatives. */
export function recommendPaths(a = {}) {
  const area = mainArea(a);
  const p = phq2(a), g = gad2(a);
  const impact = num(a.impact);
  const struggling = Number(a.feeling) === 1 || !!a.safetyAck || a.time === 'tiny' || a.style === 'tiny' || (!!a.lowEnergy && a.time !== 'long');
  const clinical = (p ?? 0) >= 3 || (g ?? 0) >= 3 || (impact ?? 0) >= 2;
  const wantsCourse = a.style === 'course' || (a.time === 'long' && clinical);
  const kind = struggling ? 'gentle' : wantsCourse && area !== 'wellbeing' ? 'course' : 'quick';

  const reasons = [];
  if (Number(a.feeling) === 1 || a.safetyAck) reasons.push({ text: 'You told me things are really hard right now, so every level is a tiny, doable step — no big tasks.', refs: ['rock2014'] });
  else if (a.time === 'tiny') reasons.push({ text: 'You have about 2–5 minutes most days, so each level fits into that.', refs: ['lally2010'] });
  if (p != null) reasons.push({ text: `Your two mood answers add up to ${p} of 6${p >= 3 ? ' — 3 or more is the usual sign that low mood is worth working on.' : ' — below the usual cut-off of 3.'}`, refs: ['kroenke2003'] });
  if (g != null) reasons.push({ text: `Your two anxiety answers add up to ${g} of 6${g >= 3 ? ' — 3 or more is the usual sign that anxiety is worth working on.' : ' — below the usual cut-off of 3.'}`, refs: ['kroenke2007'] });
  if (a.style === 'course') reasons.push({ text: 'You’d like structure, so this follows the shape of CBT with a therapist: an assessment, your own CBT map, weekly sessions and a staying-well plan.', refs: ['swift2018', 'nice-ng222'] });
  else if (a.style === 'practice' && kind === 'quick') reasons.push({ text: 'You prefer clear exercises, so the path moves quickly to the two best-supported skills for this.', refs: ['swift2018'] });
  else if (a.style === 'learn') reasons.push({ text: 'You like to understand things first, so the path starts by explaining how the problem works.', refs: ['swift2018'] });
  else if (a.style === 'tiny' && Number(a.feeling) !== 1) reasons.push({ text: 'You asked for tiny steps, one at a time.', refs: ['swift2018'] });
  if (impact != null && impact >= 2 && kind !== 'course') reasons.push({ text: 'It’s getting in the way of daily life quite a lot — when you’re ready, the 8-session CBT course goes deeper.', refs: ['nice-ng222'] });
  if (area === 'wellbeing') reasons.push({ text: 'You didn’t name one problem, so this builds the core CBT skills that help almost everyone.', refs: ['hofmann2012'] });

  const support = (p ?? 0) >= 5 || (g ?? 0) >= 5 || impact === 3
    ? { title: 'Consider support alongside this path', text: 'Your answers suggest this is weighing on you a lot. Self-help works better with someone alongside — your doctor, a therapist or someone you trust. If you ever feel unsafe, use Get help now.', refs: ['gellatly2007', 'karyotaki2021'] }
    : null;

  const altKinds = ['gentle', 'quick', 'course'].filter((k) => k !== kind && !(k === 'course' && area === 'wellbeing'));
  const alternatives = altKinds.map((k) => spec(k, area));
  alternatives.push(spec('program', area));
  const second = realConcerns(a).find((c) => c !== area);
  if (second) alternatives.push(spec(struggling ? 'gentle' : 'quick', second));
  return { area, primary: spec(kind, area), alternatives: alternatives.slice(0, 4), reasons, support, scores: { phq2: p, gad2: g, impact } };
}

/* ---------------------------------------------------------------- building a path */

const L = (title, o) => ({ title, refs: [], ...o });

function gentlePath(area) {
  const tiny = TINY_STEP[area] || TINY_STEP.wellbeing;
  const t = EXERCISE_BY_ID[tiny];
  return {
    title: area === 'wellbeing' ? 'Gentle start' : `Gentle start: ${AREA_LABEL[area]}`,
    summary: 'Six tiny steps for when everything feels like a lot. Each one takes about 5 minutes or less.',
    levels: [
      L('Pause and breathe', { href: '#/exercise/paced-breathing?tab=do&from=path', minutes: 3, check: { ex: 'paced-breathing' }, why: 'Slow breathing settles your body first, so the next steps feel easier.', refs: ['zaccaro2018'] }),
      L('The CBT idea, in 3 minutes', { href: '#/learn?s=idea', minutes: 3, check: { manual: true }, why: 'How thoughts, feelings, body and actions feed each other — the map for everything that follows.', refs: ['hofmann2012'] }),
      L(`One small step: ${t.title}`, { href: `#/exercise/${tiny}?tab=do&from=path`, minutes: Math.min(t.minutes, 10), check: { ex: tiny }, why: t.tagline, refs: (t.refs || []).slice(0, 1) }),
      L('Notice how you are', { href: '#/mood', minutes: 1, check: { mood: true }, why: 'A 10-second mood log shows you, over time, what actually helps.', refs: ['harkin2016'] }),
      L('Be kind to yourself', { href: '#/exercise/self-compassion-break?tab=do&from=path', minutes: 5, check: { ex: 'self-compassion-break' }, why: 'A kinder inner voice makes it easier to keep going after a hard day.', refs: ['ferrari2019'] }),
      L('Choose your next step', { href: '#/path', minutes: 2, check: { manual: true }, why: 'You have a foundation. When you’re ready, pick a path with a little more structure.', refs: [] }),
    ],
  };
}

function quickPath(area) {
  const prog = PROGRAM_BY_ID[PROGRAM_FOR[area]];
  const ck = ASSESSMENT_BY_ID[CHECKIN_FOR[area]];
  if (area === 'wellbeing') {
    return {
      title: 'Quick start: feeling better overall', summary: 'Six levels that build the core CBT skills, about 10 minutes each, leading into the 28-day CBT Foundations programme.',
      levels: [
        L('The CBT idea, in 3 minutes', { href: '#/learn?s=idea', minutes: 3, check: { manual: true }, why: 'How thoughts, feelings, body and actions feed each other.', refs: ['hofmann2012'] }),
        L('Measure where you’re starting', { href: `#/check-in/${ck.id}`, minutes: ck.minutes, check: { checkin: ck.id }, why: 'A 1-minute wellbeing check now lets you see real change later.', refs: ['lambert2018'] }),
        L(`First skill: ${exTitle('three-good-things')}`, { href: '#/exercise/three-good-things?tab=do&from=path', minutes: 5, check: { ex: 'three-good-things' }, why: EXERCISE_BY_ID['three-good-things'].tagline, refs: ['seligman2005'] }),
        L(`Second skill: ${exTitle('activity-scheduling')}`, { href: '#/exercise/activity-scheduling?tab=do&from=path', minutes: 10, check: { ex: 'activity-scheduling' }, why: EXERCISE_BY_ID['activity-scheduling'].tagline, refs: ['cuijpers2007ba'] }),
        L('Practise three times', { href: '#/exercise/three-good-things?tab=do&from=path', minutes: 10, check: { practice: ['three-good-things', 'activity-scheduling'], count: 3 }, why: 'Skills grow with repetition; more practice goes with better results.', refs: ['mausbach2010'] }),
        L(`Keep going: ${prog.name} (${prog.days} days)`, { href: `#/programs/${prog.id}`, minutes: 2, check: { program: prog.id }, why: 'A day-by-day programme keeps the momentum going.', refs: prog.refs.slice(0, 1) }),
      ],
    };
  }
  const a = AREA_BY_ID[area];
  const [s1, s2] = a.startHere;
  return {
    title: `Quick start: ${AREA_LABEL[area]}`,
    summary: `Six levels, about 10 minutes each: understand ${AREA_LABEL[area]}, measure where you’re starting, learn the two best-supported skills and practise them — then a ${prog.days}-day programme.`,
    levels: [
      L(`Understand ${AREA_LABEL[area]}`, { href: `#/area/${area}`, minutes: 5, check: { manual: true }, why: 'Knowing how the problem works — in plain words — is the first step in CBT.', refs: a.definitionRef ? [a.definitionRef] : ['hofmann2012'] }),
      L('Measure where you’re starting', { href: `#/check-in/${ck.id}`, minutes: ck.minutes, check: { checkin: ck.id }, why: 'A short questionnaire now lets you see real change later.', refs: ['lambert2018'] }),
      L(`First skill: ${exTitle(s1)}`, { href: `#/exercise/${s1}?tab=do&from=path`, minutes: EXERCISE_BY_ID[s1].minutes, check: { ex: s1 }, why: EXERCISE_BY_ID[s1].tagline, refs: (EXERCISE_BY_ID[s1].refs || []).slice(0, 1) }),
      L(`Second skill: ${exTitle(s2)}`, { href: `#/exercise/${s2}?tab=do&from=path`, minutes: EXERCISE_BY_ID[s2].minutes, check: { ex: s2 }, why: EXERCISE_BY_ID[s2].tagline, refs: (EXERCISE_BY_ID[s2].refs || []).slice(0, 1) }),
      L('Practise three times', { href: `#/exercise/${s1}?tab=do&from=path`, minutes: 10, check: { practice: [s1, s2], count: 3 }, why: 'Skills grow with repetition; more practice between sessions goes with better results.', refs: ['mausbach2010'] }),
      L(`Keep going: ${prog.name} (${prog.days} days)`, { href: `#/programs/${prog.id}`, minutes: 2, check: { program: prog.id }, why: 'A day-by-day programme keeps the momentum going.', refs: prog.refs.slice(0, 1) }),
    ],
  };
}

function coursePath(area) {
  const c = COURSE_BY_ID[area];
  if (!c) return null;
  return {
    title: `CBT course: ${c.name}`, summary: `${SESSION_COUNT} weekly sessions structured like CBT with a therapist: assessment, your CBT map, five skills and a staying-well plan.`,
    levels: Array.from({ length: SESSION_COUNT }, (_, i) => { const pl = sessionPlan(area, i + 1); return L(`Session ${i + 1}: ${pl.title}`, { href: '#/course/session', minutes: pl.minutes, check: { course: i + 1 }, why: pl.aim, refs: pl.refs.slice(0, 1) }); }),
  };
}

function programPath(programId) {
  const p = PROGRAM_BY_ID[programId];
  if (!p) return null;
  return {
    title: `${p.name} programme`, summary: p.summary,
    levels: p.plan.map((d, i) => { const t = dayTarget(d); return L(`Day ${i + 1}: ${d.title}`, { href: t.href, minutes: t.minutes, check: { programDay: i }, why: d.lesson, refs: [] }); }),
  };
}

/** The levels of a path. spec: { kind: 'gentle'|'quick'|'course'|'program', area, programId? } */
export function buildPath(s) {
  if (!s) return null;
  const built = s.kind === 'gentle' ? gentlePath(s.area) : s.kind === 'quick' ? quickPath(s.area) : s.kind === 'course' ? coursePath(s.area) : s.kind === 'program' ? programPath(s.programId) : null;
  if (!built) return null;
  return { ...built, id: s.id, kind: s.kind, area: s.area, spec: s, minutesPerDay: s.kind === 'gentle' ? 5 : s.kind === 'course' ? 25 : 10 };
}

/* ---------------------------------------------------------------- progress */

/**
 * Where the user is on their path.
 * ext: { courseState, programState } so course and programme paths follow their own progress.
 */
export function pathProgress(state, records = [], now = new Date(), ext = {}) {
  const path = state && buildPath(state.spec);
  if (!path) return null;
  const done = { ...(state.done || {}) };
  if (path.kind === 'course' && ext.courseState?.id === path.area) {
    path.levels.forEach((l, i) => { const s = ext.courseState.sessions?.[l.check.course]; if (s) done[i] = s.at; });
  }
  if (path.kind === 'program' && ext.programState?.id === state.spec.programId) {
    path.levels.forEach((l, i) => { const d = ext.programState.done?.[i]; if (d) done[i] = d; });
  }
  let current = path.levels.findIndex((_, i) => !done[i]);
  if (current < 0) current = path.levels.length;
  const completed = path.levels.filter((_, i) => done[i]).length;
  const finished = completed >= path.levels.length;
  return { path, done, current: Math.min(current, path.levels.length - 1), level: finished ? null : path.levels[current], completed, total: path.levels.length, finished, percent: Math.round((completed / path.levels.length) * 100), startedAt: state.startedAt };
}

function satisfied(check, records, since, ext) {
  const s = since || '';
  if (check.ex) return records.some((r) => r.kind === 'exercise' && r.type === check.ex && r.createdAt >= s);
  if (check.checkin) return records.some((r) => r.kind === 'assessment' && r.type === check.checkin && r.createdAt >= s);
  if (check.mood) return records.some((r) => r.kind === 'mood' && r.createdAt >= s);
  if (check.practice) return records.filter((r) => r.kind === 'exercise' && check.practice.includes(r.type) && r.createdAt >= s).length >= (check.count || 3);
  if (check.program) return ext.programState?.id === check.program;
  return false;
}

/** Marks levels done when the saved work shows they are; returns { state, newlyDone: [indexes] } or null when nothing changed. */
export function autoAdvance(state, records = [], now = new Date(), ext = {}) {
  const path = state && buildPath(state.spec);
  if (!path || path.kind === 'course' || path.kind === 'program') return null;
  const done = { ...(state.done || {}) };
  const newlyDone = [];
  for (let i = 0; i < path.levels.length; i++) {
    if (done[i]) continue;
    if (satisfied(path.levels[i].check, records, state.startedAt, ext)) { done[i] = now.toISOString(); newlyDone.push(i); } else break;
  }
  return newlyDone.length ? { state: { ...state, done }, newlyDone } : null;
}

/** Mark a level as done by hand (reading levels, or "I've done this"). */
export const markLevelDone = (state, i, now = new Date()) => ({ ...state, done: { ...(state.done || {}), [i]: now.toISOString() } });

/** The route part of a hash, e.g. "#/exercise/x?tab=do" → "/exercise/x". */
export const routeOf = (hash) => String(hash || '').replace(/^#/, '').split('?')[0] || '/';

/** Index of the level whose page is the given route (current level preferred), or -1. */
export function levelForRoute(prog, hash) {
  if (!prog) return -1;
  const r = routeOf(hash);
  if (prog.level && routeOf(prog.level.href) === r) return prog.current;
  return prog.path.levels.findIndex((l) => routeOf(l.href) === r);
}

/** A new path state. */
export const newPathState = (s, profile = null, now = new Date()) => ({ spec: s, startedAt: now.toISOString(), done: {}, profile });

export { QUESTIONS };
