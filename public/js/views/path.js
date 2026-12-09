// "My path": the levels of your current path, or a calm place to choose one.
import { html, raw, on, toast, confirmDialog } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { celebrate } from '../ui/motion.js';
import { sectionLines, linesFor, pickSeeded, daySeed } from '../lib/selftalk.js';
import { getSelfTalk, sayThisCard } from '../ui/selftalk.js';
import { TOPICS } from '../data/selftalk.js';
import { store } from '../core/store.js';
import { perf } from '../core/perf.js';
import { go } from '../core/router.js';
import { fmtDate } from '../core/format.js';
import { AREAS, AREA_BY_ID, areaColor } from '../data/areas.js';
import { PROGRAM_BY_ID } from '../data/programs.js';
import { COURSE_BY_ID } from '../data/courses.js';
import { PROGRAM_FOR } from '../data/pathfinder.js';
import { buildPath, newPathState, markLevelDone } from '../lib/paths.js';
import { pageHead, cite } from '../ui/components.js';
import { syncPath } from '../ui/pathbar.js';
import { startCourse } from './course.js';
import { startProgram } from './today.js';

const KIND = {
  gentle: { label: 'Gentle start', icon: 'leaf', blurb: 'Tiny steps of 5 minutes or less, for when everything feels like a lot.' },
  quick: { label: 'Quick start', icon: 'bolt', blurb: 'About 10 minutes a level: understand it, measure it, learn the two best-supported skills.' },
  course: { label: 'CBT course', icon: 'target', blurb: '8 weekly sessions shaped like CBT with a therapist.' },
  program: { label: 'Daily programme', icon: 'calendar', blurb: 'One short lesson and task a day for 2–4 weeks.' },
};
const specFor = (kind, area) => (kind === 'program' ? { kind, area, programId: PROGRAM_FOR[area], id: `program:${PROGRAM_FOR[area]}` } : { kind, area, id: `${kind}:${area}` });

/** Start a path (and its course or programme, if it is one). Asks before replacing work in progress. */
export async function startPath(spec, profile = null) {
  const [prev, cs, ps] = await Promise.all([store.kvGet('path', null), store.kvGet('course', null), store.kvGet('program', null)]);
  if (spec.kind === 'course' && cs && cs.id !== spec.area && Object.keys(cs.sessions || {}).length
    && !(await confirmDialog({ title: 'Switch your CBT course?', body: `You are part-way through “${COURSE_BY_ID[cs.id]?.name}”. Starting this path pauses it; your sessions and notes are kept.`, confirm: 'Start this path' }))) return false;
  if (spec.kind === 'program' && ps && ps.id !== spec.programId && Object.keys(ps.done || {}).length
    && !(await confirmDialog({ title: 'Switch programme?', body: `You are part-way through “${PROGRAM_BY_ID[ps.id]?.name}”. Starting this path restarts programme progress; your entries are kept.`, confirm: 'Start this path' }))) return false;
  if (prev) {
    const hist = (await store.kvGet('path-history', [])) || [];
    hist.push({ id: prev.spec?.id, startedAt: prev.startedAt, levelsDone: Object.keys(prev.done || {}).length, ended: new Date().toISOString() });
    await store.kvSet('path-history', hist.slice(-20));
  }
  if (spec.kind === 'course' && (!cs || cs.id !== spec.area)) await startCourse(spec.area);
  if (spec.kind === 'program' && (!ps || ps.id !== spec.programId)) await startProgram(spec.programId);
  await store.kvSet('path', newPathState(spec, profile));
  perf.event(`Started path: ${spec.id}`);
  return true;
}

function pathOption(spec, { recommended = false } = {}) {
  const p = buildPath(spec);
  if (!p) return '';
  const k = KIND[spec.kind];
  return html`<article class="option-card ${recommended ? 'recommended' : ''}" style="--area:${AREA_BY_ID[spec.area] ? areaColor(spec.area) : 'var(--primary)'}">
    <div class="cluster" style="--gap:6px"><span class="kind-tag">${icon(k.icon)} ${k.label}</span>${recommended ? html`<span class="badge ev-A">Recommended</span>` : ''}</div>
    <h3 class="h4" style="margin:8px 0 4px">${p.title}</h3>
    <p class="small muted" style="margin:0 0 10px">${k.blurb}</p>
    <p class="small faint" style="margin:0 0 12px">${p.levels.length} levels · about ${p.minutesPerDay} minutes ${spec.kind === 'course' ? 'a week, plus a little practice' : 'a day'}</p>
    <button class="btn small ${recommended ? 'primary' : ''}" data-start-path="${spec.id}" data-kind="${spec.kind}" data-area="${spec.area}">${icon('play')} Start this path</button></article>`;
}

