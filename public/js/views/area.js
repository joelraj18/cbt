import { html, raw } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { relTime, fmtNum } from '../core/format.js';
import { AREAS, AREA_BY_ID } from '../data/areas.js';
import { EXERCISE_BY_ID, exercisesForArea } from '../data/exercises/index.js';
import { research } from '../data/research.js';
import { ASSESSMENT_BY_ID } from '../data/assessments.js';
import { areaStyle, adSlot, cite, exerciseCard, pageHead, refCard, REF_BY_ID, crisisCallout, notFoundPage } from '../ui/components.js';
import { cycleBlock, mountCycles } from '../ui/cycle.js';
import { linesForArea, linesFor } from '../lib/selftalk.js';
import { getSelfTalk, linesBlock } from '../ui/selftalk.js';
import { examplesFor } from '../lib/traps.js';
import { exampleCard } from '../ui/traps.js';
import { quickForTopic } from '../data/quick/index.js';
import { readsForTopic } from '../data/reads/index.js';
import { daySeed, pickSeeded } from '../lib/selftalk.js';
import { twoMinBlock, getReadsDone, quickCounts } from '../ui/twomin.js';

export async function areasView() {
  return {
    title: 'All areas',
    body: html`<div class="container">${pageHead({ title: 'Choose an area', lede: 'Seven areas of life, each with a plain-language explanation, an everyday example, step-by-step exercises ranked by evidence, and the research behind them.' })}
      <div class="grid" style="--min:320px">${AREAS.map((a) => { const n = exercisesForArea(a.id).length; const done = store.query({ area: a.id }).length; return html`<a class="card card-link area-card" href="#/area/${a.id}" ${areaStyle(a.id)}>
        <div class="card-head"><span class="area-icon">${icon(a.icon)}</span><div><h2 style="font-size:1.2rem;margin:0">${a.name}</h2><p class="small muted" style="margin:2px 0 0">${a.tagline}</p></div></div>
        <p class="small" style="margin:12px 0 0">${a.simple.split('. ').slice(0, 2).join('. ')}.</p>
        <div class="meta" style="margin-top:12px"><span>${n} exercises</span><span>${research.filter((r) => r.areas.includes(a.id)).length} studies</span>${done ? html`<span>${done} of your entries</span>` : ''}</div></a>`; })}</div>
      ${adSlot('banner')}</div>`,
  };
}

