// Self-talk helpers: a flat, searchable list of lines with stable ids, daily picks, and the switch from "I" to
// "you" (plus the person's name), which helps people step back from a stressful moment (Kross et al., 2014).
import { MOMENTS, TOPICS, EXERCISE_LINES, SECTION_LINES } from '../data/selftalk.js';
import { TRAP_INFO } from '../data/traps.js';

/** Stable short id for a line (used for favourites), based on its text. */
export function lineId(text) {
  let h = 5381;
  for (const ch of String(text)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return 'l' + h.toString(36);
}

export const MOMENT_BY_ID = Object.fromEntries(MOMENTS.map((m) => [m.id, m]));
export const TOPIC_IDS = Object.keys(TOPICS);

let ALL = null;
/** Every topic line as { id, text, topic, moment }. */
export function allLines() {
  if (ALL) return ALL;
  ALL = [];
  const seen = new Set();
  for (const [topic, t] of Object.entries(TOPICS)) {
    for (const m of MOMENTS) {
      for (const text of t.lines[m.id] || []) {
        const id = lineId(text);
        if (seen.has(id)) continue;
        seen.add(id);
        ALL.push({ id, text, topic, moment: m.id });
      }
    }
  }
  return ALL;
}

/** Every line on the site, including exercise and section lines, by id (for favourites saved from anywhere). */
let EVERY = null;
export function lineById(id) {
  if (!EVERY) {
    EVERY = new Map(allLines().map((l) => [l.id, l]));
    for (const [ex, lines] of Object.entries(EXERCISE_LINES)) lines.forEach((text) => { const i = lineId(text); if (!EVERY.has(i)) EVERY.set(i, { id: i, text, exercise: ex }); });
    for (const [sec, lines] of Object.entries(SECTION_LINES)) lines.forEach((text) => { const i = lineId(text); if (!EVERY.has(i)) EVERY.set(i, { id: i, text, section: sec }); });
    for (const [trap, t] of Object.entries(TRAP_INFO)) t.lines.forEach((text) => { const i = lineId(text); if (!EVERY.has(i)) EVERY.set(i, { id: i, text, trap }); });
  }
  return EVERY.get(id) || null;
}

export function countLines() {
  const ex = Object.values(EXERCISE_LINES).reduce((n, l) => n + l.length, 0);
  const sec = Object.values(SECTION_LINES).reduce((n, l) => n + l.length, 0);
  const trap = Object.values(TRAP_INFO).reduce((n, t) => n + t.lines.length, 0);
  return { topic: allLines().length, exercise: ex, section: sec, trap, total: allLines().length + ex + sec + trap };
}

/** Lines filtered by topic and/or moment ("all" or empty means any). */
export function linesFor({ topic = '', moment = '' } = {}) {
  return allLines().filter((l) => (!topic || topic === 'all' || l.topic === topic) && (!moment || moment === 'all' || l.moment === moment));
}

/** A number that changes once a day, so "line of the day" picks stay put until tomorrow. */
export function daySeed(date = new Date()) {
  return date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate();
}

/** Deterministic pick of n distinct items from a list, using a seed. */
export function pickSeeded(list, seed, n = 1) {
  if (!list.length) return [];
  const out = [];
  const used = new Set();
  let s = (seed >>> 0) || 1;
  while (out.length < Math.min(n, list.length)) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const i = s % list.length;
    if (used.has(i)) continue;
    used.add(i);
    out.push(list[i]);
  }
  return out;
}

/** One line for each moment for a topic (falls back to everyday lines), stable for the day. */
export function linesForArea(topic, date = new Date(), perMoment = 1) {
  const t = TOPICS[topic] ? topic : 'general';
  return MOMENTS.flatMap((m, i) => pickSeeded(linesFor({ topic: t, moment: m.id }), daySeed(date) + i * 97, perMoment));
}

/** A line for today, optionally shaped by today's check-in (low mood → kindness; high anxiety → anxiety moments). */
export function lineOfDay(date = new Date(), { mood = null, anxiety = null, topic = '' } = {}) {
  let pool;
  if (anxiety != null && anxiety >= 7) pool = linesFor({ topic: 'anxiety', moment: 'storm' }).concat(linesFor({ topic: 'anxiety', moment: 'kind' }));
  else if (mood != null && mood <= 3) pool = linesFor({ topic: 'depression', moment: 'kind' }).concat(linesFor({ topic: 'depression', moment: 'start' }));
  else if (topic && TOPICS[topic]) pool = linesFor({ topic });
  else pool = linesFor({ topic: 'general' });
  return pickSeeded(pool, daySeed(date) * 7 + 3, 1)[0] || null;
}

/** Lines for a section of the site (today, checkin, path, learn, progress, course, help). */
export function sectionLines(section, n = 1, seed = daySeed()) {
  return pickSeeded((SECTION_LINES[section] || []).map((text) => ({ id: lineId(text), text, section })), seed, n);
}

/** Lines to answer a thinking trap, as line objects. */
export function trapLineObjects(trap) {
  return (TRAP_INFO[trap]?.lines || []).map((text) => ({ id: lineId(text), text, trap }));
}

/** Lines for an exercise; falls back to its topic’s lines. */
export function exerciseLines(exId, area = '') {
  const own = (EXERCISE_LINES[exId] || []).map((text) => ({ id: lineId(text), text, exercise: exId }));
  if (own.length) return own;
  return pickSeeded(linesFor({ topic: area || 'general' }), daySeed(), 3);
}

const SWAPS = [
  [/\bI am\b/g, 'you are'],
  [/\bI was\b/g, 'you were'],
  [/\bI wasn’t\b/g, 'you weren’t'],
  [/\bI’m\b/g, 'you’re'],
  [/\bI’ve\b/g, 'you’ve'],
  [/\bI’ll\b/g, 'you’ll'],
  [/\bI’d\b/g, 'you’d'],
  [/\bmyself\b/gi, 'yourself'],
  [/\bmine\b/gi, 'yours'],
  [/\bmy\b/gi, 'your'],
  [/\bme\b/gi, 'you'],
  [/\bI\b/g, 'you'],
];

const cleanName = (name) => String(name || '').replace(/[<>{}[\]\\/"“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);

/** "I can do this" → "You can do this" or, with a name, "Sam, you can do this". */
export function toYou(text, name = '') {
  let s = String(text);
  for (const [re, rep] of SWAPS) s = s.replace(re, rep);
  s = s.replace(/(^|[.!?]\s+)([a-z])/g, (m, pre, c) => pre + c.toUpperCase());
  const n = cleanName(name);
  if (!n) return s;
  const lowered = /^[A-Z][a-z’']/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
  return `${n}, ${lowered}`;
}

/** The text to show, given the person's settings. */
export function voice(text, settings = {}) {
  return settings.useName ? toYou(text, settings.name) : text;
}

export const DEFAULT_SELFTALK = { favs: [], name: '', useName: false };