function chooser(preArea) {
  const area = AREA_BY_ID[preArea] ? preArea : null;
  return html`<div class="container narrow-wide">
    ${pageHead({ title: 'Choose your path', lede: 'A path is a short series of levels — one clear step on each page. Not sure which fits? Let me ask a few questions.' })}
    <a class="finder-cta" href="#/start"><span class="fc-icon" aria-hidden="true">${icon('sparkle')}</span><span><strong>Find my path</strong><span class="small muted">A few gentle questions, about 2 minutes. Your answers stay on this device.</span></span>${icon('arrow')}</a>
    <section class="section"><h2 class="h3">Or pick a topic</h2>
      <div class="options" role="group" aria-label="Topics">${[...AREAS.map((a) => ({ id: a.id, label: a.short })), { id: 'wellbeing', label: 'Feeling better overall' }].map((t) => html`<a class="chip ${t.id === (area || (preArea === 'wellbeing' ? 'wellbeing' : '')) ? 'on' : ''}" href="#/path?choose=1&area=${t.id}" ${t.id === (area || (preArea === 'wellbeing' ? 'wellbeing' : '')) ? raw('aria-current="true"') : ''}>${t.label}</a>`)}</div>
      ${area || preArea === 'wellbeing' ? html`<div class="grid section-sm" style="--min:240px">${['gentle', 'quick', 'course', 'program'].filter((k) => !(k === 'course' && preArea === 'wellbeing')).map((k) => pathOption(specFor(k, area || 'wellbeing'), { recommended: k === 'quick' }))}</div>` : html`<p class="muted small" style="margin-top:12px">Choose a topic to see its paths.</p>`}
    </section>
  </div>`;
}

