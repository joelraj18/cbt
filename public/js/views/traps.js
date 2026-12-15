// Thinking traps: every trap with everyday examples (turn a card over for a balanced reply), questions to ask,
// lines to say to yourself, a private "check a thought" helper and a quick spot-the-trap practice.
import { html, on } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { THINKING_TRAPS } from '../data/learn.js';
import { TRAP_INFO, LIFE } from '../data/traps.js';
import { TRAP_BY_ID, TRAP_IDS, allExamples, examplesFor, detectTraps, practiceQuestion } from '../lib/traps.js';
import { trapLineObjects, countLines } from '../lib/selftalk.js';
import { detectCrisis } from '../lib/paths.js';
import { pageHead, cite, crisisCallout } from '../ui/components.js';
import { lineCard, getSelfTalk } from '../ui/selftalk.js';
import { exampleCard, trapStyle, flipCard } from '../ui/traps.js';
import { celebrateFrom, isReduced } from '../ui/motion.js';

const LIFE_IDS = new Set(LIFE.map(([k]) => k));
/** Examples shown at first, and how many each "Show more" adds. */
const PAGE = 12;

/** The chosen trap's examples, filtered by part of life when that filter has any. */
function examplesShown(state) {
  const mine = examplesFor({ trap: state.t });
  const life = state.life && mine.some((e) => e.life === state.life) ? state.life : '';
  return { mine, life, shown: life ? mine.filter((e) => e.life === life) : mine };
}

