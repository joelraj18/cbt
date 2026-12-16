// Shared pieces for the 2-minute reads and 2-minute exercises: cards, topic badges, read progress and safe rich text.
import { html, raw, esc } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { TOPICS } from '../data/selftalk.js';
import { AREA_BY_ID, areaColor } from '../data/areas.js';
import { quickSeconds } from '../data/quick/index.js';

export const TOPIC_IDS = Object.keys(TOPICS);
export const topicName = (t) => TOPICS[t]?.name || 'Everyday';
/** Everyday pieces use the brand colour; the rest use their area's colour. */
export const topicColor = (t) => (AREA_BY_ID[t] ? areaColor(t) : 'var(--c-purple)');
export const topicStyle = (t) => raw(`style="--area:${topicColor(t)}"`);
export const topicBadge = (t) => html`<span class="badge tm-topic" ${topicStyle(t)}><span class="area-dot" aria-hidden="true"></span>${topicName(t)}</span>`;

/** The content files only use <strong> and <em>; escape everything, then let exactly those two back in. */
export const rich = (s) => raw(esc(s).replace(/&lt;(\/?)(strong|em)&gt;/g, '<$1$2>'));
export const plain = (s) => String(s || '').replace(/<[^>]+>/g, '');

export const fmtClock = (secs) => { const s = Math.max(0, Math.ceil(secs)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- which reads have been read (kept in the local database, so it goes into backups) ---------- */
const READS_KEY = 'reads';
export async function getReadsDone() {
  const v = await store.kvGet(READS_KEY, null);
  return v && typeof v.done === 'object' && v.done ? { ...v.done } : {};
}
export async function setReadDone(id, done = true) {
  const all = await getReadsDone();
  if (done) all[id] = new Date().toISOString(); else delete all[id];
  await store.kvSet(READS_KEY, { done: all });
  return all;
}

/** How many times each 2-minute exercise has been saved. */
export function quickCounts() {
  const n = {};
  for (const r of store.query({ kind: 'quick' })) n[r.type] = (n[r.type] || 0) + 1;
  return n;
}

export const FEELINGS = [['better', 'A bit better'], ['same', 'About the same'], ['worse', 'Worse']];
export const FEEL_LABEL = Object.fromEntries(FEELINGS);

/* ---------- cards ---------- */
export function readCard(r, { done = false, showTopic = true, tag = 'li' } = {}) {
  const inner = html`<a class="card card-link tm-card" href="#/reads/${r.id}" ${topicStyle(r.topic)}>
    <span class="tm-card-top">${showTopic ? topicBadge(r.topic) : ''}<span class="badge">${icon('clock', 'icon')} 2 min read</span>${done ? html`<span class="badge ev-A tm-done">${icon('check', 'icon')} Read</span>` : ''}</span>
    <span class="tm-card-title">${r.title}</span>
    <span class="tm-card-sum">${r.summary}</span>
  </a>`;
  return tag === 'li' ? html`<li>${inner}</li>` : inner;
}

export function quickCard(q, { count = 0, showTopic = true, tag = 'li' } = {}) {
  const inner = html`<a class="card card-link tm-card" href="#/2min/${q.id}" ${topicStyle(q.topic)}>
    <span class="tm-card-top">${showTopic ? topicBadge(q.topic) : ''}<span class="badge">${icon('timer', 'icon')} ${fmtClock(quickSeconds(q))}</span>${count ? html`<span class="badge ev-A tm-done">${icon('check', 'icon')} Done${count > 1 ? ` ×${count}` : ''}</span>` : ''}</span>
    <span class="tm-card-title">${q.title}</span>
    <span class="tm-card-sum">${q.summary}</span>
    <span class="tm-card-when">${q.when}</span>
  </a>`;
  return tag === 'li' ? html`<li>${inner}</li>` : inner;
}

/** A compact "Two minutes on …" block for area pages, Today and Learn. */
export function twoMinBlock({ reads = [], quick = [], done = {}, counts = {}, title, id, moreReads = '#/reads', moreQuick = '#/2min', showTopic = false }) {
  if (!reads.length && !quick.length) return '';
  return html`<section class="section tm-block" aria-labelledby="${id}">
    <div class="section-head"><h2 class="h3" id="${id}">${icon('timer')} ${title}</h2></div>
    <div class="grid-2">
      ${quick.length ? html`<div><h3 class="h4 tm-sub">2-minute exercises</h3><ul class="tm-list compact">${quick.map((q) => quickCard(q, { count: counts[q.id] || 0, showTopic }))}</ul>
        <a class="arrow-link small" href="${moreQuick}"><span>More 2-minute exercises</span>${icon('arrow')}</a></div>` : ''}
      ${reads.length ? html`<div><h3 class="h4 tm-sub">2-minute reads</h3><ul class="tm-list compact">${reads.map((r) => readCard(r, { done: !!done[r.id], showTopic }))}</ul>
        <a class="arrow-link small" href="${moreReads}"><span>More 2-minute reads</span>${icon('arrow')}</a></div>` : ''}
    </div>
  </section>`;
}
