// 2-minute exercises: short guided versions of techniques from CBT and related therapies.
// Each has a worked example and a step-by-step timer (with a breathing pacer where a step uses one).
import { html, on, toast, pref } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { perf } from '../core/perf.js';
import { AREA_BY_ID } from '../data/areas.js';
import { QUICK, QUICK_BY_ID, quickSeconds } from '../data/quick/index.js';
import { READ_BY_ID } from '../data/reads/index.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { pageHead, REF_BY_ID, shortCite, notFoundPage } from '../ui/components.js';
import { celebrateFrom } from '../ui/motion.js';
import { chime, speak, reduced } from '../ui/widgets/timers.js';
import { daySeed, pickSeeded } from '../lib/selftalk.js';
import { TOPIC_IDS, topicName, topicStyle, topicBadge, fmtClock, quickCard, quickCounts, FEELINGS } from '../ui/twomin.js';

const topicPhrase = (t) => (t === 'general' ? 'everyday topics' : topicName(t).toLowerCase());
const secsLabel = (s) => (s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} sec` : `${s / 60} min`);

export async function quickListView({ query }) {
  const counts = quickCounts();
  const state = { topic: TOPIC_IDS.includes(query.topic) ? query.topic : TOPIC_IDS.includes(query.area) ? query.area : '', fresh: query.fresh === '1' };
  const [today] = pickSeeded(QUICK, daySeed() + 3, 1);
  const tried = Object.keys(counts).filter((id) => QUICK_BY_ID[id]).length;
  const times = Object.values(counts).reduce((a, b) => a + b, 0);
  const count = (t) => QUICK.filter((q) => q.topic === t).length;

  const body = html`<div class="container">
    ${pageHead({ crumbs: [{ label: 'Explore', href: '#/explore' }, { label: '2-minute exercises' }], title: '2-minute exercises',
      lede: `${QUICK.length} short, guided exercises from CBT and related therapies. Each takes two minutes, comes with a worked example, and has a timer that talks you through it step by step.` })}
    <section class="tm-hero card" aria-labelledby="h-qday" ${topicStyle(today.topic)}>
      <div class="tm-hero-main">
        <h2 class="eyebrow sparkle" id="h-qday">${icon('sparkle')} Today’s two minutes</h2>
        <p class="tm-hero-title"><a href="#/2min/${today.id}">${today.title}</a></p>
        <p class="muted tm-hero-sum">${today.summary} <span class="faint">${today.when}</span></p>
        <div class="cluster">${topicBadge(today.topic)}<a class="btn primary" href="#/2min/${today.id}">${icon('play')} Start</a><button type="button" class="btn ghost" data-random>${icon('shuffle')} Pick one for me</button></div>
      </div>
      <div class="tm-hero-side">
        <div class="tm-stat"><strong>${tried}</strong><span>of ${QUICK.length} tried</span></div>
        <div class="progress" aria-hidden="true"><span style="width:${Math.round((tried / QUICK.length) * 100)}%"></span></div>
        <p class="small faint" style="margin:8px 0 0">${times ? `${times} session${times === 1 ? '' : 's'} saved · ` : ''}${icon('lock', 'icon')} Saved only on this device.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="h-allquick">
      <h2 class="h3" id="h-allquick">Browse by topic</h2>
      <div class="options" role="group" aria-label="Topic">
        <button type="button" class="chip" data-topic="" aria-pressed="${String(!state.topic)}">All topics</button>
        ${TOPIC_IDS.map((t) => html`<button type="button" class="chip" data-topic="${t}" aria-pressed="${String(state.topic === t)}">${topicName(t)} <span class="chip-n">${count(t)}</span></button>`)}
        <button type="button" class="chip" data-fresh aria-pressed="${String(state.fresh)}">${icon('sparkle')} Not tried yet</button>
      </div>
      <p class="search-stats" data-count aria-live="polite"></p>
      <div data-list></div>
    </section>

    <p class="small faint tm-disclaimer">Each 2-minute exercise is a short version of a technique from CBT and related therapies. The research listed with it is about the full technique; the short version is a way to start practising, not a replacement for a full course of therapy. If something feels too much, stop and come back to it another time.</p>
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </div>`;

  const mount = (root) => {
    const draw = () => {
      let list = state.topic ? QUICK.filter((q) => q.topic === state.topic) : QUICK;
      if (state.fresh) list = list.filter((q) => !counts[q.id]);
      root.querySelector('[data-count]').textContent = `${list.length} ${state.fresh ? 'new ' : ''}exercise${list.length === 1 ? '' : 's'}${state.topic ? ` on ${topicPhrase(state.topic)}` : ''}`;
      const box = root.querySelector('[data-list]');
      if (!list.length) { box.innerHTML = String(html`<p class="empty-note">${state.fresh ? 'You’ve tried every one here — brilliant. Repeating a favourite is how a skill sticks.' : 'Nothing here yet.'}</p>`); return; }
      const groups = state.topic ? [[state.topic, list]] : TOPIC_IDS.map((t) => [t, list.filter((q) => q.topic === t)]).filter(([, l]) => l.length);
      box.innerHTML = String(html`${groups.map(([t, l]) => html`${state.topic ? '' : html`<h3 class="h4 tm-group" ${topicStyle(t)}><span class="area-dot" aria-hidden="true"></span>${topicName(t)}</h3>`}
        <ul class="tm-list">${l.map((q) => quickCard(q, { count: counts[q.id] || 0, showTopic: false }))}</ul>`)}`);
    };
    draw();
    const press = (sel, b) => root.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const offs = [
      on(root, 'click', '[data-topic]', (e, b) => { state.topic = b.dataset.topic; press('[data-topic]', b); draw(); }),
      on(root, 'click', '[data-fresh]', (e, b) => { state.fresh = !state.fresh; b.setAttribute('aria-pressed', String(state.fresh)); draw(); }),
      on(root, 'click', '[data-random]', () => {
        const pool = QUICK.filter((q) => (!state.topic || q.topic === state.topic) && q.id !== today.id);
        location.hash = `#/2min/${pool[Math.floor(Math.random() * pool.length)].id}`;
      }),
    ];
    return () => offs.forEach((f) => f());
  };
  return { title: '2-minute exercises', body, mount };
}

