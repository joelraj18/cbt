import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  detectCrisis, interpretText, phq2, gad2, mainArea, nextQuestion, questionsEstimate, recommendPaths,
  buildPath, pathProgress, autoAdvance, markLevelDone, routeOf, levelForRoute, newPathState,
} from '../public/js/lib/paths.js';
import { QUESTIONS, CONCERNS, LEXICON, TINY_STEP, PROGRAM_FOR, CHECKIN_FOR, AREA_LABEL, PATHFINDER_REFS } from '../public/js/data/pathfinder.js';
import { AREAS, AREA_BY_ID } from '../public/js/data/areas.js';
import { EXERCISE_BY_ID } from '../public/js/data/exercises/index.js';
import { ASSESSMENT_BY_ID } from '../public/js/data/assessments.js';
import { PROGRAM_BY_ID } from '../public/js/data/programs.js';
import { SESSION_COUNT } from '../public/js/data/courses.js';
import { research } from '../public/js/data/research.js';

const REF = new Set(research.map((r) => r.id));
const TOPICS = [...AREAS.map((a) => a.id), 'wellbeing'];
const KINDS = ['gentle', 'quick', 'course', 'program'];
const specOf = (kind, area) => (kind === 'program' ? { kind, area, programId: PROGRAM_FOR[area], id: `program:${PROGRAM_FOR[area]}` } : { kind, area, id: `${kind}:${area}` });

