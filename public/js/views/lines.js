// Self-talk library: hundreds of short, believable lines, filtered by topic and moment, with a "coach me by
// name" switch, favourites and lines for every exercise.
import { html, on } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { MOMENTS, TOPICS, SELF_TALK_REFS, EXERCISE_LINES, SECTION_LINES } from '../data/selftalk.js';
import { AREAS, areaColor } from '../data/areas.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { THINKING_TRAPS } from '../data/learn.js';
import { TRAP_INFO } from '../data/traps.js';
import { allLines, linesFor, countLines, lineId, lineById, toYou, voice } from '../lib/selftalk.js';
import { pageHead, cite } from '../ui/components.js';
import { lineCard, getSelfTalk, saveSelfTalk } from '../ui/selftalk.js';

const TOPIC_IDS = Object.keys(TOPICS);
/** Parts of the site that have their own lines, with where they appear. */
const SECTIONS = [['today', 'Today', '#/today'], ['checkin', 'Checking in and mood', '#/check-in'], ['start', 'Finding your path', '#/start'], ['path', 'Walking your path', '#/path'],
  ['programs', 'Programmes', '#/programs'], ['course', 'The CBT course', '#/course'], ['learn', 'Learning about CBT', '#/learn'], ['toolbox', 'Using the toolbox', '#/toolbox'],
  ['plan', 'Planning your week', '#/plan'], ['journal', 'Writing in your journal', '#/journal'], ['progress', 'Looking at your progress', '#/reports'], ['help', 'When you need help now', '#/help']];
const PAGE = 48;

