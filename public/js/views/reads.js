// 2-minute reads: short articles on how CBT works and how to use it, each with an everyday example,
// one thing to try, and the research it draws on.
import { html, on, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { READS, READ_BY_ID } from '../data/reads/index.js';
import { QUICK_BY_ID } from '../data/quick/index.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { pageHead, refCard, REF_BY_ID, crisisCallout, notFoundPage, adSlot } from '../ui/components.js';
import { celebrateFrom } from '../ui/motion.js';
import { daySeed, pickSeeded } from '../lib/selftalk.js';
import { TOPIC_IDS, topicName, topicStyle, topicBadge, rich, plain, readCard, getReadsDone, setReadDone } from '../ui/twomin.js';

/** A gentle first read for someone new to CBT. */
export const FIRST_READ = 'thoughts-are-guesses';
const topicPhrase = (t) => (t === 'general' ? 'everyday topics' : topicName(t).toLowerCase());
const wordCount = (r) => plain([r.summary, ...r.body, r.example.text, r.try, r.remember].join(' ')).split(/\s+/).filter(Boolean).length;

export async function readsView({ query }) {
  const done = await getReadsDone();
  const state = { topic: TOPIC_IDS.includes(query.topic) ? query.topic : TOPIC_IDS.includes(query.area) ? query.area : '', unread: query.unread === '1' };
  const [today] = pickSeeded(READS, daySeed() + 7, 1);
  const count = (t) => READS.filter((r) => r.topic === t).length;
  const readN = () => READS.filter((r) => done[r.id]).length;

  const body = html`<div class="container">
    ${pageHead({ crumbs: [{ label: 'Learn', href: '#/learn' }, { label: '2-minute reads' }], title: '2-minute reads',
      lede: `${READS.length} short reads on how CBT works and how to use it. Each takes about two minutes, has an everyday example, and ends with one small thing to try.` })}
    <section class="tm-hero card" aria-labelledby="h-readday" ${topicStyle(today.topic)}>
      <div class="tm-hero-main">
        <h2 class="eyebrow sparkle" id="h-readday">${icon('sparkle')} Today’s read</h2>
        <p class="tm-hero-title"><a href="#/reads/${today.id}">${today.title}</a></p>
        <p class="muted tm-hero-sum">${today.summary}</p>
        <div class="cluster">${topicBadge(today.topic)}<a class="btn primary" href="#/reads/${today.id}">${icon('book')} Read it</a>
          ${done[FIRST_READ] ? '' : html`<a class="btn ghost" href="#/reads/${FIRST_READ}">New to CBT? Start here</a>`}</div>
      </div>
      <div class="tm-hero-side">
        <div class="tm-stat"><strong data-read-n>${readN()}</strong><span>of ${READS.length} read</span></div>
        <div class="progress" aria-hidden="true"><span data-read-bar style="width:${Math.round((readN() / READS.length) * 100)}%"></span></div>
        <p class="small faint" style="margin:8px 0 0">${icon('lock', 'icon')} Your reading list stays on this device.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="h-allreads">
      <h2 class="h3" id="h-allreads">Browse by topic</h2>
      <div class="options" role="group" aria-label="Topic">
        <button type="button" class="chip" data-topic="" aria-pressed="${String(!state.topic)}">All topics</button>
        ${TOPIC_IDS.map((t) => html`<button type="button" class="chip" data-topic="${t}" aria-pressed="${String(state.topic === t)}">${topicName(t)} <span class="chip-n">${count(t)}</span></button>`)}
        <button type="button" class="chip" data-unread aria-pressed="${String(state.unread)}">${icon('book')} Not read yet</button>
      </div>
      <p class="search-stats" data-count aria-live="polite"></p>
      <div data-list></div>
    </section>

    <p class="small faint tm-disclaimer">These reads explain ideas from CBT and related research in plain words, and each one lists the studies it draws on. They are for learning and self-help — not a diagnosis, and not a substitute for care when you need it.</p>
    ${adSlot('banner')}
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </div>`;

  const mount = (root) => {
    const draw = () => {
      let list = state.topic ? READS.filter((r) => r.topic === state.topic) : READS;
      if (state.unread) list = list.filter((r) => !done[r.id]);
      const what = [state.unread ? 'unread' : '', state.topic ? `on ${topicPhrase(state.topic)}` : ''];
      root.querySelector('[data-count]').textContent = `${list.length} ${what[0] ? `${what[0]} ` : ''}read${list.length === 1 ? '' : 's'}${what[1] ? ` ${what[1]}` : ''}`;
      const box = root.querySelector('[data-list]');
      if (!list.length) { box.innerHTML = String(html`<p class="empty-note">${state.unread ? 'You’ve read them all here — well done. Pick another topic, or read a favourite again.' : 'Nothing here yet.'}</p>`); return; }
      // "All topics" is grouped by topic so the page has a shape; a single topic is one list.
      const groups = state.topic ? [[state.topic, list]] : TOPIC_IDS.map((t) => [t, list.filter((r) => r.topic === t)]).filter(([, l]) => l.length);
      box.innerHTML = String(html`${groups.map(([t, l]) => html`${state.topic ? '' : html`<h3 class="h4 tm-group" ${topicStyle(t)}><span class="area-dot" aria-hidden="true"></span>${topicName(t)}</h3>`}
        <ul class="tm-list">${l.map((r) => readCard(r, { done: !!done[r.id], showTopic: false }))}</ul>`)}`);
    };
    draw();
    const press = (sel, b) => root.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const offs = [
      on(root, 'click', '[data-topic]', (e, b) => { state.topic = b.dataset.topic; press('[data-topic]', b); draw(); }),
      on(root, 'click', '[data-unread]', (e, b) => { state.unread = !state.unread; b.setAttribute('aria-pressed', String(state.unread)); draw(); }),
    ];
    return () => offs.forEach((f) => f());
  };
  return { title: '2-minute reads', body, mount };
}

export async function readView({ params }) {
  const r = READ_BY_ID[params.id];
  if (!r) return notFoundPage('Read', '#/reads', 'All 2-minute reads');
  const done = await getReadsDone();
  const isDone = !!done[r.id];
  const same = READS.filter((x) => x.topic === r.topic);
  const i = same.indexOf(r);
  // Next: the next unread read in this topic if there is one, otherwise simply the next one along.
  const after = [...same.slice(i + 1), ...same.slice(0, i)];
  const next = after.find((x) => !done[x.id]) || after[0];
  const prev = i > 0 ? same[i - 1] : null;
  const q = r.quick ? QUICK_BY_ID[r.quick] : null;
  const ex = r.exercise ? EXERCISE_BY_ID[r.exercise] : null;
  const refs = (r.refs || []).map((id) => REF_BY_ID[id]).filter(Boolean);
  const markLabel = (d) => html`${icon('check')} ${d ? 'Read' : 'Mark as read'}`;

  const body = html`<div class="container narrow tm-read" ${topicStyle(r.topic)}>
    ${pageHead({ crumbs: [{ label: 'Learn', href: '#/learn' }, { label: '2-minute reads', href: '#/reads' }, { label: topicName(r.topic), href: `#/reads?topic=${r.topic}` }], title: r.title, lede: r.summary })}
    <div class="meta tm-meta">${topicBadge(r.topic)}<span>${icon('clock', 'icon')} About 2 minutes · ${wordCount(r)} words</span>${isDone ? html`<span class="badge ev-A">${icon('check', 'icon')} You’ve read this</span>` : ''}</div>
    ${r.crisis ? crisisCallout() : ''}
    <article class="read-body" aria-label="${r.title}">
      ${r.body.map((p) => html`<p>${rich(p)}</p>`)}
    </article>
    <div class="example-box tm-example"><div class="ex-head">${icon('sparkle')} An everyday example: ${r.example.title}</div><p>${rich(r.example.text)}</p></div>
    <div class="callout good tm-try"><div class="callout-title">${icon('target')} Try this</div><p>${rich(r.try)}</p></div>
    <p class="tm-remember">${icon('quote')}<span><span class="sr-only">Remember: </span>${rich(r.remember)}</span></p>
    ${r.note ? html`<p class="small muted tm-note">${icon('info', 'icon')} ${rich(r.note)}</p>` : ''}
    ${r.see ? html`<p><a class="arrow-link" href="${r.see.href}"><span>${r.see.label}</span>${icon('arrow')}</a></p>` : ''}
    ${r.crisis ? '' : adSlot('inArticle')}

    ${q || ex ? html`<section class="section tm-practise" aria-labelledby="h-practise"><h2 class="h3" id="h-practise">Put it into practice</h2>
      <div class="grid" style="--min:240px">
        ${q ? html`<a class="card card-link tm-link" href="#/2min/${q.id}" ${topicStyle(q.topic)}><span class="eyebrow">${icon('timer', 'icon')} 2-minute exercise</span><strong>${q.title}</strong><span class="small muted">${q.summary}</span></a>` : ''}
        ${ex ? html`<a class="card card-link tm-link" href="#/exercise/${ex.id}" ${topicStyle(ex.area)}><span class="eyebrow">${icon('tool', 'icon')} Full exercise · about ${ex.minutes} min</span><strong>${ex.title}</strong><span class="small muted">${ex.tagline}</span></a>` : ''}
      </div></section>` : ''}

    ${refs.length ? html`<details class="card flat fold tm-refs"><summary><h2 class="h4">${icon('flask')} The research behind this (${refs.length})</h2></summary>
      <div class="stack" style="--gap:12px">${refs.map((x) => refCard(x, { compact: true }))}</div></details>` : ''}

    <div class="card tm-end">
      <p style="margin:0"><strong>Finished?</strong> <span class="small muted">Mark it as read to keep track — it stays on this device.</span></p>
      <div class="cluster">
        <button type="button" class="btn ${isDone ? '' : 'primary'}" data-mark aria-pressed="${String(isDone)}">${markLabel(isDone)}</button>
        ${next ? html`<a class="btn soft" href="#/reads/${next.id}"><span class="tm-next-label">Next: ${next.title}</span> ${icon('arrow')}</a>` : ''}
      </div>
    </div>
    <nav class="tm-pager small" aria-label="More reads">
      ${prev ? html`<a href="#/reads/${prev.id}">${icon('back', 'icon')} ${prev.title}</a>` : html`<span></span>`}
      <a href="#/reads?topic=${r.topic}">All reads on ${topicPhrase(r.topic)}</a>
    </nav>
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </div>`;

  const mount = (root) => {
    const off = on(root, 'click', '[data-mark]', async (e, b) => {
      const now = b.getAttribute('aria-pressed') !== 'true';
      b.disabled = true;
      const all = await setReadDone(r.id, now);
      b.disabled = false;
      b.setAttribute('aria-pressed', String(now));
      b.classList.toggle('primary', !now);
      b.innerHTML = String(markLabel(now));
      const n = READS.filter((x) => all[x.id]).length;
      if (now) { celebrateFrom(b, { count: 40 }); toast(`Marked as read — ${n} of ${READS.length} reads.`); } else toast('Marked as not read.');
    });
    return off;
  };
  return { title: r.title, body, mount };
}