export async function pathView({ query = {} } = {}) {
  const prog = await syncPath({ announce: false });
  const mountChooser = (root) => on(root, 'click', '[data-start-path]', async (e, b) => {
    const spec = specFor(b.dataset.kind, b.dataset.area);
    if (await startPath(spec)) { toast('Your path is ready.'); celebrate({ count: 120 }); go('/path', { started: '1' }); }
  });
  if (!prog || query.choose) return { title: 'Choose your path', body: chooser(query.area), mount: mountChooser };

  const p = prog.path;
  const st = await store.kvGet('path', null);
  const nextSpecs = prog.finished ? (() => {
    const area = p.area;
    if (p.kind === 'gentle') return [specFor('quick', area), specFor(area === 'wellbeing' ? 'program' : 'course', area)];
    if (p.kind === 'quick') return [specFor('program', area), ...(area === 'wellbeing' ? [] : [specFor('course', area)])];
    if (p.kind === 'program') return area === 'wellbeing' ? [specFor('quick', 'wellbeing')] : [specFor('course', area)];
    return [specFor('quick', 'wellbeing')];
  })() : [];
  const talk = await getSelfTalk();
  const topic = TOPICS[p.area] ? p.area : 'general';
  const roadLines = [...sectionLines('path', 1), ...pickSeeded(linesFor({ topic, moment: 'start' }), daySeed() + 11, 1), ...pickSeeded(linesFor({ topic, moment: 'onward' }), daySeed() + 29, 1)];
  const body = html`<div class="container narrow-wide" style="--area:${AREA_BY_ID[p.area] ? areaColor(p.area) : 'var(--primary)'}">
    ${pageHead({ crumbs: [{ label: 'My path' }], title: p.title, lede: p.summary })}
    ${query.started ? html`<div class="callout good" style="margin-bottom:18px"><div class="callout-title">${icon('check')} Your path is ready</div><p style="margin:0">You’ll see it at the top of every page, with the next level one tap away. Go at your own pace — there’s no rush.</p></div>` : ''}
    <div class="path-progress"><div class="split"><span><strong>${prog.finished ? 'All levels done' : `Level ${prog.current + 1} of ${prog.total}`}</strong> <span class="muted">· ${prog.completed} done${st?.startedAt ? ` · started ${fmtDate(st.startedAt, { day: 'numeric', month: 'short' })}` : ''}</span></span><span class="small faint">${prog.percent}%</span></div>
      <div class="progress" role="progressbar" aria-label="Path progress" aria-valuenow="${prog.completed}" aria-valuemin="0" aria-valuemax="${prog.total}"><span style="width:${prog.percent}%"></span></div></div>
    ${prog.finished ? html`<section class="card path-done"><h2 class="h3">${icon('sparkle')} You finished this path</h2><p>That took real commitment. Here’s what usually comes next:</p>
      <div class="grid" style="--min:240px">${nextSpecs.map((s, i) => pathOption(s, { recommended: i === 0 }))}</div></section>` : ''}
    <ol class="journey">${p.levels.map((l, i) => {
      const done = !!prog.done[i], cur = !prog.finished && i === prog.current;
      return html`<li class="jl ${done ? 'done' : cur ? 'current' : 'todo'}">
        <span class="jl-node" aria-hidden="true">${done ? icon('check') : i + 1}</span>
        <div class="jl-body">
          <div class="jl-head"><span class="jl-level">Level ${i + 1}</span><span class="small faint">${l.minutes} min${done && typeof prog.done[i] === 'string' ? ` · done ${fmtDate(prog.done[i], { day: 'numeric', month: 'short' })}` : ''}</span></div>
          <h2 class="h4 jl-title">${done || cur ? html`<a href="${l.href}">${l.title}</a>` : l.title}</h2>
          ${cur ? html`<p class="small" style="margin:4px 0 12px">${l.why}${(l.refs || []).map((id) => html` ${cite(id)}`)}</p>
            <div class="cluster"><a class="btn primary" href="${l.href}">${icon('play')} ${prog.completed ? 'Continue with' : 'Start'} level ${i + 1}</a>${l.check?.manual ? html`<button class="btn" data-level-done="${i}">${icon('check')} I’ve done this</button>` : html`<span class="small faint">Finishes automatically when you save it.</span>`}</div>` : html`<p class="small muted" style="margin:2px 0 0">${l.why}</p>`}
        </div></li>`;
    })}</ol>
    ${sayThisCard(roadLines, talk, { title: 'Lines for the road', href: `#/lines?area=${topic === 'general' ? '' : topic}`, cls: 'path-lines' })}
    <div class="cluster section" style="justify-content:space-between">
      <div class="cluster"><a class="btn" href="#/start">${icon('refresh')} Find a different path</a><a class="btn ghost" href="#/path?choose=1&area=${p.area}">Browse paths</a></div>
      <button class="btn ghost small" data-stop-path>Stop this path</button></div>
    ${st?.profile ? html`<p class="small faint" style="margin-top:10px">Recommended from your answers on ${fmtDate(st.startedAt, { day: 'numeric', month: 'long' })}. Paths are suggestions — you can change course any time.</p>` : ''}
  </div>`;
  const mount = (root) => {
    const offs = [mountChooser(root),
      on(root, 'click', '[data-level-done]', async (e, b) => { const s = await store.kvGet('path', null); if (!s) return; await store.kvSet('path', markLevelDone(s, Number(b.dataset.levelDone))); toast(`Level ${Number(b.dataset.levelDone) + 1} done.`); go('/path', {}, { replace: true, keepScroll: true }); }),
      on(root, 'click', '[data-stop-path]', async () => {
        if (!(await confirmDialog({ title: 'Stop this path?', body: 'Your saved exercises and check-ins are kept. You can start a path again any time.', confirm: 'Stop path' }))) return;
        const s = await store.kvGet('path', null);
        if (s) { const hist = (await store.kvGet('path-history', [])) || []; hist.push({ id: s.spec?.id, startedAt: s.startedAt, levelsDone: Object.keys(s.done || {}).length, ended: new Date().toISOString() }); await store.kvSet('path-history', hist.slice(-20)); }
        await store.kvDel('path'); toast('Path stopped.'); go('/path', { choose: '1' }, { replace: true });
      })];
    return () => offs.forEach((f) => f());
  };
  return { title: 'My path', body, mount };
}

