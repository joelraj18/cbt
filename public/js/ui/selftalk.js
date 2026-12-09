// Self-talk line cards: shown on the Lines page, area pages, exercises, Today and in the chat.
// Saving and copying are handled once, for the whole app, by initSelfTalk().
import { html, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { MOMENTS, TOPICS } from '../data/selftalk.js';
import { voice, lineById, DEFAULT_SELFTALK, countLines, sectionLines } from '../lib/selftalk.js';

const MOMENT_NAME = Object.fromEntries(MOMENTS.map((m) => [m.id, m.name]));
const MOMENT_TINT = { start: 'var(--joy-sky)', storm: 'var(--joy-lav)', setback: 'var(--joy-coral)', kind: 'var(--joy-pink)', reframe: 'var(--joy-mint)', onward: 'var(--joy-sun)' };
const SECTION_TINT = { today: 'var(--joy-sun)', checkin: 'var(--joy-sky)', start: 'var(--joy-mint)', path: 'var(--joy-mint)', programs: 'var(--joy-sun)', course: 'var(--joy-sky)', learn: 'var(--joy-lav)', toolbox: 'var(--joy-mint)', plan: 'var(--joy-sun)', journal: 'var(--joy-pink)', progress: 'var(--joy-coral)', help: 'var(--joy-sky)' };
const tintOf = (l) => MOMENT_TINT[l.moment] || SECTION_TINT[l.section] || (l.trap ? 'var(--joy-mint)' : 'var(--joy-lav)');

let cache = null;
/** The person's self-talk settings: saved lines, name and whether to use it. */
export async function getSelfTalk() {
  if (cache) return cache;
  const v = await store.kvGet('selftalk', null);
  cache = { ...DEFAULT_SELFTALK, ...(v && typeof v === 'object' ? v : {}) };
  if (!Array.isArray(cache.favs)) cache.favs = [];
  return cache;
}
export async function saveSelfTalk(patch) {
  const cur = await getSelfTalk();
  cache = { ...cur, ...patch };
  await store.kvSet('selftalk', cache);
  return cache;
}
/** Forget the cached copy (after a restore or delete-all). */
export function resetSelfTalkCache() { cache = null; }

/** One line as a card with save and copy buttons. */
export function lineCard(line, st, { meta = true, big = false, tag = 'li' } = {}) {
  const fav = st.favs.includes(line.id);
  const text = voice(line.text, st);
  const tint = tintOf(line);
  const label = line.topic ? [TOPICS[line.topic]?.name, MOMENT_NAME[line.moment]].filter(Boolean).join(' · ') : '';
  const inner = html`<p class="lc-text">${text}</p>
    <div class="lc-foot">
      ${meta && label ? html`<span class="lc-meta">${label}</span>` : html`<span></span>`}
      <span class="lc-actions">
        <button type="button" class="lc-btn" data-line-fav="${line.id}" aria-pressed="${String(fav)}" aria-label="Save this line" title="Save">${icon('heart')}</button>
        <button type="button" class="lc-btn" data-line-copy="${line.id}" aria-label="Copy this line" title="Copy">${icon('copy')}</button>
      </span>
    </div>`;
  return tag === 'div'
    ? html`<div class="line-card${big ? ' big' : ''}" style="--lc:${tint}" data-line="${line.id}">${inner}</div>`
    : html`<li class="line-card${big ? ' big' : ''}" style="--lc:${tint}" data-line="${line.id}">${inner}</li>`;
}

/** A small block of lines with a link to the full library. */
export function linesBlock(lines, st, { title = 'Lines for yourself', lede = '', href = '#/lines', moreLabel = '', id = 'h-lines' } = {}) {
  if (!lines.length) return '';
  return html`<section class="section lines-block" aria-labelledby="${id}">
    <div class="section-head"><h2 class="h3" id="${id}">${icon('quote')} ${title}</h2><a class="arrow-link" href="${href}"><span>${moreLabel || `All ${countLines().total} lines`}</span>${icon('arrow')}</a></div>
    ${lede ? html`<p class="muted" style="margin-top:-4px">${lede}</p>` : ''}
    <ul class="line-grid">${lines.map((l) => lineCard(l, st, { meta: false }))}</ul>
  </section>`;
}

/** A compact card of lines with save buttons, for sidebars (exercises, Today, path). */
export function sayThisCard(lines, st, { title = 'Say this to yourself', href = '#/lines', more = 'More lines', cls = '' } = {}) {
  if (!lines.length) return '';
  return html`<div class="card flat say-card ${cls}"><h3>${icon('quote')} ${title}</h3>
    <ul>${lines.map((l) => html`<li style="--lc:${tintOf(l)}"><span class="lc-text">${voice(l.text, st)}</span><button type="button" class="lc-btn" data-line-fav="${l.id}" aria-pressed="${String(st.favs.includes(l.id))}" aria-label="Save this line" title="Save">${icon('heart')}</button></li>`)}</ul>
    ${href ? html`<a class="arrow-link small" href="${href}"><span>${more}</span>${icon('arrow')}</a>` : ''}</div>`;
}

/** Lines for one part of the site (Journal, Plan, Learn…), stable for the day: as cards across the page, or as a sidebar card. */
export async function sectionTalk(section, { n = 2, aside = false, title = 'Say this to yourself', id = 'h-say' } = {}) {
  const st = await getSelfTalk();
  const lines = sectionLines(section, n);
  const href = `#/lines?section=${section}`;
  return aside ? sayThisCard(lines, st, { title, href }) : linesBlock(lines, st, { title, href, moreLabel: 'More lines like these', id });
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

/** Once, at start-up: save and copy buttons work wherever line cards appear. */
export function initSelfTalk() {
  document.addEventListener('click', async (e) => {
    const fav = e.target.closest?.('[data-line-fav]');
    if (fav) {
      const id = fav.dataset.lineFav;
      const st = await getSelfTalk();
      const on = !st.favs.includes(id);
      await saveSelfTalk({ favs: on ? [...st.favs, id].slice(-500) : st.favs.filter((x) => x !== id) });
      document.querySelectorAll(`[data-line-fav="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', String(on)));
      document.dispatchEvent(new CustomEvent('selftalk:change', { detail: cache }));
      toast(on ? 'Saved to your lines.' : 'Removed from your lines.', on ? { action: 'See saved', onAction: () => { location.hash = '#/lines?saved=1'; } } : {});
      return;
    }
    const cp = e.target.closest?.('[data-line-copy]');
    if (cp) {
      const line = lineById(cp.dataset.lineCopy);
      const st = await getSelfTalk();
      const text = cp.closest('.line-card')?.querySelector('.lc-text')?.textContent || (line ? voice(line.text, st) : '');
      toast(await copyText(text) ? 'Copied. Paste it somewhere you’ll see it.' : 'Couldn’t copy — select the text instead.');
    }
  });
  store.subscribe?.((ev) => { if (ev.type === 'clear' || ev.type === 'import') resetSelfTalkCache(); });
}
