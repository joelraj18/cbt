// 2-minute reads and 2-minute exercises: counts, shape, links, citations, timings and house style.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READS, READ_BY_ID, readsForTopic } from '../public/js/data/reads/index.js';
import { QUICK, QUICK_BY_ID, quickForTopic, quickSeconds } from '../public/js/data/quick/index.js';
import { EXERCISE_BY_ID } from '../public/js/data/exercises/index.js';
import { research } from '../public/js/data/research.js';
import { TOPICS } from '../public/js/data/selftalk.js';
import { buildIndex } from '../public/js/lib/search-index.js';
import { describeRecord } from '../public/js/ui/records.js';

const REF = new Set(research.map((r) => r.id));
const TOPIC_IDS = Object.keys(TOPICS);
const ROUTES = /^#\/(help|2min|reads|lines|mood|traps|toolbox|chat|check-in(\/[a-z0-9-]+)?|exercise\/[a-z0-9-]+|area\/[a-z-]+)(\?[a-z=&0-9-]+)?$/;
const strip = (s) => String(s).replace(/<[^>]+>/g, '');
const words = (s) => strip(s).split(/\s+/).filter(Boolean).length;
/** Every piece of text a reader sees, for the style checks. */
const readText = (r) => [r.title, r.summary, ...r.body, r.example.title, r.example.text, r.try, r.remember, r.note || ''];
const quickText = (q) => [q.title, q.summary, q.when, ...q.steps.map((s) => s[0]), q.example.title, q.example.text, q.why, q.takeaway, q.ask, q.note || ''];