export async function quickView({ params }) {
  const q = QUICK_BY_ID[params.id];
  if (!q) return notFoundPage('Exercise', '#/2min', 'All 2-minute exercises');
  const total = quickSeconds(q);
  const history = store.query({ kind: 'quick', type: q.id });
  const read = q.read ? READ_BY_ID[q.read] : null;
  const ex = q.exercise ? EXERCISE_BY_ID[q.exercise] : null;
  const refs = (q.refs || []).map((id) => REF_BY_ID[id]).filter(Boolean);
  const counts = quickCounts();
  const more = pickSeeded(QUICK.filter((x) => x.topic === q.topic && x.id !== q.id), daySeed() + q.id.length, 3);
  const n = q.steps.length;
  const hasBreath = q.steps.some((st) => st[2]?.breath);
  const intro = `${n} steps · ${fmtClock(total)} in all. Read them through if you like, then press Start — the timer moves you from one step to the next.`;

  const body = html`<div class="container" ${topicStyle(q.topic)}>
    ${pageHead({ crumbs: [{ label: 'Explore', href: '#/explore' }, { label: '2-minute exercises', href: '#/2min' }, { label: topicName(q.topic), href: `#/2min?topic=${q.topic}` }], title: q.title, lede: q.summary })}
    <div class="meta tm-meta">${topicBadge(q.topic)}<span>${icon('timer', 'icon')} 2 minutes</span><span class="plain"><strong>When:</strong> ${q.when}</span>${history.length ? html`<span>${icon('check', 'icon')} Done ${history.length === 1 ? 'once' : `${history.length} times`}</span>` : ''}</div>

    <div class="grid-2 wide-left tm-layout">
      <section class="card qx-player" aria-labelledby="h-player">
        <h2 class="h3" id="h-player">${icon('play')} Guided timer</h2>
        <div class="qx-stage">
          <div class="qx-now" aria-live="polite" aria-atomic="true"><p class="eyebrow" data-stepno>Ready when you are</p><p class="qx-cue" data-now>${intro}</p></div>
          ${hasBreath ? html`<div class="pacer qx-pacer" data-pacer aria-hidden="true"><div class="pacer-ring" data-ring><div class="cue"><span data-cue>Ready</span><span class="count" data-count></span></div></div></div>` : ''}
          <div class="timer-display qx-clock" data-clock role="timer" aria-label="Time left">${fmtClock(total)}</div>
          <div class="progress qx-progress" aria-hidden="true"><span data-bar style="width:0%"></span></div>
        </div>
        <div class="cluster qx-controls">
          <button type="button" class="btn primary" data-start>${icon('play')} Start</button>
          <button type="button" class="btn" data-pause hidden>${icon('pause')} Pause</button>
          <button type="button" class="btn" data-skip hidden>Next step ${icon('arrow')}</button>
          <button type="button" class="btn ghost" data-stop hidden>${icon('stop')} Finish now</button>
        </div>
        <ol class="qx-steps" aria-label="Steps">${q.steps.map(([text, secs], i) => html`<li data-step="${i}"><span class="qx-num" aria-hidden="true">${i + 1}</span>
          <span class="qx-body"><span class="qx-text">${text}</span><span class="qx-secs">${secsLabel(secs)}</span><span class="qx-bar" aria-hidden="true"><span></span></span></span></li>`)}</ol>
        <div class="cluster qx-options">
          <label class="check small"><input type="checkbox" data-voice ${pref.get('2min:voice') === '1' ? 'checked' : ''}><span>Read each step aloud</span></label>
          <label class="check small"><input type="checkbox" data-chime ${pref.get('2min:chime') === '1' ? 'checked' : ''}><span>Soft chime between steps</span></label>
        </div>

        <form class="qx-after" data-after hidden>
          <h3 class="h4" tabindex="-1" data-after-head>${icon('sparkle')} Done. How do you feel now?</h3>
          <div class="options" role="group" aria-label="How do you feel now?">${FEELINGS.map(([v, l]) => html`<button type="button" class="chip" data-felt="${v}" aria-pressed="false">${l}</button>`)}</div>
          <div class="field" style="margin-top:12px"><label for="qx-note">${q.ask} <span class="faint">(optional)</span></label><textarea id="qx-note" rows="2" maxlength="1000"></textarea></div>
          <div class="cluster"><button class="btn primary" type="submit">${icon('check')} Save to my journal</button><button class="btn ghost" type="button" data-again>${icon('refresh')} Do it again</button></div>
          <p class="small faint" style="margin:10px 0 0">${icon('lock', 'icon')} Saved only in this browser.</p>
        </form>
        <div class="callout good qx-saved" data-saved hidden tabindex="-1"></div>
      </section>

      <aside class="stack">
        <div class="example-box tm-example"><div class="ex-head">${icon('sparkle')} Worked example: ${q.example.title}</div><p>${q.example.text}</p></div>
        <div class="card flat"><h3 class="h4">${icon('flask')} Why it works</h3><p class="small">${q.why}</p>
          ${refs.length ? html`<p class="small" style="margin:0"><strong>Studies:</strong> ${refs.map((r, i) => html`${i ? ' · ' : ''}<a href="#/research/${r.id}" title="${r.title}">${shortCite(r)}</a>`)}</p>` : ''}</div>
        <p class="tm-remember small">${icon('quote')}<span><span class="sr-only">Take-away: </span>${q.takeaway}</span></p>
        ${q.note ? html`<div class="callout warn small"><div class="callout-title">${icon('info')} Take care</div><p>${q.note}</p></div>` : ''}
        ${read ? html`<a class="card card-link tm-link" href="#/reads/${read.id}" ${topicStyle(read.topic)}><span class="eyebrow">${icon('book', 'icon')} 2-minute read</span><strong>${read.title}</strong><span class="small muted">${read.summary}</span></a>` : ''}
        ${ex ? html`<a class="card card-link tm-link" href="#/exercise/${ex.id}" ${topicStyle(ex.area)}><span class="eyebrow">${icon('tool', 'icon')} Go deeper · about ${ex.minutes} min</span><strong>${ex.title}</strong><span class="small muted">${ex.tagline}</span></a>` : ''}
        ${q.see ? html`<p style="margin:0"><a class="arrow-link small" href="${q.see.href}"><span>${q.see.label}</span>${icon('arrow')}</a></p>` : ''}
      </aside>
    </div>

    ${more.length ? html`<section class="section" aria-labelledby="h-more"><div class="section-head"><h2 class="h3" id="h-more">More two-minute exercises on ${topicPhrase(q.topic)}</h2><a class="arrow-link" href="#/2min?topic=${q.topic}"><span>See all</span>${icon('arrow')}</a></div>
      <ul class="tm-list">${more.map((x) => quickCard(x, { count: counts[x.id] || 0, showTopic: false }))}</ul></section>` : ''}
    <p class="small faint tm-disclaimer">A short version of a technique from CBT and related therapies. The studies are about the full technique; this is a way to start practising it. If it feels like too much, stop — you can always come back.</p>
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </div>`;

  const mount = (root) => {
    const $ = (s) => root.querySelector(s);
    const steps = [...root.querySelectorAll('[data-step]')];
    const ring = $('[data-ring]');
    const cue = (text, count = '') => { if (!hasBreath) return; $('[data-cue]').textContent = text; $('[data-count]').textContent = count; };
    const voiceOn = () => $('[data-voice]').checked;
    const chimeOn = () => $('[data-chime]').checked;
    let idx = -1, base = 0, since = 0, running = false, timer = null, phase = null, felt = '', spent = 0;

    const stepLen = (i) => q.steps[i][1];
    const stepElapsed = () => base + (running ? (performance.now() - since) / 1000 : 0);
    const left = () => { let s = Math.max(0, stepLen(idx) - stepElapsed()); for (let k = idx + 1; k < n; k++) s += stepLen(k); return s; };
    const setRing = (scale, secs) => { if (!ring) return; if (reduced()) { ring.style.transform = ''; return; } ring.style.transitionDuration = `${secs}s`; ring.style.transform = `scale(${scale})`; };
    const bar = (i, pct) => { steps[i].querySelector('.qx-bar span').style.width = `${pct}%`; };

    function controls(mode) {
      const live = mode === 'running' || mode === 'paused';
      $('[data-start]').hidden = live;
      $('[data-start]').innerHTML = String(mode === 'finished' ? html`${icon('refresh')} Start again` : html`${icon('play')} Start`);
      $('[data-pause]').hidden = !live;
      $('[data-pause]').innerHTML = String(mode === 'paused' ? html`${icon('play')} Resume` : html`${icon('pause')} Pause`);
      $('[data-skip]').hidden = !live;
      $('[data-stop]').hidden = !live;
      root.querySelector('.qx-player').dataset.mode = mode;
    }
    function show(i) {
      idx = i; base = 0; since = performance.now(); phase = null;
      steps.forEach((li, k) => {
        li.classList.toggle('on', k === i); li.classList.toggle('done', k < i);
        if (k === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        bar(k, k < i ? 100 : 0);
      });
      const [text, , opt] = q.steps[i];
      $('[data-stepno]').textContent = `Step ${i + 1} of ${n}`;
      $('[data-now]').textContent = text;
      if (!opt?.breath) { setRing(0.62, 0.6); cue(i > 0 && q.steps[i - 1][2]?.breath ? 'Breathe normally' : 'Get ready'); }
      if (i > 0 && chimeOn()) chime(587, 0.35);
      speak(text, voiceOn());
    }
    function pace(el, [inS, outS]) {
      const t = el % (inS + outS);
      const ph = t < inS ? 'in' : 'out';
      const count = String(Math.max(1, Math.ceil(ph === 'in' ? inS - t : inS + outS - t)));
      if (ph !== phase) {
        phase = ph;
        cue(ph === 'in' ? 'Breathe in' : 'Breathe out', count);
        setRing(ph === 'in' ? 1 : 0.62, ph === 'in' ? inS : outS);
      } else $('[data-count]').textContent = count;
    }
    function tick() {
      const el = stepElapsed();
      const len = stepLen(idx);
      bar(idx, Math.min(100, (el / len) * 100));
      $('[data-clock]').textContent = fmtClock(left());
      $('[data-bar]').style.width = `${Math.min(100, ((total - left()) / total) * 100)}%`;
      const opt = q.steps[idx][2];
      if (opt?.breath) pace(el, opt.breath);
      if (el >= len) { if (idx + 1 < n) show(idx + 1); else finish(true); }
    }
    const run = () => { running = true; since = performance.now(); clearInterval(timer); timer = setInterval(tick, 200); };
    function start() {
      reset(false);
      show(0); run(); controls('running');
      $('[data-pause]').focus({ preventScroll: true });
      // Bring the clock and the current step into view if starting scrolled the card partly off screen.
      const st = $('.qx-stage').getBoundingClientRect();
      if (st.top < 64 || $('.qx-controls').getBoundingClientRect().bottom > innerHeight) $('.qx-stage').scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      perf.event(`Started 2-minute exercise: ${q.title}`);
    }
    function pause() { base = stepElapsed(); running = false; clearInterval(timer); timer = null; controls('paused'); try { speechSynthesis.cancel(); } catch { /* ignore */ } }
    function resume() { run(); controls('running'); }
    function finish(complete) {
      if (idx < 0) return;
      spent = complete ? total : Math.round(total - left());
      clearInterval(timer); timer = null; running = false;
      if (complete) { steps.forEach((li, k) => { li.classList.remove('on'); li.classList.add('done'); li.removeAttribute('aria-current'); bar(k, 100); }); $('[data-clock]').textContent = '0:00'; $('[data-bar]').style.width = '100%'; }
      setRing(0.62, 1.2); cue(complete ? 'Well done' : 'Stopped');
      $('[data-stepno]').textContent = complete ? 'Two minutes are up' : 'Stopped early';
      $('[data-now]').textContent = complete ? `Well done. ${q.takeaway}` : 'That’s fine — any practice counts.';
      controls('finished');
      $('[data-after]').hidden = false;
      $('[data-saved]').hidden = true;
      if (chimeOn()) chime(523, 0.7);
      speak(complete ? 'Two minutes are up. Well done.' : '', voiceOn() && complete);
      $('[data-after-head]').focus();
    }
    function reset(focus = true) {
      clearInterval(timer); timer = null; running = false; idx = -1; base = 0; phase = null; felt = '';
      steps.forEach((li, k) => { li.classList.remove('on', 'done'); li.removeAttribute('aria-current'); bar(k, 0); });
      $('[data-clock]').textContent = fmtClock(total); $('[data-bar]').style.width = '0%';
      $('[data-stepno]').textContent = 'Ready when you are'; $('[data-now]').textContent = intro;
      setRing(0.62, 0.3); cue('Ready');
      $('[data-after]').hidden = true; $('[data-after]').reset(); $('[data-saved]').hidden = true;
      root.querySelectorAll('[data-felt]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      controls('idle');
      if (focus) $('[data-start]').focus();
    }

    const offs = [
      on(root, 'click', '[data-start]', start),
      on(root, 'click', '[data-pause]', () => (running ? pause() : resume())),
      on(root, 'click', '[data-skip]', () => { if (idx + 1 < n) { show(idx + 1); if (!running) run(); controls('running'); } else finish(true); }),
      on(root, 'click', '[data-stop]', () => finish(false)),
      on(root, 'click', '[data-again]', () => reset(true)),
      on(root, 'click', '[data-felt]', (e, b) => {
        felt = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.felt;
        root.querySelectorAll('[data-felt]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.felt === felt)));
      }),
      on(root, 'change', '[data-voice]', (e, c) => { pref.set('2min:voice', c.checked ? '1' : '0'); if (!c.checked) try { speechSynthesis.cancel(); } catch { /* ignore */ } }),
      on(root, 'change', '[data-chime]', (e, c) => pref.set('2min:chime', c.checked ? '1' : '0')),
      on(root, 'submit', '[data-after]', async (e, form) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        const note = form.querySelector('textarea').value.trim().slice(0, 1000);
        await store.add({ kind: 'quick', type: q.id, area: AREA_BY_ID[q.topic] ? q.topic : null,
          data: { felt: felt || null, note, seconds: spent }, metrics: { felt: felt === 'better' ? 1 : felt === 'same' ? 0 : felt === 'worse' ? -1 : null, seconds: spent } });
        btn.disabled = false;
        form.hidden = true;
        const box = $('[data-saved]');
        const other = pickSeeded(QUICK.filter((x) => x.topic === q.topic && x.id !== q.id), Date.now() & 0xffff, 1)[0];
        box.innerHTML = String(felt === 'worse'
          ? html`<div class="callout-title">${icon('check')} Saved. Thank you for trying.</div><p>Short exercises don’t always help straight away, and that’s useful to know too. If this is a hard moment, try a <a href="#/toolbox">quick tool for hard moments</a>, <a href="#/chat">talk it through</a> with the companion, or <a href="#/help">get support now</a>.</p>`
          : html`<div class="callout-title">${icon('check')} Saved to your journal</div><p>${q.takeaway}</p>
            <div class="cluster">${other ? html`<a class="btn small soft" href="#/2min/${other.id}">${icon('timer')} Try another: ${other.title}</a>` : ''}<a class="btn small ghost" href="#/journal">${icon('notebook')} Open journal</a></div>`);
        box.hidden = false;
        box.focus();
        if (felt !== 'worse') celebrateFrom(box, { count: 60 });
        toast('Saved — it stays on this device.');
      }),
    ];
    controls('idle');
    // Stop the timer and any speech when leaving the page.
    return () => {
      offs.forEach((f) => f());
      clearInterval(timer);
      try { speechSynthesis.cancel(); } catch { /* ignore */ }
    };
  };
  return { title: q.title, body, mount };
}
