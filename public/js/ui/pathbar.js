// The path bar: a slim strip under the header on every page that shows "Level X of N", the next step,
// and moves you on when a level is done. Levels complete automatically when the matching exercise or
// check-in is saved, or with one tap for reading levels.
import { html, on, toast, pref } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { pathProgress, autoAdvance, markLevelDone, levelForRoute } from '../lib/paths.js';
import { celebrate, celebrateFrom } from './motion.js';

let el = null;
let lastCtx = null;
let busy = false;
let again = false;
const HIDDEN_ON = new Set(['home', 'today', 'start', 'path', 'help', '404']);

export async function pathContext() {
  const [state, courseState, programState] = await Promise.all([store.kvGet('path', null), store.kvGet('course', null), store.kvGet('program', null)]);
  return { state, ext: { courseState, programState } };
}

/** Completes any levels that saved work has satisfied, saves, and announces them. Returns the up-to-date progress. */
export async function syncPath({ announce = true } = {}) {
  const { state, ext } = await pathContext();
  if (!state) return null;
  const now = new Date();
  const adv = autoAdvance(state, store.all(), now, ext);
  let cur = state;
  if (adv) {
    cur = adv.state;
    await store.kvSet('path', cur);
    if (announce) {
      const prog = pathProgress(cur, store.all(), now, ext);
      const last = adv.newlyDone.at(-1);
      toast(prog.finished ? `Level ${last + 1} complete — you finished “${prog.path.title}”.` : `Level ${last + 1} complete. Next: level ${prog.current + 1} · ${prog.level.title}`);
      celebrate(prog.finished ? { count: 160 } : { count: 70 });
    }
  }
  return pathProgress(cur, store.all(), now, ext);
}

export function initPathBar() {
  el = document.createElement('div');
  el.id = 'pathbar';
  el.className = 'pathbar-wrap';
  document.getElementById('main').before(el);
  on(el, 'click', '[data-path-done]', async (e, b) => {
    b.disabled = true;
    const { state } = await pathContext();
    if (!state) return;
    await store.kvSet('path', markLevelDone(state, Number(b.dataset.pathDone)));
    const prog = await syncPath({ announce: false });
    toast(prog?.finished ? 'Path complete — well done.' : `Level ${Number(b.dataset.pathDone) + 1} done. Next: level ${prog.current + 1} · ${prog.level.title}`);
    if (prog?.finished) celebrate({ count: 160 }); else celebrateFrom(b, { count: 60 });
    refreshPathBar(lastCtx);
  });
  on(el, 'click', '[data-path-toggle]', () => { pref.set('pathbar-collapsed', pref.get('pathbar-collapsed') === '1' ? '0' : '1'); refreshPathBar(lastCtx); });
  let t = null;
  store.subscribe((ev) => { if (ev.type === 'add' || ev.type === 'kv') { clearTimeout(t); t = setTimeout(() => refreshPathBar(lastCtx), 150); } });
}

export async function refreshPathBar(ctx) {
  if (!el) return;
  lastCtx = ctx;
  if (busy) { again = true; return; }
  if (!ctx || HIDDEN_ON.has(ctx.section)) { el.innerHTML = ''; return; }
  busy = true;
  try {
    const prog = await syncPath();
    if (!prog) { el.innerHTML = ''; return; }
    const collapsed = pref.get('pathbar-collapsed') === '1';
    const here = levelForRoute(prog, location.hash);
    const onCurrent = !prog.finished && here === prog.current;
    const lv = prog.level;
    const manual = lv && lv.check && lv.check.manual;
    const dots = progressMarks(prog);
    el.innerHTML = String(html`<div class="container"><section class="pathbar ${collapsed ? 'collapsed' : ''}" aria-label="Your path">
      <a class="pb-title" href="#/path"><span class="pb-kicker">${icon('map')} Your path</span><span class="pb-name">${prog.path.title}</span></a>
      ${collapsed ? html`<span class="pb-level">${prog.finished ? 'Complete' : `Level ${prog.current + 1} of ${prog.total}`}</span>` : html`
        ${dots}
        <div class="pb-now">${prog.finished ? html`<strong>Path complete.</strong> Choose what comes next.` : html`<span class="pb-level">Level ${prog.current + 1} of ${prog.total}</span> <strong>${lv.title}</strong>`}</div>
        <div class="pb-action">${prog.finished ? html`<a class="btn small primary" href="#/path">Next path ${icon('arrow')}</a>`
          : onCurrent ? (manual ? html`<button class="btn small primary" data-path-done="${prog.current}">${icon('check')} Done — next level</button>` : html`<span class="small pb-hint">${icon('check', 'icon')} Save it here to finish this level</span>`)
          : html`<a class="btn small primary" href="${lv.href}">${prog.completed ? 'Continue' : 'Start'} level ${prog.current + 1} ${icon('arrow')}</a>`}</div>`}
      <button class="pb-toggle" type="button" data-path-toggle aria-label="${collapsed ? 'Show path details' : 'Make the path bar smaller'}" aria-expanded="${String(!collapsed)}">${icon(collapsed ? 'plus' : 'x')}</button>
    </section></div>`);
  } finally {
    busy = false;
    if (again) { again = false; refreshPathBar(lastCtx); }
  }
}

/** Dots for short paths; a slim bar for long ones (programmes have up to 28 levels). */
function progressMarks(prog) {
  if (prog.total > 12) return html`<div class="pb-bar" aria-hidden="true"><span style="width:${prog.percent}%"></span></div>`;
  return html`<ol class="pb-dots" aria-hidden="true">${prog.path.levels.map((l, i) => html`<li class="${prog.done[i] ? 'done' : i === prog.current && !prog.finished ? 'current' : ''}"></li>`)}</ol>`;
}

/** The "Your next step" card used on Home and Today. */
export function pathCard(prog) {
  if (!prog) {
    return html`<section class="card path-card none" aria-labelledby="h-pathcard">
      <span class="eyebrow">${icon('sparkle')} Your path</span>
      <h2 class="path-card-title" id="h-pathcard">Not sure what to do? Let’s find your path.</h2>
      <p class="muted">A few gentle questions — about 2 minutes. Then one clear step at a time, each one explained.</p>
      <div class="cluster"><a class="btn primary" href="#/start">${icon('sparkle')} Find my path</a><a class="btn ghost" href="#/path?choose=1">Browse paths</a></div></section>`;
  }
  const lv = prog.level;
  return html`<section class="card path-card" aria-labelledby="h-pathcard">
    <div class="split"><span class="eyebrow">${icon('flag')} Your path · ${prog.path.title}</span><a class="small" href="#/path">All levels</a></div>
    <h2 class="path-card-title" id="h-pathcard">${prog.finished ? 'Path complete — choose what’s next' : html`<span class="lvl">Level ${prog.current + 1}</span> ${lv.title}`}</h2>
    ${prog.finished ? html`<p class="muted">You finished every level. Your next path is one tap away.</p>` : html`<p class="muted">${lv.why}</p>`}
    <div class="path-card-foot">
      ${progressMarks(prog)}
      <span class="small faint">${prog.completed} of ${prog.total} levels done${lv ? ` · about ${lv.minutes} min` : ''}</span>
    </div>
    <div class="cluster" style="margin-top:14px">${prog.finished ? html`<a class="btn primary" href="#/path">${icon('arrow')} Choose your next path</a>`
      : html`<a class="btn primary" href="${lv.href}">${icon('play')} ${prog.completed ? 'Continue' : 'Start'} level ${prog.current + 1}</a>`}</div>
  </section>`;
}