test('75 reads and 75 exercises, spread over all eight topics', () => {
  assert.equal(READS.length, 75);
  assert.equal(QUICK.length, 75);
  for (const t of TOPIC_IDS) {
    const want = t === 'general' ? 12 : 9;
    assert.equal(readsForTopic(t).length, want, `reads for ${t}`);
    assert.equal(quickForTopic(t).length, want, `exercises for ${t}`);
  }
  assert.equal(new Set(READS.map((r) => r.id)).size, 75, 'read ids are unique');
  assert.equal(new Set(QUICK.map((q) => q.id)).size, 75, 'exercise ids are unique');
  for (const q of QUICK) assert.ok(!EXERCISE_BY_ID[q.id], `${q.id} must not clash with a full exercise id`);
  for (const id of [...READS.map((r) => r.id), ...QUICK.map((q) => q.id)]) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test('every read is complete: four paragraphs, an everyday example, one thing to try and a take-away', () => {
  for (const r of READS) {
    for (const k of ['title', 'summary', 'try', 'remember']) assert.ok(typeof r[k] === 'string' && r[k].length > 10, `${r.id}.${k}`);
    assert.equal(r.body.length, 4, `${r.id} has four paragraphs`);
    assert.ok(r.example?.title && r.example.text.length > 80, `${r.id} example`);
    const n = words([r.summary, ...r.body, r.example.text, r.try, r.remember].join(' '));
    assert.ok(n >= 220 && n <= 420, `${r.id} is a two-minute read (${n} words)`);
    assert.ok(r.refs.length >= 1, `${r.id} cites research`);
  }
});

test('every exercise is complete and its steps add up to exactly two minutes', () => {
  for (const q of QUICK) {
    assert.ok(typeof q.title === 'string' && q.title.length >= 4, `${q.id}.title`); // e.g. “STOP”
    for (const k of ['summary', 'when', 'why', 'takeaway', 'ask']) assert.ok(typeof q[k] === 'string' && q[k].length > 12, `${q.id}.${k}`);
    assert.ok(q.example?.title && q.example.text.length > 60, `${q.id} worked example`);
    assert.ok(q.steps.length >= 2 && q.steps.length <= 6, `${q.id} step count`);
    assert.equal(quickSeconds(q), 120, `${q.id} lasts 2:00`);
    for (const [text, secs, opt] of q.steps) {
      assert.ok(typeof text === 'string' && text.length > 10, `${q.id} step text`);
      assert.ok(Number.isInteger(secs) && secs >= 10, `${q.id} step of ${secs}s`);
      if (opt) {
        assert.deepEqual(Object.keys(opt), ['breath'], `${q.id} step options`);
        const [inS, outS] = opt.breath;
        assert.ok(inS >= 3 && outS >= inS && inS + outS <= 12, `${q.id} breathing ${inS}-${outS}`);
        assert.ok(secs >= 30, `${q.id} breathing step is long enough to settle into`);
      }
    }
    assert.ok(q.refs.length >= 1, `${q.id} cites research`);
  }
});

test('every citation exists, and every link points somewhere real', () => {
  for (const x of [...READS, ...QUICK]) x.refs.forEach((id) => assert.ok(REF.has(id), `${x.id} → ${id}`));
  for (const r of READS) {
    if (r.quick) assert.ok(QUICK_BY_ID[r.quick], `${r.id} → 2-minute exercise ${r.quick}`);
    if (r.exercise) assert.ok(EXERCISE_BY_ID[r.exercise], `${r.id} → exercise ${r.exercise}`);
    if (r.see) assert.match(r.see.href, ROUTES, `${r.id} see-link`);
  }
  for (const q of QUICK) {
    if (q.read) assert.ok(READ_BY_ID[q.read], `${q.id} → read ${q.read}`);
    if (q.exercise) assert.ok(EXERCISE_BY_ID[q.exercise], `${q.id} → exercise ${q.exercise}`);
    if (q.see) assert.match(q.see.href, ROUTES, `${q.id} see-link`);
  }
  // Most pieces lead on to practice: a read to an exercise, an exercise to a read or a full exercise.
  assert.ok(READS.filter((r) => r.quick || r.exercise).length >= 70);
  assert.ok(QUICK.filter((q) => q.read || q.exercise).length >= 70);
});

test('the read about getting more help carries crisis lines and links to help', () => {
  const r = READ_BY_ID['when-to-get-more-help'];
  assert.equal(r.crisis, true);
  assert.equal(r.see.href, '#/help');
  assert.deepEqual(READS.filter((x) => x.crisis).map((x) => x.id), ['when-to-get-more-help']);
});

test('house style: plain text, curly apostrophes, only <strong> and <em> in reads', () => {
  for (const r of READS) {
    for (const s of readText(r)) {
      assert.ok(!/'/.test(s), `${r.id}: straight apostrophe in “${s.slice(0, 50)}”`);
      for (const tag of s.match(/<[^>]+>/g) || []) assert.match(tag, /^<\/?(strong|em)>$/, `${r.id}: ${tag}`);
    }
    // Titles and summaries are shown as plain text, so they carry no markup at all.
    for (const s of [r.title, r.summary, r.example.title]) assert.ok(!/<[^>]+>/.test(s), `${r.id}: markup in “${s.slice(0, 40)}”`);
  }
  for (const q of QUICK) for (const s of quickText(q)) {
    assert.ok(!/'/.test(s), `${q.id}: straight apostrophe in “${s.slice(0, 50)}”`);
    assert.ok(!/<[^>]+>/.test(s), `${q.id}: exercises are plain text`);
  }
});

test('both are searchable, by title and by the ideas inside them', () => {
  const e = buildIndex();
  const kinds = e.docs.reduce((m, d) => ({ ...m, [d.kind]: (m[d.kind] || 0) + 1 }), {});
  assert.equal(kinds.read, 75);
  assert.equal(kinds.quick, 75);
  const top = (q, kind) => e.search(q, { kind, limit: 5 }).results.map((r) => r.doc.id);
  assert.ok(top('worry appointment', 'read').includes('read:worry-appointment'));
  assert.ok(top('surf the urge', 'quick').includes('quick:surf-the-urge'));
  assert.ok(top('automatic thoughts', 'read').includes('read:thoughts-are-guesses'), 'bold key terms are indexed');
});

test('a saved 2-minute exercise reads well in the journal', () => {
  const d = describeRecord({ id: 'x', kind: 'quick', type: 'long-exhale', area: 'anxiety', createdAt: '2026-12-01T10:00:00Z', data: { felt: 'better', note: 'Shoulders dropped', seconds: 120 } });
  assert.equal(d.title, 'Long out-breath');
  assert.equal(d.type, '2-minute exercise');
  assert.equal(d.url, '#/2min/long-exhale');
  assert.match(d.summary, /felt a bit better · Shoulders dropped/);
});