export async function linesView({ query }) {
  const st = await getSelfTalk();
  const counts = countLines();
  const state = {
    topic: TOPIC_IDS.includes(query.area) ? query.area : TOPIC_IDS.includes(query.topic) ? query.topic : '',
    moment: MOMENTS.some((m) => m.id === query.moment) ? query.moment : '',
    section: SECTION_LINES[query.section] ? query.section : '',
    saved: query.saved === '1',
    limit: PAGE,
  };

  const exerciseFold = html`<details class="card flat fold" id="by-exercise"><summary><h2 class="h3">${icon('tool')} Lines for every exercise</h2></summary>
    <p class="muted">Three lines to take into each exercise — useful to read just before you start, or to keep in mind while you practise.</p>
    ${AREAS.map((a) => {
      const exs = Object.keys(EXERCISE_LINES).map((id) => EXERCISE_BY_ID[id]).filter((x) => x && x.area === a.id);
      if (!exs.length) return '';
      return html`<h3 class="h4 ex-lines-head" style="--area:${areaColor(a.id)}"><span class="area-dot" aria-hidden="true"></span>${a.name}</h3>
        <div class="ex-lines">${exs.map((x) => html`<div class="ex-lines-item"><a href="#/exercise/${x.id}"><strong>${x.title}</strong></a>
          <ul>${EXERCISE_LINES[x.id].map((t) => html`<li><span class="lc-text">${st.useName ? toYou(t, st.name) : t}</span>
            <button type="button" class="lc-btn" data-line-fav="${lineId(t)}" aria-pressed="${String(st.favs.includes(lineId(t)))}" aria-label="Save this line" title="Save">${icon('heart')}</button></li>`)}</ul></div>`)}</div>`;
    })}
  </details>`;

  const pageFold = html`<details class="card flat fold" id="by-page" ${state.section ? 'open' : ''}><summary><h2 class="h3">${icon('map')} Lines for every part of the site</h2></summary>
    <p class="muted">The same lines you’ll see around the site — for checking in, planning, learning, looking back and hard moments.</p>
    <div class="ex-lines">${SECTIONS.map(([id, name, href]) => html`<div class="ex-lines-item${state.section === id ? ' is-target' : ''}" id="sec-${id}"><a href="${href}"><strong>${name}</strong></a>
      <ul>${SECTION_LINES[id].map((t) => html`<li><span class="lc-text">${st.useName ? toYou(t, st.name) : t}</span>
        <button type="button" class="lc-btn" data-line-fav="${lineId(t)}" aria-pressed="${String(st.favs.includes(lineId(t)))}" aria-label="Save this line" title="Save">${icon('heart')}</button></li>`)}</ul></div>`)}</div>
  </details>`;

  const trapFold = html`<details class="card flat fold" id="by-trap" ${query.trap ? 'open' : ''}><summary><h2 class="h3">${icon('notebook')} Lines to answer each thinking trap</h2></summary>
    <p class="muted">When you catch a trap, a ready-made reply helps. <a href="#/traps">See examples of every trap →</a></p>
    <div class="ex-lines">${THINKING_TRAPS.map((t) => html`<div class="ex-lines-item" id="trap-${t.id}"><a href="#/traps?t=${t.id}"><strong>${t.name}</strong></a>
      <ul>${TRAP_INFO[t.id].lines.map((x) => html`<li><span class="lc-text">${st.useName ? toYou(x, st.name) : x}</span>
        <button type="button" class="lc-btn" data-line-fav="${lineId(x)}" aria-pressed="${String(st.favs.includes(lineId(x)))}" aria-label="Save this line" title="Save">${icon('heart')}</button></li>`)}</ul></div>`)}</div>
  </details>`;

  const howFold = html`<details class="card flat fold" id="how"><summary><h2 class="h3">${icon('info')} How to use self-talk well</h2></summary>
    <ol class="steps-list">
      <li><strong>Pick lines you can mostly believe.</strong> If a line makes you think “that’s not true”, choose a softer one. Over-the-top affirmations can backfire for people who don’t believe them, while balanced lines don’t ${cite('wood2009')}.</li>
      <li><strong>Say what to do, not just how to feel.</strong> Short instructions (“Next: open the file”) improve performance, especially when you practise them ahead of time ${cite('hatzigeorgiadis2011')}.</li>
      <li><strong>Prepare for each stage.</strong> Have one line for getting started, one for the hard moment and one for afterwards. Rehearsing coping self-talk this way lowers anxiety and helps you perform under stress ${cite('saunders1996')}.</li>
      <li><strong>Try talking to yourself by name.</strong> “You can handle this, Sam” puts a little distance between you and the stress, and can make a challenge feel less threatening ${cite('kross2014')}. Switch it on above.</li>
      <li><strong>Be kind when it goes wrong.</strong> Self-compassion reduces self-criticism, rumination and low mood ${cite('ferrari2019')}.</li>
      <li><strong>Make it yours.</strong> Change words until it sounds like you, write it on a card or your phone’s lock screen, and say it slowly.</li>
    </ol>
    <p class="small muted" style="margin:0">Self-talk is a helper, not a cure. If low mood or anxiety is getting in the way of life, CBT with a therapist works well — and if you are in danger, <a href="#/help">get help now</a>.</p>
  </details>`;

  const body = html`<div class="container">${pageHead({ title: 'Things to say to yourself', lede: `${counts.total} short, believable lines for hard moments — for every topic, moment and exercise. Save the ones that fit, then make them your own.` })}
    <section class="line-hero card" aria-labelledby="h-lineforyou">
      <h2 class="eyebrow sparkle" id="h-lineforyou">${icon('sparkle')} A line for you</h2>
      <div data-feature></div>
      <div class="cluster line-hero-actions">
        <button type="button" class="btn primary" data-shuffle>${icon('shuffle')} Another line</button>
        <div class="options" role="group" aria-label="Whose voice">
          <button type="button" class="chip" data-voice="i" aria-pressed="${String(!st.useName)}">In my words (I…)</button>
          <button type="button" class="chip" data-voice="you" aria-pressed="${String(!!st.useName)}">Coach me by name (you…)</button>
        </div>
      </div>
      <form class="name-form" data-name-form ${st.useName ? '' : 'hidden'}>
        <label for="st-name">Your first name <span class="faint">(optional, stays on this device)</span></label>
        <div class="cluster"><input id="st-name" name="name" autocomplete="given-name" maxlength="30" value="${st.name || ''}" placeholder="e.g. Sam" style="max-width:220px"><button class="btn small" type="submit">Use my name</button></div>
      </form>
    </section>

    <section class="section" aria-labelledby="h-browse">
      <h2 class="h3" id="h-browse">Browse ${counts.topic} lines by topic and moment</h2>
      <div class="options" role="group" aria-label="Topic">
        <button type="button" class="chip" data-topic="" aria-pressed="${String(!state.topic)}">All topics</button>
        ${TOPIC_IDS.map((t) => html`<button type="button" class="chip" data-topic="${t}" aria-pressed="${String(state.topic === t)}">${TOPICS[t].name}</button>`)}
      </div>
      <div class="options" role="group" aria-label="Moment" style="margin-top:10px">
        <button type="button" class="chip" data-moment="" aria-pressed="${String(!state.moment)}">Any moment</button>
        ${MOMENTS.map((m) => html`<button type="button" class="chip" data-moment="${m.id}" aria-pressed="${String(state.moment === m.id)}" title="${m.hint}">${icon(m.icon)} ${m.name}</button>`)}
        <button type="button" class="chip" data-saved aria-pressed="${String(state.saved)}">${icon('heart')} Saved</button>
      </div>
      <p class="search-stats" data-count aria-live="polite"></p>
      <ul class="line-grid" data-list></ul>
      <div style="text-align:center;margin-top:14px"><button type="button" class="btn" data-more hidden>Show more lines</button></div>
    </section>

    <div class="stack-folds">${exerciseFold}${trapFold}${pageFold}${howFold}</div>
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </div>`;

  const mount = (root) => {
    let featured = null;
    const filtered = () => {
      let list = linesFor({ topic: state.topic, moment: state.moment });
      if (state.saved) {
        const ids = new Set(st.favs);
        list = state.topic || state.moment ? list.filter((l) => ids.has(l.id)) : st.favs.map(lineById).filter(Boolean);
      }
      return list;
    };
    const drawFeature = (pickNew = false) => {
      const list = filtered();
      const pool = list.length ? list : allLines();
      if (pickNew || !featured || !pool.some((l) => l.id === featured.id)) {
        let next = pool[Math.floor(Math.random() * pool.length)];
        if (pool.length > 1 && featured && next.id === featured.id) next = pool[(pool.indexOf(next) + 1) % pool.length];
        featured = next;
      }
      root.querySelector('[data-feature]').innerHTML = String(lineCard(featured, st, { big: true, tag: 'div' }));
    };
    const drawList = () => {
      const list = filtered();
      const shown = list.slice(0, state.limit);
      const what = [state.saved ? 'saved' : '', state.topic ? TOPICS[state.topic].name.toLowerCase() : '', state.moment ? `“${MOMENTS.find((m) => m.id === state.moment).name.toLowerCase()}”` : ''].filter(Boolean).join(' ');
      root.querySelector('[data-count]').textContent = list.length ? [list.length, what, `line${list.length === 1 ? '' : 's'}`].filter(Boolean).join(' ') : '';
      root.querySelector('[data-list]').innerHTML = list.length ? String(html`${shown.map((l) => lineCard(l, st, { meta: !state.topic || !state.moment }))}`)
        : String(html`<li class="empty-note">${state.saved ? 'No saved lines here yet. Tap the heart on any line to keep it.' : 'No lines match. Try another topic or moment.'}</li>`);
      root.querySelector('[data-more]').hidden = list.length <= state.limit;
    };
    // The folds are drawn once; when the voice changes, re-say their lines too.
    const revoice = () => root.querySelectorAll('.ex-lines .lc-text').forEach((el) => {
      const l = lineById(el.parentElement.querySelector('[data-line-fav]')?.dataset.lineFav || '');
      if (l) el.textContent = voice(l.text, st);
    });
    const redraw = () => { drawFeature(); drawList(); };
    redraw();
    if (state.section) setTimeout(() => root.querySelector(`#sec-${state.section}`)?.scrollIntoView({ block: 'center' }), 80);
    const press = (sel, b) => root.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const offs = [
      on(root, 'click', '[data-shuffle]', () => drawFeature(true)),
      on(root, 'click', '[data-topic]', (e, b) => { state.topic = b.dataset.topic; state.limit = PAGE; press('[data-topic]', b); redraw(); }),
      on(root, 'click', '[data-moment]', (e, b) => { state.moment = b.dataset.moment; state.limit = PAGE; press('[data-moment]', b); redraw(); }),
      on(root, 'click', '[data-saved]', (e, b) => { state.saved = !state.saved; state.limit = PAGE; b.setAttribute('aria-pressed', String(state.saved)); redraw(); }),
      on(root, 'click', '[data-more]', () => { state.limit += PAGE; drawList(); }),
      on(root, 'click', '[data-voice]', async (e, b) => {
        const useName = b.dataset.voice === 'you';
        Object.assign(st, await saveSelfTalk({ useName }));
        press('[data-voice]', b);
        const form = root.querySelector('[data-name-form]');
        form.hidden = !useName;
        if (useName && !st.name) form.querySelector('input').focus();
        redraw(); revoice();
      }),
      on(root, 'submit', '[data-name-form]', async (e, form) => {
        e.preventDefault();
        Object.assign(st, await saveSelfTalk({ name: form.querySelector('input').value.trim().slice(0, 30), useName: true }));
        redraw(); revoice();
      }),
    ];
    const onChange = (e) => { st.favs = e.detail.favs; if (state.saved) drawList(); };
    document.addEventListener('selftalk:change', onChange);
    return () => { offs.forEach((f) => f()); document.removeEventListener('selftalk:change', onChange); };
  };

  return { title: 'Things to say to yourself', body, mount };
}

export const LINES_REFS = SELF_TALK_REFS;