export async function trapsView({ query = {} } = {}) {
  const st = await getSelfTalk();
  const state = { t: TRAP_IDS.includes(query.t) ? query.t : TRAP_IDS[0], life: LIFE_IDS.has(query.life) ? query.life : '', more: 0 };
  const total = allExamples().length;
  const lineCount = countLines().trap;

  const tile = (t, i) => html`<li><button type="button" class="trap-tile" data-trap="${t.id}" aria-pressed="${String(t.id === state.t)}" style="${trapStyle(t.id)}">
    <span class="trap-num" aria-hidden="true">${i + 1}</span><span class="trap-tile-text"><strong>${t.name}</strong><span class="small">${t.simple}</span></span></button></li>`;

  const body = html`<div class="container">
    ${pageHead({ title: 'Thinking traps', lede: `${THINKING_TRAPS.length} habits of thought that make things look worse than they are, ${total} everyday examples with a kinder reply, and ${lineCount} lines to answer them.` })}
    <div class="callout info"><div class="callout-title">${icon('info')} What is a thinking trap?</div>
      <p style="margin:0">When we’re stressed or low, our minds take shortcuts that feel true but bend the facts — psychologists call them cognitive distortions ${cite('beck1976')}. Everyone falls into them, and they show up more when someone is depressed ${cite('bathina2021')}. The skill isn’t to stop having these thoughts. It’s to <strong>notice</strong> one, <strong>name</strong> it, and <strong>answer back</strong> with something more balanced ${cite('burns1980')}.</p></div>

    <div class="grid-2 section trap-tools">
      <section class="card" aria-labelledby="h-check">
        <h2 class="h3" id="h-check">${icon('search')} Check a thought</h2>
        <p class="small muted">Type a thought that’s bothering you. We’ll point out traps it might contain. Checked on your device — nothing is sent or saved.</p>
        <form data-check class="stack" style="--gap:10px">
          <label class="sr-only" for="tc-text">Your thought</label>
          <textarea id="tc-text" rows="3" maxlength="600" placeholder="e.g. I always mess things up and everyone thinks I’m useless."></textarea>
          <div class="cluster"><button class="btn primary" type="submit">${icon('sparkle')} Check it</button><button class="btn ghost" type="button" data-example-thought>Try an example</button></div>
        </form>
        <div data-check-out aria-live="polite"></div>
      </section>
      <section class="card practice" aria-labelledby="h-practice">
        <h2 class="h3" id="h-practice">${icon('target')} Spot the trap</h2>
        <div data-practice></div>
      </section>
    </div>

    <section class="section" aria-labelledby="h-traps">
      <div class="section-head"><h2 id="h-traps">The ${THINKING_TRAPS.length} traps</h2><span class="small muted">Choose one to see examples</span></div>
      <ul class="trap-tiles">${THINKING_TRAPS.map(tile)}</ul>
    </section>

    <div data-detail tabindex="-1">${detail(state, st)}</div>

    <section class="section" aria-labelledby="h-answer">
      <h2 class="h3" id="h-answer">${icon('check')} How to answer a trap, step by step</h2>
      <ol class="steps-list">
        <li><strong>Notice.</strong> A sudden drop in mood is a clue that a thought just went by. Ask: what was going through my mind?</li>
        <li><strong>Name it.</strong> “That’s mind reading.” Naming a trap puts a little distance between you and the thought.</li>
        <li><strong>Question it.</strong> Use the questions for that trap: what’s the evidence, what else could explain it, what would I tell a friend?</li>
        <li><strong>Answer back.</strong> Write a balanced thought you can mostly believe — not forced positivity. Rate how much you believe each thought before and after.</li>
        <li><strong>Act on it.</strong> Do one small thing the balanced thought suggests. Practising this way is how new thinking habits form ${cite('beck2020')}.</li>
      </ol>
      <div class="cluster"><a class="btn primary" href="#/exercise/thought-record?tab=do">${icon('edit')} Do a thought record</a><a class="btn" href="#/exercise/thinking-traps">Take the 14-question quiz</a><a class="btn ghost" href="#/lines">${icon('quote')} More things to say to yourself</a></div>
      <p class="small muted" style="margin-top:14px">${icon('phone', 'icon')} If your thoughts are about ending your life or harming yourself, these tools aren’t enough on their own. <a href="#/help">Get help now</a>.</p>
    </section>
  </div>`;

  const mount = (root) => {
    const out = root.querySelector('[data-check-out]');
    const detailEl = root.querySelector('[data-detail]');
    const smooth = () => (isReduced() ? 'auto' : 'smooth');
    const setUrl = () => { try { history.replaceState(null, '', `#/traps?t=${state.t}${state.life ? `&life=${state.life}` : ''}`); } catch { /* ignore */ } };
    const drawDetail = () => { detailEl.innerHTML = String(detail(state, st)); };
    const choose = (id, scroll = true) => {
      state.t = id; state.more = 0;
      root.querySelectorAll('[data-trap]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.trap === id)));
      drawDetail(); setUrl();
      if (scroll) { detailEl.scrollIntoView({ behavior: smooth(), block: 'start' }); detailEl.focus({ preventScroll: true }); }
    };

    // Spot the trap
    const quiz = { q: null, seen: new Set(), right: 0, asked: 0, streak: 0, best: 0, done: false };
    const prac = root.querySelector('[data-practice]');
    const ask = () => {
      quiz.q = practiceQuestion(Math.random, quiz.seen);
      quiz.seen.add(quiz.q.example.key); quiz.done = false;
      const e = quiz.q.example;
      prac.innerHTML = String(html`<p class="small muted practice-score">${quiz.asked ? `${quiz.right} of ${quiz.asked} right${quiz.streak > 1 ? ` · ${quiz.streak} in a row` : ''}` : 'Read the thought, then pick the trap it fits best.'}</p>
        <p class="exc-sit">${e.situation}</p><p class="exc-thought">${e.thought}</p>
        <div class="options practice-options" role="group" aria-label="Which thinking trap is this?">${quiz.q.options.map((id) => html`<button type="button" class="chip" data-ans="${id}">${TRAP_BY_ID[id].name}</button>`)}</div>
        <div data-feedback aria-live="polite"></div>`);
    };
    const answer = (b) => {
      if (quiz.done) return;
      quiz.done = true; quiz.asked++;
      const { answer: right, example: e } = quiz.q;
      const ok = b.dataset.ans === right;
      if (ok) { quiz.right++; quiz.streak++; quiz.best = Math.max(quiz.best, quiz.streak); } else quiz.streak = 0;
      prac.querySelectorAll('[data-ans]').forEach((x) => { x.disabled = true; x.classList.toggle('is-right', x.dataset.ans === right); x.classList.toggle('is-wrong', x === b && !ok); });
      const t = TRAP_BY_ID[right];
      prac.querySelector('[data-feedback]').innerHTML = String(html`<div class="practice-feedback ${ok ? 'good' : ''}">
        <p><strong>${ok ? (quiz.streak >= 3 ? `Yes! ${quiz.streak} in a row.` : 'Yes — well spotted.') : `This one is mostly ${t.name.toLowerCase()}.`}</strong> ${t.simple}</p>
        <p class="small"><strong>A balanced reply:</strong> ${e.balanced}</p>
        <div class="cluster"><button type="button" class="btn primary small" data-next>Next thought ${icon('arrow')}</button><button type="button" class="linklike small" data-trap-open="${right}">See all ${t.name.toLowerCase()} examples</button></div></div>`);
      prac.querySelector('[data-next]').focus({ preventScroll: true });
      if (ok && quiz.streak > 0 && quiz.streak % 5 === 0) celebrateFrom(b, { count: 120 });
    };
    ask();

    const check = (text) => {
      const t = text.trim();
      if (!t) { out.innerHTML = String(html`<p class="small muted">Write a thought first — even a few words.</p>`); return; }
      if (detectCrisis(t)) { out.innerHTML = String(html`<div class="check-out">${crisisCallout()}</div>`); return; }
      const found = detectTraps(t, 3);
      if (!found.length) {
        out.innerHTML = String(html`<div class="check-out"><p><strong>No obvious trap words.</strong> Traps are about meaning, not just words, so it’s still worth asking:</p>
          <ul class="small"><li>Is this a fact, or a feeling or guess?</li><li>What would I say to a friend who thought this?</li><li>Is there a more balanced way to see it?</li></ul>
          <p class="small" style="margin:0"><a href="#/exercise/thought-record?tab=do">Work it through in a thought record →</a></p></div>`);
        return;
      }
      const top = found[0];
      const line = trapLineObjects(top.id)[Math.floor(Math.random() * TRAP_INFO[top.id].lines.length)];
      out.innerHTML = String(html`<div class="check-out"><p>This thought <strong>might</strong> include:</p>
        <ul class="found-traps">${found.map((f) => html`<li style="${trapStyle(f.id)}"><div><strong>${f.name}</strong> <span class="small muted">— you wrote “${f.hits.slice(0, 2).join('”, “')}”</span></div>
          <p class="small" style="margin:2px 0 4px">${TRAP_INFO[f.id].questions[0]}</p>
          <button type="button" class="linklike small" data-trap-open="${f.id}">See examples and lines</button></li>`)}</ul>
        <p class="small muted" style="margin:10px 0 4px">Something you could say to yourself instead:</p>
        <ul class="line-grid">${lineCard(line, st, { meta: false })}</ul></div>`);
    };

    const examples = ['Nobody ever replies to me, they must think I’m boring.', 'If I don’t get this perfect, it’s a total failure.', 'What if I mess up the interview? It’ll be a disaster.', 'I feel useless, so I must be useless.', 'Everyone else has their life sorted except me.', 'I’ve had a hard week, I deserve to skip it just this once.'];
    let exI = Math.floor(Math.random() * examples.length);

    const offs = [
      on(root, 'click', '[data-trap]', (e, b) => choose(b.dataset.trap)),
      on(root, 'click', '[data-trap-open]', (e, b) => choose(b.dataset.trapOpen)),
      on(root, 'click', '[data-life]', (e, b) => {
        state.life = b.dataset.life; state.more = 0; setUrl();
        drawDetail();
        detailEl.querySelector(`[data-life="${state.life}"]`)?.focus({ preventScroll: true });
      }),
      // Show the next batch of examples. New cards follow "Show all balanced thoughts", and focus moves to the first of them.
      on(root, 'click', '[data-more]', (e, b) => {
        const grid = detailEl.querySelector('[data-exc-grid]');
        const { shown } = examplesShown(state);
        const have = grid.children.length;
        const batch = shown.slice(have, have + PAGE);
        if (!batch.length) return;
        grid.insertAdjacentHTML('beforeend', batch.map((x) => String(exampleCard(x))).join(''));
        state.more = have + batch.length;
        const added = [...grid.children].slice(have);
        if (detailEl.querySelector('[data-flip-all]')?.getAttribute('aria-pressed') === 'true') added.forEach((c) => flipCard(c, true));
        const left = shown.length - state.more;
        if (left > 0) {
          b.querySelector('[data-more-label]').textContent = `Show ${Math.min(PAGE, left)} more`;
          detailEl.querySelector('[data-more-count]').textContent = `Showing ${state.more} of ${shown.length}`;
        }
        added[0].tabIndex = -1;
        added[0].focus({ preventScroll: true });
        added[0].scrollIntoView({ behavior: smooth(), block: 'nearest' });
        if (left <= 0) b.closest('.exc-more')?.remove();
      }),
      on(root, 'click', '[data-flip-all]', (e, b) => {
        const toBack = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(toBack));
        b.lastChild.textContent = toBack ? ' Show the trapped thoughts' : ' Show all balanced thoughts';
        detailEl.querySelectorAll('.exc').forEach((c) => flipCard(c, toBack));
      }),
      on(root, 'click', '[data-step-trap]', (e, b) => {
        const i = TRAP_IDS.indexOf(state.t) + Number(b.dataset.stepTrap);
        choose(TRAP_IDS[(i + TRAP_IDS.length) % TRAP_IDS.length]);
      }),
      on(root, 'click', '[data-ans]', (e, b) => answer(b)),
      on(root, 'click', '[data-next]', () => { ask(); prac.querySelector('[data-ans]')?.focus({ preventScroll: true }); }),
      on(root, 'submit', '[data-check]', (e, f) => { e.preventDefault(); check(f.querySelector('textarea').value); }),
      on(root, 'click', '[data-example-thought]', () => {
        const ta = root.querySelector('#tc-text');
        ta.value = examples[exI++ % examples.length];
        check(ta.value);
      }),
    ];
    if (query.t) setTimeout(() => detailEl.scrollIntoView({ block: 'start' }), 60);
    return () => offs.forEach((f) => f());
  };

  return { title: 'Thinking traps', body, mount };
}