export async function areaView({ params }) {
  const a = AREA_BY_ID[params.id];
  if (!a) return notFoundPage('Area', '#/areas', 'See all areas');
  const exs = a.order.map((id) => EXERCISE_BY_ID[id]);
  const cross = exercisesForArea(a.id).filter((e) => !a.order.includes(e.id));
  const refs = research.filter((r) => r.areas.includes(a.id)).sort((x, y) => (y.areas[0] === a.id) - (x.areas[0] === a.id) || (/meta|review/i.test(y.type) - /meta|review/i.test(x.type)) || y.year - x.year);
  const check = ASSESSMENT_BY_ID[a.checkin];
  const lastCheck = store.query({ kind: 'assessment', type: a.checkin })[0];
  const count = (id) => store.query({ type: id }).length;
  const cycles = [{ id: a.id, name: a.short, ...a.cycle }];
  const st = await getSelfTalk();
  const myLines = linesForArea(a.id).slice(0, 4);
  const readsDone = await getReadsDone();
  const twoMin = twoMinBlock({ id: 'h-twomin', title: `Got two minutes? ${a.name}`, quick: pickSeeded(quickForTopic(a.id), daySeed() + 11, 3), reads: pickSeeded(readsForTopic(a.id), daySeed() + 5, 3),
    done: readsDone, counts: quickCounts(), moreQuick: `#/2min?topic=${a.id}`, moreReads: `#/reads?topic=${a.id}` });

  const top = exs.slice(0, 6), rest = exs.slice(6);
  const card = (ex) => exerciseCard(ex, { stats: html`${a.startHere.includes(ex.id) ? html`<span class="badge ev-B">Start here</span>` : ''}${count(ex.id) ? html`<span>${icon('check', 'icon')} done ${count(ex.id)}×</span>` : ''}<span>${ex.frequency.split(';')[0]}</span>` });
  const fold = (id, title, inner) => html`<details class="card flat fold" id="${id}"><summary><h2 class="h4">${title}</h2></summary>${inner}</details>`;
  const body = html`<div class="container" ${areaStyle(a.id)}>
    ${pageHead({ crumbs: [{ label: 'Explore', href: '#/explore' }, { label: a.name }], title: a.name, lede: a.tagline, area: a.id,
      actions: html`<div class="cluster"><a class="btn primary" href="#/path?choose=1&area=${a.id}">${icon('flag')} Start a path for this</a><a class="btn" href="#/check-in/${a.checkin}">${icon('clipboard')} Check where you are</a></div>` })}

    <div class="grid-2 wide-left area-intro">
      <section class="callout simple"><div class="callout-title">${icon('info')} In simple words</div><p>${a.simple}</p>
        ${a.definitionRef ? html`<p class="small muted" style="margin:0">Definition based on ${cite(a.definitionRef)}.</p>` : ''}</section>
      <section class="card first-steps" aria-labelledby="h-first"><h2 class="h3" id="h-first">${icon('play')} Best first steps</h2>
        <ol class="first-list">${a.startHere.map((id) => { const ex = EXERCISE_BY_ID[id]; return html`<li><a href="#/exercise/${ex.id}"><strong>${ex.title}</strong><span class="small muted">${ex.tagline}</span></a><span class="small faint">${ex.minutes} min</span></li>`; })}</ol>
        <p class="small muted" style="margin:10px 0 0">${lastCheck ? html`Your last ${check.name} check was ${relTime(lastCheck.createdAt)}. <a href="#/check-in/${a.checkin}">Check in again</a>` : html`Not sure where you are? <a href="#/check-in/${a.checkin}">Take the ${check.minutes}-minute check</a>.`}</p></section>
    </div>

    <section class="section"><h2>An everyday example</h2>
      ${cycleBlock(cycles, { id: 'area', intro: 'See how one situation can spiral through thoughts, feelings, the body and behaviour — and how changing just one link breaks the cycle.' })}</section>

    <section class="section"><div class="section-head"><h2>Exercises, best first</h2><span class="small faint">Ranked by strength of evidence and how easy they are to start.</span></div>
      <div class="grid" style="--min:280px">${top.map(card)}</div>
      ${rest.length || cross.length ? html`<details class="fold more-ex"><summary><span class="btn small"><span class="if-closed">Show all ${exs.length + cross.length} exercises</span><span class="if-open">Show fewer</span></span></summary>
        ${rest.length ? html`<div class="grid" style="--min:280px;margin-top:14px">${rest.map(card)}</div>` : ''}
        ${cross.length ? html`<h3 style="margin-top:24px">Also useful for ${a.name.toLowerCase()}</h3><div class="grid" style="--min:260px">${cross.map((ex) => exerciseCard(ex))}</div>` : ''}</details>` : ''}
    </section>

    ${twoMin}

    ${trapBlock(a)}

    ${linesBlock(myLines, st, { title: 'Things to say to yourself', lede: 'Short, believable lines for the hard moments — tap the heart to keep one.', href: `#/lines?area=${a.id}`, moreLabel: `All ${linesFor({ topic: a.id }).length} lines for ${a.name.toLowerCase()}` })}

    <section class="section stack" style="--gap:12px">
      ${fold('signs', 'Common signs', html`<ul class="ticks" style="margin:0">${a.signs.map((x) => html`<li>${x}</li>`)}</ul>`)}
      ${fold('how', 'How CBT helps', html`<ul class="ticks" style="margin:0">${a.howCbtHelps.map((x) => html`<li>${x}</li>`)}</ul>`)}
      ${fold('facts', 'Key facts', html`<div class="grid" style="--min:240px">${a.facts.map((f) => html`<div class="card flat"><p style="margin:0">${f.text}</p><p class="small" style="margin:8px 0 0">${cite(f.ref)}</p></div>`)}</div>`)}
      ${fold('myths', 'Myths vs facts', html`<div class="stack">${a.myths.map((m) => html`<details class="more"><summary>Myth: “${m.myth}”</summary><p><strong>Fact:</strong> ${m.fact} ${cite(m.ref)}</p></details>`)}</div>`)}
      ${fold('research', `The research behind ${a.name.toLowerCase()}`, html`<div class="grid" style="--min:300px">${refs.filter((r) => r.effect).slice(0, 6).map((r) => refCard(r, { compact: true }))}</div><p class="small" style="margin:12px 0 0"><a href="#/research?area=${a.id}">All ${refs.length} studies →</a></p>`)}
    </section>

    ${adSlot('inArticle')}

    <section class="section grid-2">
      <div class="callout warn"><div class="callout-title">${icon('alert')} When to get extra help</div><ul>${a.getHelp.map((g) => html`<li>${g}</li>`)}</ul><p style="margin:0"><a href="#/help">Find support and crisis lines →</a></p></div>
      ${a.id === 'depression' || a.id === 'impulsiveness' ? crisisCallout() : html`<div class="card flat"><h3>Using this with a therapist</h3><p class="small muted">Every exercise can be printed as a blank worksheet, and your Reports page can be printed or exported to share progress with a professional.</p><a class="btn small" href="#/reports">${icon('chart')} Reports</a></div>`}
    </section>
  </div>`;
  return { title: a.name, body, mount: (root) => mountCycles(root, { area: cycles }) };
}

/** A few thinking-trap examples from this area, with a link to the full Traps page. */
function trapBlock(a) {
  const list = examplesFor({ topic: a.id });
  if (!list.length) return '';
  // A stable daily mix, at most one example per trap.
  const day = Math.floor(Date.now() / 864e5);
  const seen = new Set();
  const pick = list.map((e, i) => ({ e, k: (i * 7919 + day * 31) % 997 })).sort((x, y) => x.k - y.k).map((x) => x.e)
    .filter((e) => (seen.has(e.trap) ? false : seen.add(e.trap))).slice(0, 3);
  return html`<section class="section" aria-labelledby="h-area-traps">
    <div class="section-head"><h2 class="h3" id="h-area-traps">${icon('notebook')} Thinking traps that show up here</h2><a class="arrow-link" href="#/traps"><span>All thinking traps</span>${icon('arrow')}</a></div>
    <p class="muted" style="margin-top:-4px">Read the thought, then press <strong>Talk back</strong> to see a kinder, more balanced reply.</p>
    <ul class="exc-grid">${pick.map((e) => exampleCard(e, { showTrap: true }))}</ul>
  </section>`;
}