// Routes the app registers (read from app.js so a renamed route breaks this test, not the user's path).
const ROUTES = [...readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8').matchAll(/route\('([^']+)'/g)].map((m) => m[1]);
const routeExists = (hash) => {
  const parts = routeOf(hash).split('/');
  return ROUTES.some((r) => { const rp = r.split('/'); return rp.length === parts.length && rp.every((p, i) => p.startsWith(':') || p === parts[i]); });
};

const START = '2026-12-01T09:00:00.000Z';
let n = 0;
const rec = (kind, type, at = '2026-12-02T10:00:00.000Z') => ({ id: String(n++), kind, type, data: {}, metrics: {}, createdAt: at });

/* ------------------------------------------------------------------ the questions */

test('questions are complete, and the screeners use the validated wording and scale', () => {
  for (const [id, q] of Object.entries(QUESTIONS)) {
    assert.ok(q.text && q.why, `${id} needs text and a "why"`);
    assert.ok(q.refs?.length, `${id} needs research behind it`);
    q.refs.forEach((r) => assert.ok(REF.has(r), `${id} cites missing ${r}`));
    if (id !== 'main') {
      assert.ok(q.options?.length >= 2, `${id} options`);
      assert.equal(new Set(q.options.map((o) => String(o.value))).size, q.options.length, `${id} option values unique`);
    }
  }
  assert.match(QUESTIONS.phq2a.text, /little interest or pleasure in doing things/);
  assert.match(QUESTIONS.phq2b.text, /feeling down, depressed, or hopeless/);
  assert.match(QUESTIONS.gad2a.text, /feeling nervous, anxious, or on edge/);
  assert.match(QUESTIONS.gad2b.text, /not being able to stop or control worrying/);
  for (const id of ['phq2a', 'phq2b', 'gad2a', 'gad2b']) {
    assert.match(QUESTIONS[id].text, /^Over the last 2 weeks/);
    assert.deepEqual(QUESTIONS[id].options.map((o) => [o.value, o.label]), [[0, 'Not at all'], [1, 'Several days'], [2, 'More than half the days'], [3, 'Nearly every day']]);
  }
  PATHFINDER_REFS.forEach((r) => assert.ok(REF.has(r), r));
  // every concern is a real area or one of the two "open" answers, and every area has a way in
  CONCERNS.forEach((c) => assert.ok(AREA_BY_ID[c.value] || ['wellbeing', 'unsure'].includes(c.value), c.value));
  for (const t of TOPICS) {
    assert.ok(EXERCISE_BY_ID[TINY_STEP[t]], `tiny step for ${t}`);
    assert.ok(PROGRAM_BY_ID[PROGRAM_FOR[t]], `programme for ${t}`);
    assert.ok(ASSESSMENT_BY_ID[CHECKIN_FOR[t]], `check-in for ${t}`);
    assert.ok(AREA_LABEL[t], `label for ${t}`);
  }
  assert.deepEqual(Object.keys(LEXICON).sort(), AREAS.map((a) => a.id).sort());
});

test('the question flow adapts: safety first when low, screeners only where they matter', () => {
  assert.equal(nextQuestion({}), 'feeling');
  assert.equal(nextQuestion({ feeling: 4 }), 'concerns');
  assert.equal(nextQuestion({ feeling: 2 }), 'safety');
  assert.equal(nextQuestion({ feeling: 1 }), 'safety');
  assert.equal(nextQuestion({ feeling: 2, safety: 'safe' }), 'concerns');
  // more than one concern → which matters most
  assert.equal(nextQuestion({ feeling: 4, concerns: ['anxiety', 'depression'] }), 'main');
  // low mood → PHQ-2; anxiety → GAD-2; other areas → neither
  const dep = { feeling: 3, concerns: ['depression'] };
  assert.equal(nextQuestion(dep), 'phq2a');
  assert.equal(nextQuestion({ ...dep, phq2a: 1 }), 'phq2b');
  assert.equal(nextQuestion({ ...dep, phq2a: 1, phq2b: 1 }), 'impact');
  const anx = { feeling: 3, concerns: ['anxiety'] };
  assert.equal(nextQuestion(anx), 'gad2a');
  assert.equal(nextQuestion({ ...anx, gad2a: 0 }), 'gad2b');
  assert.equal(nextQuestion({ feeling: 4, concerns: ['productivity'] }), 'impact');
  // "not sure" → both screeners, then the main area comes from the scores
  const unsure = { feeling: 3, concerns: ['unsure'] };
  assert.equal(nextQuestion(unsure), 'phq2a');
  const scored = { ...unsure, phq2a: 1, phq2b: 0, gad2a: 2, gad2b: 2 };
  assert.equal(nextQuestion(scored), 'impact');
  assert.equal(mainArea(scored), 'anxiety');
  // feeling better overall → no "how much does it get in the way"
  assert.equal(nextQuestion({ feeling: 4, concerns: ['wellbeing'] }), 'time');
  assert.equal(nextQuestion({ feeling: 4, concerns: ['wellbeing'], time: 'short' }), 'style');
  assert.equal(nextQuestion({ feeling: 4, concerns: ['wellbeing'], time: 'short', style: 'practice' }), null);
  assert.ok(questionsEstimate(unsure) > questionsEstimate({ feeling: 4, concerns: ['productivity'] }));
});

test('a positive PHQ-2 triggers the safety question, and any sign of risk stops at the crisis screen', () => {
  const dep = { feeling: 3, concerns: ['depression'], phq2a: 2, phq2b: 1 };
  assert.equal(nextQuestion(dep), 'safety');
  assert.equal(nextQuestion({ ...dep, safety: 'safe' }), 'impact');
  assert.equal(nextQuestion({ ...dep, safety: 'unsure' }), 'crisis');
  assert.equal(nextQuestion({ feeling: 1, safety: 'unsafe' }), 'crisis');
  assert.equal(nextQuestion({ feeling: 4, crisisText: true }), 'crisis');
  // only "I'm safe for now" moves on
  assert.equal(nextQuestion({ feeling: 1, safety: 'unsafe', safetyAck: true }), 'concerns');
  // skipped screener answers never count as a score
  const skipped = { feeling: 3, concerns: ['depression'], phq2a: 'skip', phq2b: 'skip' };
  assert.equal(phq2(skipped), null);
  assert.equal(nextQuestion(skipped), 'impact');
  assert.equal(gad2({ gad2a: 3 }), null);
  assert.equal(gad2({ gad2a: 3, gad2b: '2' }), 5);
});

/* ------------------------------------------------------------------ understanding free text */

test('crisis phrases are caught — including everyday wordings — without alarming on idioms', () => {
  const urgent = ['I want to kill myself', 'thinking about suicide lately', 'I’ve been self-harming again', 'I just want to end it all',
    'I don’t want to wake up tomorrow', 'they’d be better off dead', 'I wish I was dead', 'I want to die', 'there’s no reason to live',
    'I have nothing to live for', 'life is not worth living', 'I can’t go on like this', 'I keep thinking about ending it', 'I want to unalive myself'];
  for (const t of urgent) assert.equal(detectCrisis(t), true, t);
  const everyday = ['this deadline is killing me', 'I hurt my back at the gym', 'I want to end my procrastination', 'I want to end it with my boyfriend',
    'I’d kill for a coffee', 'my diet ends today', 'I feel low and tired', ''];
  for (const t of everyday) assert.equal(detectCrisis(t), false, t);
});

test('your own words are read on the device: topics, low energy and crisis', () => {
  const anx = interpretText('I’m so anxious and worried all the time, always on edge');
  assert.equal(anx.areas[0].area, 'anxiety');
  assert.ok(anx.areas[0].words.includes('on edge'));
  assert.equal(anx.crisis, false);

  const dep = interpretText('I feel low and empty and I don’t enjoy anything anymore'); // curly apostrophe
  assert.equal(dep.areas[0].area, 'depression');
  assert.ok(dep.areas[0].words.includes("don't enjoy"));

  const pro = interpretText('I keep procrastinating on my thesis and can’t focus');
  assert.equal(pro.areas[0].area, 'productivity');

  const mixed = interpretText('Stressed about work and I keep putting things off');
  assert.deepEqual(mixed.areas.map((a) => a.area).sort(), ['anxiety', 'productivity']);

  const tired = interpretText('Honestly I’m exhausted and burnt out');
  assert.equal(tired.lowEnergy, true);
  assert.ok(tired.energyWords.length >= 1);

  assert.equal(interpretText('I want to end it all').crisis, true);
  const empty = interpretText('   ');
  assert.equal(empty.empty, true);
  assert.deepEqual(empty.areas, []);
  // word stems: "worries" and "worrying" count once, not twice
  assert.equal(interpretText('worries worrying worried').areas[0].score, 1);
});

/* ------------------------------------------------------------------ recommending a path */

test('really struggling → a gentle path with tiny steps (and support advice when scores are high)', () => {
  const r = recommendPaths({ feeling: 1, safety: 'safe', concerns: ['depression'], phq2a: 3, phq2b: 3, impact: 3, time: 'long', style: 'course' });
  assert.equal(r.primary.kind, 'gentle');
  assert.equal(r.area, 'depression');
  assert.ok(r.reasons.some((x) => x.refs.includes('rock2014')));
  assert.ok(r.support, 'PHQ-2 of 6 and marked impact should suggest support alongside');
  assert.equal(r.scores.phq2, 6);
  // little time or energy also means gentle
  assert.equal(recommendPaths({ feeling: 3, concerns: ['anxiety'], time: 'tiny', style: 'practice' }).primary.kind, 'gentle');
  assert.equal(recommendPaths({ feeling: 3, concerns: ['depression'], lowEnergy: true, time: 'short', style: 'practice' }).primary.kind, 'gentle');
  assert.equal(recommendPaths({ feeling: 3, concerns: ['depression'], lowEnergy: true, time: 'long', style: 'practice' }).primary.kind, 'quick');
});

test('structure and time → the 8-session course; otherwise a quick start', () => {
  assert.equal(recommendPaths({ feeling: 3, concerns: ['anxiety'], gad2a: 2, gad2b: 2, impact: 2, time: 'long', style: 'practice' }).primary.id, 'course:anxiety');
  assert.equal(recommendPaths({ feeling: 4, concerns: ['productivity'], impact: 1, time: 'short', style: 'course' }).primary.id, 'course:productivity');
  const quick = recommendPaths({ feeling: 4, concerns: ['productivity'], impact: 1, time: 'short', style: 'practice' });
  assert.equal(quick.primary.id, 'quick:productivity');
  assert.ok(quick.reasons.some((x) => x.refs.includes('swift2018')));
  assert.equal(quick.support, null);
  // there is no course for "feeling better overall"
  const well = recommendPaths({ feeling: 4, concerns: ['wellbeing'], time: 'long', style: 'course' });
  assert.equal(well.primary.id, 'quick:wellbeing');
  assert.ok(well.alternatives.every((s) => s.kind !== 'course'));
});

test('alternatives are different, buildable, and include a second concern', () => {
  const answers = [
    { feeling: 4, concerns: ['anxiety', 'productivity'], main: 'productivity', impact: 1, time: 'short', style: 'practice' },
    { feeling: 1, safety: 'safe', concerns: ['depression'], phq2a: 3, phq2b: 2, impact: 2, time: 'tiny', style: 'tiny' },
    { feeling: 3, concerns: ['unsure'], phq2a: 0, phq2b: 0, gad2a: 0, gad2b: 0, impact: 0, time: 'short', style: 'learn' },
  ];
  for (const a of answers) {
    const r = recommendPaths(a);
    assert.ok(r.alternatives.length >= 2 && r.alternatives.length <= 4);
    assert.ok(r.alternatives.every((s) => s.id !== r.primary.id));
    assert.equal(new Set(r.alternatives.map((s) => s.id)).size, r.alternatives.length);
    [r.primary, ...r.alternatives].forEach((s) => assert.ok(buildPath(s), `${s.id} builds`));
    r.reasons.forEach((x) => x.refs.forEach((id) => assert.ok(REF.has(id), id)));
    (r.support?.refs || []).forEach((id) => assert.ok(REF.has(id), id));
  }
  assert.ok(recommendPaths(answers[0]).alternatives.some((s) => s.id === 'quick:anxiety'));
  assert.equal(recommendPaths(answers[2]).area, 'wellbeing');
});

/* ------------------------------------------------------------------ building paths */

test('every path for every topic builds, and every level points at something real', () => {
  for (const area of TOPICS) {
    for (const kind of KINDS) {
      const p = buildPath(specOf(kind, area));
      if (kind === 'course' && area === 'wellbeing') { assert.equal(p, null); continue; }
      assert.ok(p, `${kind}:${area}`);
      assert.equal(p.kind, kind);
      const expected = { gentle: 6, quick: 6, course: SESSION_COUNT, program: PROGRAM_BY_ID[PROGRAM_FOR[area]].plan.length }[kind];
      assert.equal(p.levels.length, expected, `${kind}:${area} levels`);
      assert.ok(p.title && p.summary && p.minutesPerDay > 0);
      p.levels.forEach((l, i) => {
        const where = `${kind}:${area} level ${i + 1}`;
        assert.ok(l.title && l.why !== undefined && l.minutes > 0, where);
        assert.ok(routeExists(l.href), `${where} → ${l.href} is not a route`);
        const c = l.check;
        assert.ok(c && Object.keys(c).length, `${where} needs a completion check`);
        if (c.ex) assert.ok(EXERCISE_BY_ID[c.ex], `${where} exercise ${c.ex}`);
        if (c.checkin) assert.ok(ASSESSMENT_BY_ID[c.checkin], `${where} check-in ${c.checkin}`);
        if (c.program) assert.ok(PROGRAM_BY_ID[c.program], `${where} programme ${c.program}`);
        (c.practice || []).forEach((id) => assert.ok(EXERCISE_BY_ID[id], `${where} practice ${id}`));
        if (c.ex) assert.match(l.href, new RegExp(`^#/exercise/${c.ex}\\?tab=do&from=path$`), `${where} opens the exercise ready to do`);
        l.refs.forEach((id) => assert.ok(REF.has(id), `${where} cites missing ${id}`));
      });
    }
  }
  assert.equal(buildPath(null), null);
  assert.equal(buildPath({ kind: 'nope', area: 'anxiety' }), null);
});

/* ------------------------------------------------------------------ progress */

test('levels complete themselves from saved work — in order, and only work done since the path began', () => {
  let st = newPathState(specOf('gentle', 'anxiety'), null, new Date(START));
  const before = rec('exercise', 'paced-breathing', '2026-11-30T10:00:00.000Z');
  assert.equal(autoAdvance(st, [before], new Date('2026-12-02T12:00:00Z')), null, 'work from before the path does not count');

  const breathe = rec('exercise', 'paced-breathing');
  const worry = rec('exercise', 'worry-tree');
  const res = autoAdvance(st, [breathe, worry], new Date('2026-12-02T12:00:00Z'));
  assert.deepEqual(res.newlyDone, [0], 'level 2 is a reading level, so level 3 waits for it');
  st = res.state;
  let prog = pathProgress(st, []);
  assert.equal(prog.current, 1);
  assert.equal(prog.level.title, 'The CBT idea, in 3 minutes');

  st = markLevelDone(st, 1, new Date('2026-12-02T12:05:00Z'));
  const next = autoAdvance(st, [breathe, worry, rec('mood', 'mood')], new Date('2026-12-02T12:10:00Z'));
  assert.deepEqual(next.newlyDone, [2, 3]);
  prog = pathProgress(next.state, []);
  assert.equal(prog.completed, 4);
  assert.equal(prog.percent, 67);
  assert.equal(prog.level.check.ex, 'self-compassion-break');
  assert.equal(autoAdvance(next.state, [breathe, worry], new Date()), null, 'nothing new → no change');
});

test('quick start: practice counts, and the programme level completes when it starts', () => {
  const area = 'depression';
  const [s1, s2] = AREA_BY_ID[area].startHere;
  let st = newPathState(specOf('quick', area), null, new Date(START));
  st = markLevelDone(st, 0);
  const work = [rec('assessment', CHECKIN_FOR[area]), rec('exercise', s1), rec('exercise', s2)];
  let r = autoAdvance(st, work, new Date());
  assert.deepEqual(r.newlyDone, [1, 2, 3], 'two practices are not yet three');
  st = r.state;
  r = autoAdvance(st, [...work, rec('exercise', s1)], new Date());
  assert.deepEqual(r.newlyDone, [4]);
  st = r.state;
  assert.equal(autoAdvance(st, work, new Date(), { programState: { id: 'some-other' } }), null);
  r = autoAdvance(st, work, new Date(), { programState: { id: PROGRAM_FOR[area] } });
  assert.deepEqual(r.newlyDone, [5]);
  const done = pathProgress(r.state, []);
  assert.equal(done.finished, true);
  assert.equal(done.level, null);
  assert.equal(done.percent, 100);
});

test('course and programme paths follow their own progress', () => {
  const course = newPathState(specOf('course', 'anxiety'), null, new Date(START));
  assert.equal(autoAdvance(course, [], new Date()), null, 'course progress is not auto-advanced here');
  const p = pathProgress(course, [], new Date(), { courseState: { id: 'anxiety', sessions: { 1: { at: START }, 2: { at: START } } } });
  assert.equal(p.completed, 2);
  assert.equal(p.current, 2);
  assert.match(p.level.title, /^Session 3:/);
  // another area's course doesn't count
  assert.equal(pathProgress(course, [], new Date(), { courseState: { id: 'depression', sessions: { 1: { at: START } } } }).completed, 0);

  const prog = newPathState(specOf('program', 'anxiety'), null, new Date(START));
  const pp = pathProgress(prog, [], new Date(), { programState: { id: PROGRAM_FOR.anxiety, done: { 0: START } } });
  assert.equal(pp.completed, 1);
  assert.match(pp.level.title, /^Day 2:/);
});

test('the path bar knows which level a page belongs to', () => {
  const area = 'anxiety';
  const [s1] = AREA_BY_ID[area].startHere;
  const st = { ...newPathState(specOf('quick', area), null, new Date(START)), done: { 0: START, 1: START } };
  const prog = pathProgress(st, []);
  assert.equal(prog.current, 2);
  assert.equal(levelForRoute(prog, `#/exercise/${s1}?tab=learn`), 2);
  // the "practise three times" level shares that page; once it's current, the page belongs to it
  const later = pathProgress({ ...st, done: { ...st.done, 2: START, 3: START } }, []);
  assert.equal(later.current, 4);
  assert.equal(levelForRoute(later, `#/exercise/${s1}`), 4);
  assert.equal(levelForRoute(prog, `#/area/${area}`), 0);
  assert.equal(levelForRoute(prog, '#/journal'), -1);
  assert.equal(levelForRoute(null, '#/journal'), -1);
  assert.equal(routeOf('#/exercise/x?tab=do&from=path'), '/exercise/x');
  assert.equal(routeOf(''), '/');
});
