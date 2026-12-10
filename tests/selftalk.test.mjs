import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOMENTS, TOPICS, EXERCISE_LINES, SECTION_LINES, SELF_TALK_REFS } from '../public/js/data/selftalk.js';
import { allLines, linesFor, lineId, lineById, toYou, voice, linesForArea, lineOfDay, pickSeeded, countLines, exerciseLines, sectionLines } from '../public/js/lib/selftalk.js';
import { EXERCISES } from '../public/js/data/exercises/index.js';
import { AREAS } from '../public/js/data/areas.js';
import { research } from '../public/js/data/research.js';

const every = () => [...Object.values(TOPICS).flatMap((t) => Object.values(t.lines).flat()), ...Object.values(EXERCISE_LINES).flat(), ...Object.values(SECTION_LINES).flat()];

test('every topic has lines for every moment, and every area is a topic', () => {
  for (const a of AREAS) assert.ok(TOPICS[a.id], `topic for ${a.id}`);
  assert.ok(TOPICS.general);
  for (const [id, t] of Object.entries(TOPICS)) for (const m of MOMENTS) assert.ok((t.lines[m.id] || []).length >= 8, `${id}/${m.id}`);
});

test('every exercise has its own lines', () => {
  for (const e of EXERCISES) assert.ok((EXERCISE_LINES[e.id] || []).length >= 3, e.id);
  for (const id of Object.keys(EXERCISE_LINES)) assert.ok(EXERCISES.some((e) => e.id === id), `unknown exercise ${id}`);
});

test('there are hundreds of lines, with no duplicates inside a topic', () => {
  const c = countLines();
  assert.ok(c.total >= 550, `total ${c.total}`);
  for (const [id, t] of Object.entries(TOPICS)) {
    const flat = Object.values(t.lines).flat();
    assert.equal(new Set(flat).size, flat.length, `duplicates in ${id}`);
  }
});

test('lines are short, believable and easy to convert', () => {
  for (const s of every()) {
    assert.ok(s.length <= 120, `too long: ${s}`);
    assert.ok(!/["“”]/.test(s), `no quotation marks: ${s}`);
    assert.ok(!/\b([Ll]et me|[Aa]m I|[Ww]as I)\b/.test(s), `hard to convert: ${s}`);
    assert.ok(!/'/.test(s), `use typographic apostrophes: ${s}`);
    assert.ok(!/\b(always will|never fail|perfect person|nothing can stop me|everything will be fine)\b/i.test(s), `over-the-top: ${s}`);
    assert.match(s, /[.?!]$/, `ends with punctuation: ${s}`);
  }
});

test('switching to "you" leaves no first-person words', () => {
  for (const s of every()) {
    const y = toYou(s);
    assert.ok(!/\b(I|I’m|I’ve|I’ll|I’d|me|my|mine|myself)\b/.test(y), `${s} → ${y}`);
    assert.match(y, /^[A-Z0-9]/, `capitalised: ${y}`);
  }
  assert.equal(toYou('I can feel anxious and still do it.'), 'You can feel anxious and still do it.');
  assert.equal(toYou('I was doing my best with what I knew at the time.'), 'You were doing your best with what you knew at the time.');
  assert.equal(toYou('My feet on the floor, my hands on something solid. I’m here.'), 'Your feet on the floor, your hands on something solid. You’re here.');
  assert.equal(toYou('Future me will be glad I started now.'), 'Future you will be glad you started now.');
  assert.equal(toYou('I can feel anxious and still do it.', 'Sam'), 'Sam, you can feel anxious and still do it.');
  assert.equal(toYou('Stop. Take a breath.', '<b>Sam</b>'), 'bSamb, stop. Take a breath.');
  assert.equal(voice('I can do this.', { useName: false, name: 'Sam' }), 'I can do this.');
  assert.equal(voice('I can do this.', { useName: true, name: '' }), 'You can do this.');
});

test('ids are stable and favourites from any page can be found again', () => {
  assert.equal(lineId('I can do this.'), lineId('I can do this.'));
  assert.notEqual(lineId('I can do this.'), lineId('I can do that.'));
  const ids = allLines().map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(ids[0], /^l[0-9a-z]{1,12}$/);
  const exLine = EXERCISE_LINES['thought-record'][0];
  assert.equal(lineById(lineId(exLine)).text, exLine);
  assert.equal(lineById(lineId(SECTION_LINES.help[0])).text, SECTION_LINES.help[0]);
  assert.equal(lineById('lnope'), null);
});

test('filters, daily picks and fallbacks', () => {
  assert.equal(linesFor({ topic: 'anxiety', moment: 'storm' }).length, TOPICS.anxiety.lines.storm.length);
  assert.ok(linesFor({}).length === allLines().length);
  const d = new Date(2026, 11, 9);
  assert.deepEqual(linesForArea('anxiety', d), linesForArea('anxiety', d));
  assert.equal(linesForArea('anxiety', d).length, MOMENTS.length);
  assert.equal(linesForArea('wellbeing', d)[0].topic, 'general');
  assert.equal(lineOfDay(d, { anxiety: 9 }).topic, 'anxiety');
  assert.equal(lineOfDay(d, { mood: 2 }).topic, 'depression');
  assert.equal(lineOfDay(d).topic, 'general');
  assert.equal(pickSeeded([1, 2, 3], 42, 3).length, 3);
  assert.equal(new Set(pickSeeded([1, 2, 3, 4, 5], 7, 5)).size, 5);
  assert.deepEqual(pickSeeded([], 1, 2), []);
  assert.equal(exerciseLines('grounding').length, 3);
  assert.equal(exerciseLines('nope', 'anxiety').length, 3);
  assert.equal(sectionLines('help', 2).length, 2);
});

test('the self-talk advice is backed by verified references', () => {
  const ids = new Set(research.map((r) => r.id));
  for (const r of SELF_TALK_REFS) assert.ok(ids.has(r), r);
});

test('saved lines survive a backup round-trip; crafted values are cleaned', async () => {
  const { sanitizeBackup } = await import('../public/js/lib/sanitize.js');
  const base = { app: 'cbt-toolkit', format: 1, records: [] };
  const id = lineId(TOPICS.anxiety.lines.storm[0]);
  const good = { favs: [id, id, 'l2'], name: 'Sam', useName: true };
  const { data } = sanitizeBackup({ ...base, kv: [{ key: 'selftalk', value: good }] });
  assert.deepEqual(data.kv[0].value, { favs: [id, 'l2'], name: 'Sam', useName: true });
  const bad = { favs: ['<script>', 42, 'x'.repeat(40), 'L1'], name: '<img src=x onerror=alert(1)>' + 'a'.repeat(50), useName: 'yes', extra: 1 };
  const v = sanitizeBackup({ ...base, kv: [{ key: 'selftalk', value: bad }] }).data.kv[0].value;
  assert.deepEqual(v.favs, []);
  assert.ok(!/[<>]/.test(v.name) && v.name.length <= 30);
  assert.equal(v.useName, false);
  assert.equal(v.extra, undefined);
});