/** The chosen trap: what it is, questions, words to listen for, examples (filtered by life area) and lines. */
function detail(state, st) {
  const t = TRAP_BY_ID[state.t];
  const info = TRAP_INFO[state.t];
  const i = TRAP_IDS.indexOf(state.t);
  const { mine, life, shown } = examplesShown(state);
  const count = (k) => mine.filter((e) => e.life === k).length;
  const visible = shown.slice(0, Math.max(PAGE, state.more || 0));
  const left = shown.length - visible.length;
  const prev = TRAP_BY_ID[TRAP_IDS[(i - 1 + TRAP_IDS.length) % TRAP_IDS.length]];
  const next = TRAP_BY_ID[TRAP_IDS[(i + 1) % TRAP_IDS.length]];
  return html`<article class="trap-detail card section" style="${trapStyle(state.t)}" aria-labelledby="h-trap">
    <header class="trap-head"><span class="trap-num lg" aria-hidden="true">${i + 1}</span>
      <div><p class="eyebrow" style="margin:0">Thinking trap ${i + 1} of ${TRAP_IDS.length}</p><h2 id="h-trap" style="margin:2px 0 4px">${t.name}</h2>
      <p class="small muted" style="margin:0">Also called: ${info.aka.join(' · ')}</p></div></header>
    <p class="lead" style="margin-top:14px">${t.simple}</p>
    <p>${info.why}</p>
    <div class="grid-2 trap-facts">
      <div class="trap-box"><h3 class="h4">${icon('chat')} Ask yourself</h3><ul>${info.questions.map((q) => html`<li>${q}</li>`)}</ul></div>
      <div class="trap-box"><h3 class="h4">${icon('search')} Words that can give it away</h3><p class="trap-signs">${info.signs.map((s) => html`<span class="sign">${s}</span>`)}</p>
        <p class="small muted" style="margin:8px 0 0">Example: <em>${t.example}</em></p></div>
    </div>
    <div class="section-head trap-ex-head"><h3 class="h4" style="margin:0">${icon('notebook')} ${shown.length} everyday examples</h3>
      <button type="button" class="btn small soft" data-flip-all aria-pressed="false">${icon('refresh')}<span> Show all balanced thoughts</span></button></div>
    <div class="options life-chips" role="group" aria-label="Filter examples by part of life">
      <button type="button" class="chip" data-life="" aria-pressed="${String(!life)}">All (${mine.length})</button>
      ${LIFE.filter(([k]) => count(k)).map(([k, name]) => html`<button type="button" class="chip" data-life="${k}" aria-pressed="${String(life === k)}">${name} (${count(k)})</button>`)}
    </div>
    <ul class="exc-grid" data-exc-grid>${visible.map((e) => exampleCard(e))}</ul>
    ${left > 0 ? html`<div class="exc-more"><button type="button" class="btn soft" data-more aria-describedby="exc-more-count">${icon('plus')}<span data-more-label>Show ${Math.min(PAGE, left)} more</span></button>
      <span class="small muted" id="exc-more-count" data-more-count>Showing ${visible.length} of ${shown.length}</span></div>` : ''}
    <h3 class="h4" style="margin-top:22px">${icon('quote')} Say this to yourself</h3>
    <ul class="line-grid">${trapLineObjects(state.t).map((l) => lineCard(l, st, { meta: false }))}</ul>
    <nav class="trap-pager" aria-label="Other thinking traps">
      <button type="button" class="btn ghost" data-step-trap="-1">${icon('back')} ${prev.name}</button>
      <button type="button" class="btn ghost" data-step-trap="1">${next.name} ${icon('arrow')}</button>
    </nav>
  </article>`;
}
