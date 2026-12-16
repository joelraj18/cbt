import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THINKING_TRAPS, TRAP_QUIZ } from '../public/js/data/learn.js';
import { TRAP_INFO, LIFE, NEAR } from '../public/js/data/traps.js';
import { detectTraps, allExamples, examplesFor, practiceQuestion, TRAP_IDS } from '../public/js/lib/traps.js';
import { toYou, lineById, lineId, countLines } from '../public/js/lib/selftalk.js';
import { AREAS } from '../public/js/data/areas.js';

const LIFE_IDS = new Set(LIFE.map(([k]) => k));
const AREA_IDS = new Set(AREAS.map((a) => a.id));

test('every thinking trap has the full set: names, why, questions, signs, 36 examples and 8 lines', () => {
  assert.equal(Object.keys(TRAP_INFO).length, THINKING_TRAPS.length);
  for (const t of THINKING_TRAPS) {
    const i = TRAP_INFO[t.id];
    assert.ok(i, t.id);
    assert.ok(i.aka.length >= 1 && i.why.length > 40, t.id);
    assert.ok(i.questions.length >= 4, t.id);
    assert.ok(i.signs.length >= 2, t.id);
    assert.ok(i.cue instanceof RegExp && i.cue.flags.includes('g'), t.id);
    assert.ok(i.examples.length >= 36, `${t.id}: ${i.examples.length} examples`);
    assert.ok(i.lines.length >= 8, t.id);
  }
  assert.ok(allExamples().length >= 504);
});

test('examples are complete, varied and written consistently', () => {
  const thoughts = new Set();
  const situations = new Set();
  for (const e of allExamples()) {
    assert.ok(LIFE_IDS.has(e.life), `life ${e.life}`);
    assert.ok(!e.topic || AREA_IDS.has(e.topic), `topic ${e.topic}`);
    for (const k of ['situation', 'thought', 'balanced']) {
      assert.ok(typeof e[k] === 'string' && e[k].length > 8, `${e.key} ${k}`);
      assert.match(e[k], /[.?!]$/, `${e.key} ${k} ends with punctuation`);
      assert.ok(!/['"]/.test(e[k]), `${e.key} ${k}: use typographic apostrophes and quotes`);
    }
    assert.ok(!thoughts.has(e.thought), `duplicate thought: ${e.thought}`);
    thoughts.add(e.thought);
    const s = e.situation.toLowerCase();
    assert.ok(!situations.has(s), `duplicate situation: ${e.situation}`);
    situations.add(s);
  }
  // Each trap has at least 3 examples from every part of life, so the life filter is never thin.
  for (const id of TRAP_IDS) {
    for (const life of LIFE_IDS) {
      const n = examplesFor({ trap: id }).filter((e) => e.life === life).length;
      assert.ok(n >= 3, `${id} has ${n} ${life} examples`);
    }
  }
  // Every topic on the site has a good spread of trap examples to show on its page.
  for (const a of AREAS) assert.ok(examplesFor({ topic: a.id }).length >= 15, a.id);
});

test('trap lines follow the self-talk rules and can be saved', () => {
  for (const [id, i] of Object.entries(TRAP_INFO)) {
    for (const s of i.lines) {
      assert.ok(s.length <= 120 && /[.?!]$/.test(s) && !/["“”']/.test(s), `${id}: ${s}`);
      assert.ok(!/\b([Ll]et me|[Aa]m I|[Ww]as I)\b/.test(s), `${id}: ${s}`);
      const y = toYou(s);
      assert.ok(!/\b(I|I’m|I’ve|I’ll|I’d|me|my|mine|myself)\b/.test(y), `${s} → ${y}`);
      assert.equal(lineById(lineId(s))?.text, s);
    }
  }
  assert.equal(countLines().trap, Object.values(TRAP_INFO).reduce((n, i) => n + i.lines.length, 0));
});

test('the thought checker spots common traps and stays quiet on neutral sentences', () => {
  const cases = [
    ['I always mess everything up and nobody likes me.', 'overgeneralising'],
    ['They must think I’m annoying.', 'mind-reading'],
    ['If it isn’t perfect, it’s a total failure, so there’s no point.', 'all-or-nothing'],
    ['What if I faint? It would be a disaster.', 'catastrophising'],
    ['I feel stupid, so I must be stupid.', 'emotional-reasoning'],
    ['I should be able to cope with this on my own.', 'shoulds'],
    ['I’m such a loser.', 'labelling'],
    ['It’s all my fault the trip went wrong.', 'personalising'],
    ['They only said that to be nice.', 'discounting'],
    ['All I can think about is the one bad comment.', 'mental-filter'],
    ['I’ll never pass this exam.', 'fortune-telling'],
    ['That typo was unforgivable.', 'magnifying'],
    ['Everyone else has their life sorted except me.', 'comparing'],
    ['Just this once won’t hurt, I deserve it.', 'permission'],
  ];
  for (const [text, id] of cases) {
    const found = detectTraps(text).map((t) => t.id);
    assert.ok(found.includes(id), `${text} → ${found.join(', ')}`);
  }
  assert.equal(detectTraps('I so must be getting tired').some((t) => t.id === 'shoulds'), false);
  for (const text of ['I went to the shop and bought bread.', 'We had a nice walk in the park today.', 'The meeting is at 3pm on Tuesday.', '']) {
    assert.deepEqual(detectTraps(text), [], text);
  }
  // Every example’s trapped thought is about meaning; most also contain a tell-tale phrase.
  const hits = allExamples().filter((e) => detectTraps(e.thought, 14).some((t) => t.id === e.trap)).length;
  assert.ok(hits / allExamples().length >= 0.8, `cues match ${hits} of ${allExamples().length} examples`);
});

test('Spot the trap is fair: no thought also reads as a trap the quiz could offer as a wrong answer', () => {
  // The quiz never offers a near-twin as a wrong answer, so only traps that are
  // neither the answer nor its near-twin count against an example.
  const unfair = [];
  for (const e of allExamples()) {
    const near = NEAR[e.trap] || new Set();
    for (const t of detectTraps(e.thought, 14)) {
      if (t.id !== e.trap && !near.has(t.id)) unfair.push(`${e.key} also reads as ${t.id}: ${e.thought}`);
    }
  }
  assert.deepEqual(unfair, []);
});

test('practice questions have four distinct options, the right answer, and no near-twins', () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 300; k++) {
    const q = practiceQuestion(rand);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    for (const o of q.options) if (o !== q.answer) assert.ok(!(NEAR[q.answer] || new Set()).has(o), `${q.answer} vs ${o}`);
  }
  const seen = new Set(allExamples().slice(0, -1).map((e) => e.key));
  assert.equal(practiceQuestion(Math.random, seen).example.key, allExamples().at(-1).key);
});

test('the quiz covers every trap', () => {
  const answers = new Set(TRAP_QUIZ.map((q) => q.answer));
  for (const t of THINKING_TRAPS) assert.ok(answers.has(t.id), t.id);
});
