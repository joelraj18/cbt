// Thinking traps: spotting likely traps in a sentence, practice questions and the trap lines.
// Pure functions (no DOM) — unit-tested in Node and used by the Traps page and the chat guide.
import { THINKING_TRAPS } from '../data/learn.js';
import { TRAP_INFO, NEAR, LIFE_NAME } from '../data/traps.js';

export const TRAP_BY_ID = Object.fromEntries(THINKING_TRAPS.map((t) => [t.id, t]));
export const TRAP_IDS = THINKING_TRAPS.map((t) => t.id);

const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ');

/**
 * Which thinking traps a thought might contain, strongest first: [{ id, name, hits: ['always', …] }].
 * Word cues are only hints — a trap is about meaning, not words — so the result is phrased as "might be".
 */
export function detectTraps(text, max = 3) {
  const t = norm(text);
  if (!t.trim()) return [];
  const out = [];
  for (const trap of THINKING_TRAPS) {
    const re = TRAP_INFO[trap.id]?.cue;
    if (!re) continue;
    const hits = [...new Set([...t.matchAll(re)].map((m) => m[0].trim()))];
    // Longer, more specific phrases ("i'll never") count for more than single words ("never").
    if (hits.length) out.push({ id: trap.id, name: trap.name, hits, score: hits.reduce((n, h) => n + h.length, 0) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max);
}

/** Every example, flattened, with its trap id and a stable index. */
let ALL = null;
export function allExamples() {
  if (ALL) return ALL;
  ALL = TRAP_IDS.flatMap((id) => (TRAP_INFO[id]?.examples || []).map((e, i) => ({ ...e, trap: id, key: `${id}:${i}` })));
  return ALL;
}

/** Examples filtered by trap, life area and/or site topic. */
export function examplesFor({ trap = '', life = '', topic = '' } = {}) {
  return allExamples().filter((e) => (!trap || e.trap === trap) && (!life || e.life === life) && (!topic || e.topic === topic));
}

/** Lines to say to yourself for a trap. */
export function trapLines(id) {
  return (TRAP_INFO[id]?.lines || []);
}

/** A practice question: a thought, the right trap and three options that aren't near-twins of it. */
export function practiceQuestion(rand = Math.random, exclude = new Set()) {
  const pool = allExamples().filter((e) => !exclude.has(e.key));
  const ex = (pool.length ? pool : allExamples())[Math.floor(rand() * (pool.length || allExamples().length))];
  const near = NEAR[ex.trap] || new Set();
  const others = TRAP_IDS.filter((id) => id !== ex.trap && !near.has(id));
  const picks = [];
  while (picks.length < 3 && others.length) picks.push(others.splice(Math.floor(rand() * others.length), 1)[0]);
  const options = [ex.trap, ...picks];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return { example: ex, answer: ex.trap, options, near: [...near] };
}

export const lifeName = (k) => LIFE_NAME[k] || '';
