// "Find my path": a short, kind, adaptive conversation that recommends a path of levels.
// One question per screen, big answers, "why I'm asking" with the research, Back and Skip on every step,
// and a safety screen whenever someone may be at risk. Free text is understood on this device only.
import { html, on, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { celebrate } from '../ui/motion.js';
import { go } from '../core/router.js';
import { perf } from '../core/perf.js';
import { QUESTIONS, CONCERNS } from '../data/pathfinder.js';
import { nextQuestion, questionsEstimate, recommendPaths, buildPath, interpretText, phq2, gad2, mainArea } from '../lib/paths.js';
import { cite } from '../ui/components.js';
import { getSelfTalk } from '../ui/selftalk.js';
import { sectionLines, voice } from '../lib/selftalk.js';
import { startPath } from './path.js';

const KEY = 'cbt:pathfinder';
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; } };
// Only choices are kept (so Back and reload work). Your own words — and the words picked out of them — are never stored.
const save = (s) => {
  try {
    const { freeText, reading, ...rest } = s; // eslint-disable-line no-unused-vars
    const safeReading = reading ? { lowEnergy: !!reading.lowEnergy, areas: (reading.areas || []).map(({ area, score }) => ({ area, score, words: [] })) } : null;
    sessionStorage.setItem(KEY, JSON.stringify({ ...rest, reading: safeReading }));
  } catch { /* private mode: keep in memory only */ }
};
const clear = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
const cites = (ids) => html`${(ids || []).map((id) => html` ${cite(id)}`)}`;
const KIND_LABEL = { gentle: 'Gentle start', quick: 'Quick start', course: 'CBT course', program: 'Daily programme' };

function profileOf(a) {
  return { feeling: a.feeling ?? null, concerns: a.concerns || [], main: mainArea(a), phq2: phq2(a), gad2: gad2(a), impact: a.impact ?? null, time: a.time ?? null, style: a.style ?? null, lowEnergy: !!a.lowEnergy };
}

export async function startView({ query = {} } = {}) {
  let s = (!query.restart && load()) || { answers: {}, history: [], screen: 'intro' };
  if (query.restart) clear();
  const talk = await getSelfTalk();
  const startLine = sectionLines('start', 1)[0];
  if (query.mode === 'gentle' && s.screen === 'intro' && !Object.keys(s.answers).length) s.gentleDoor = true;

  const body = html`<div class="container finder-wrap"><div class="finder" data-finder aria-live="polite"></div></div>`;
  const mount = (root) => {
    const box = root.querySelector('[data-finder]');
    const set = (patch) => { s = { ...s, ...patch }; save(s); draw(); };
    const answer = (qid, value) => {
      s.history = [...s.history, { answers: { ...s.answers }, screen: s.screen }];
      s.answers = { ...s.answers, [qid]: value };
      advance();
    };
    const advance = () => {
      const q = nextQuestion(s.answers);
      set({ screen: q === null ? 'result' : q === 'crisis' ? 'crisis' : 'q:' + q });
    };
    const back = () => {
      const prev = s.history.at(-1);
      if (!prev) { set({ screen: 'intro' }); return; }
      set({ answers: prev.answers, screen: prev.screen, history: s.history.slice(0, -1) });
    };

    function focusHeading() { const h = box.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } box.scrollIntoView({ block: 'start' }); }

    function topBar(k, n) {
      const pctDone = Math.min(100, Math.round((k / n) * 100));
      return html`<div class="finder-top"><button class="btn ghost small" type="button" data-back>${icon('back')} Back</button>
        <div class="finder-progress" role="progressbar" aria-label="Question ${k} of about ${n}" aria-valuenow="${k}" aria-valuemin="1" aria-valuemax="${n}"><span style="width:${pctDone}%"></span></div>
        <span class="small faint">${k} of ~${n}</span></div>`;
    }

    function introScreen() {
      return html`<div class="finder-card intro">
        <span class="guide-mark" aria-hidden="true">${icon('sparkle')}</span>
        <p class="eyebrow">Find my path</p>
        <h1 class="display-sm">${s.gentleDoor ? 'Let’s go gently.' : 'Let’s find a path that fits you.'}</h1>
        <p class="lead">${s.gentleDoor ? 'I’ll ask a few short, simple questions — you can skip any of them. Then I’ll suggest small steps that feel doable today.' : 'I’ll ask a few short questions — about 2 minutes. You can skip any of them, and your answers stay on this device.'}</p>
        ${startLine ? html`<p class="finder-line">${icon('quote')}<span>${voice(startLine.text, talk)}</span></p>` : ''}
        <div class="cluster" style="margin-top:22px"><button class="btn primary lg" type="button" data-begin>Let’s start ${icon('arrow')}</button><a class="btn ghost lg" href="#/path?choose=1">I’d rather choose myself</a></div>
        <p class="small muted" style="margin-top:22px">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a>.</p></div>`;
    }

    function questionScreen(qid) {
      const Q = QUESTIONS[qid];
      const a = s.answers;
      const n = questionsEstimate(a);
      const k = Math.min(n, s.history.length + 1);
      let options = Q.options || [];
      if (qid === 'main') options = (a.concerns || []).filter((c) => CONCERNS.find((x) => x.value === c) && c !== 'unsure' && c !== 'wellbeing').map((c) => CONCERNS.find((x) => x.value === c));
      const multi = !!Q.multi;
      const chosen = new Set(multi ? (s.pending || a[qid] || []) : []);
      return html`<div class="finder-card">
        ${topBar(k, n)}
        <h1 class="q-text">${Q.text}</h1>
        ${Q.help ? html`<p class="muted" style="margin:-4px 0 18px">${Q.help}</p>` : ''}
        <div class="answers ${multi ? 'multi' : ''} ${options.length === 5 && qid === 'feeling' ? 'scale' : ''}" role="group" aria-label="Answers">
          ${options.map((o) => html`<button type="button" class="answer" data-answer="${o.value}" ${multi ? html`aria-pressed="${String(chosen.has(o.value))}"` : ''}>${o.icon ? icon(o.icon) : ''}<span>${o.label}</span></button>`)}
        </div>
        ${multi ? html`<div class="cluster" style="margin-top:16px"><button class="btn primary" type="button" data-continue ${chosen.size ? '' : html`disabled`}>Continue ${icon('arrow')}</button><button class="btn ghost" type="button" data-freetext>${icon('edit')} Describe it in my own words</button></div>` : ''}
        <div class="finder-foot">
          <details class="why"><summary>Why I’m asking</summary><p class="small" style="margin:8px 0 0">${Q.why}${cites(Q.refs)}</p></details>
          <button class="btn ghost small" type="button" data-skip="${qid}">Skip</button>
        </div></div>`;
    }

    function freeTextScreen() {
      return html`<div class="finder-card">
        ${topBar(Math.min(questionsEstimate(s.answers), s.history.length + 1), questionsEstimate(s.answers))}
        <h1 class="q-text">In your own words, what’s been going on?</h1>
        <p class="muted" style="margin:-4px 0 14px">A sentence or two is plenty. I read it here on your device — it isn’t sent or saved anywhere.</p>
        <label class="sr-only" for="ft-text">Describe what’s been going on</label>
        <textarea id="ft-text" rows="4" maxlength="2000" placeholder="e.g. I’ve felt flat and tired for weeks, and I keep putting things off at work.">${s.freeText || ''}</textarea>
        <div class="cluster" style="margin-top:14px"><button class="btn primary" type="button" data-ft-go>Continue ${icon('arrow')}</button><button class="btn ghost" type="button" data-ft-cancel>Choose from the list instead</button></div></div>`;
    }

    function readBackScreen() {
      const r = s.reading || { areas: [] };
      const picked = new Set(s.pending || r.areas.slice(0, 2).map((x) => x.area));
      const opts = CONCERNS.filter((c) => c.value !== 'unsure');
      const heard = r.areas.flatMap((x) => x.words).slice(0, 6);
      return html`<div class="finder-card">
        ${topBar(Math.min(questionsEstimate(s.answers), s.history.length + 1), questionsEstimate(s.answers))}
        <h1 class="q-text">Thanks for telling me.</h1>
        <p class="muted" style="margin:-4px 0 14px">${r.areas.length ? html`It sounds like this is mostly about the highlighted ${r.areas.length > 1 ? 'areas' : 'area'} below. Change anything that doesn’t fit.` : 'I couldn’t quite tell which area this is about — that’s okay. Choose what fits, or continue and I’ll ask two quick questions.'}</p>
        <div class="answers multi" role="group" aria-label="Areas">${opts.map((o) => html`<button type="button" class="answer" data-pick="${o.value}" aria-pressed="${String(picked.has(o.value))}">${icon(o.icon)}<span>${o.label}</span></button>`)}</div>
        ${heard.length || r.lowEnergy ? html`<p class="small faint" style="margin:12px 0 0">${heard.length ? html`I noticed: ${heard.map((w, i) => html`${i ? ', ' : ''}“${w}”`)}. ` : ''}${r.lowEnergy ? 'You mentioned feeling tired, so I’ll keep the steps small.' : ''}</p>` : ''}
        <div class="cluster" style="margin-top:16px"><button class="btn primary" type="button" data-readback-go>${picked.size ? 'That’s right — continue' : 'Continue'} ${icon('arrow')}</button><button class="btn ghost" type="button" data-freetext>Write it again</button></div></div>`;
    }

    function crisisScreen() {
      return html`<div class="finder-card crisis-card">
        <span class="guide-mark danger" aria-hidden="true">${icon('phone')}</span>
        <h1 class="display-sm">Thank you for telling me. You deserve support right now.</h1>
        <p class="lead">If you might act on these thoughts, please call your local emergency number now — for example 911, 999, 112 or 000.</p>
        <div class="stack" style="--gap:10px;margin-top:18px">
          <a class="btn danger lg block" href="#/help">${icon('phone')} Find a crisis line near you</a>
          <a class="btn lg block" href="#/help">${icon('shield')} Make a safety plan</a>
          <a class="btn ghost lg block" href="#/exercise/paced-breathing?tab=do">${icon('leaf')} Breathe slowly with me for a minute</a>
        </div>
        <p class="small muted" style="margin-top:18px">Talking about these thoughts helps — it doesn’t make them worse ${cite('dazzi2014')}. When you feel safe, I’ll help you find a gentle path.</p>
        <button class="btn" type="button" data-safe-now>${icon('check')} I’m safe for now — continue gently</button></div>`;
    }

    function resultScreen() {
      const rec = recommendPaths(s.answers);
      const primary = s.chosenSpec || rec.primary;
      const p = buildPath(primary);
      const showLevels = p.levels.slice(0, 6);
      return html`<div class="finder-card result">
        <p class="eyebrow">${s.chosenSpec ? 'Your chosen path' : 'Your recommended path'} · ${KIND_LABEL[primary.kind]}</p>
        <h1 class="display-sm">${p.title}</h1>
        <p class="lead">${p.summary}</p>
        <ol class="level-preview">${showLevels.map((l, i) => html`<li><span class="lp-num">${i + 1}</span><span class="lp-title">${l.title}</span><span class="lp-min">${l.minutes} min</span></li>`)}${p.levels.length > 6 ? html`<li class="more"><span class="lp-num">…</span><span class="lp-title">and ${p.levels.length - 6} more levels</span></li>` : ''}</ol>
        ${!s.chosenSpec && rec.reasons.length ? html`<div class="why-box"><h2 class="h4">Why this path</h2><ul>${rec.reasons.map((r) => html`<li>${r.text}${cites(r.refs)}</li>`)}</ul></div>` : ''}
        ${rec.support ? html`<div class="callout warn" style="margin:16px 0 0"><div class="callout-title">${rec.support.title}</div><p style="margin:0">${rec.support.text}${cites(rec.support.refs)}</p></div>` : ''}
        ${s.answers.safety === 'skipped' ? html`<p class="small muted" style="margin-top:12px">If you ever feel unsafe, <a href="#/help">Get help now</a> is always at the top of the page.</p>` : ''}
        <div class="cluster" style="margin-top:22px"><button class="btn primary lg" type="button" data-accept>${icon('check')} Yes, start this path</button><button class="btn lg" type="button" data-others aria-expanded="${String(!!s.showOthers)}">Show me other paths</button></div>
        ${s.showOthers ? html`<div class="grid others" style="--min:220px;margin-top:16px">${[rec.primary, ...rec.alternatives].filter((x) => x.id !== primary.id).slice(0, 4).map((alt) => { const ap = buildPath(alt); return ap ? html`<button type="button" class="option-mini" data-choose="${alt.id}"><span class="kind-tag">${KIND_LABEL[alt.kind]}</span><strong>${ap.title}</strong><span class="small muted">${ap.levels.length} levels · ~${ap.minutesPerDay} min</span></button>` : ''; })}</div>` : ''}
        <p class="small muted" style="margin-top:18px">Not quite right? <button class="linklike" type="button" data-freetext>Tell me how you feel in your own words</button> · <button class="linklike" type="button" data-restart>Answer again</button> · <a href="#/path?choose=1">Browse all paths</a></p></div>`;
    }

    function draw() {
      const sc = s.screen;
      box.innerHTML = String(sc === 'intro' ? introScreen() : sc === 'crisis' ? crisisScreen() : sc === 'free' ? freeTextScreen() : sc === 'readback' ? readBackScreen() : sc === 'result' ? resultScreen() : sc.startsWith('q:') ? questionScreen(sc.slice(2)) : introScreen());
      focusHeading();
    }

    const offs = [
      on(box, 'click', '[data-begin]', () => { s.history = [{ answers: {}, screen: 'intro' }]; advance(); perf.event('Started Find my path'); }),
      on(box, 'click', '[data-back]', back),
      on(box, 'click', '[data-answer]', (e, b) => {
        const qid = s.screen.slice(2);
        const Q = QUESTIONS[qid];
        if (Q?.multi) {
          const cur = new Set(s.pending || s.answers[qid] || []);
          const v = b.dataset.answer;
          if (cur.has(v)) cur.delete(v); else { cur.add(v); if (v === 'unsure' || v === 'wellbeing') [...cur].forEach((x) => { if (x !== v) cur.delete(x); }); else { cur.delete('unsure'); cur.delete('wellbeing'); } }
          set({ pending: [...cur] });
          return;
        }
        const raw = b.dataset.answer;
        const opt = (Q?.options || []).find((o) => String(o.value) === raw);
        answer(qid, opt && typeof opt.value === 'number' ? opt.value : raw);
      }),
      on(box, 'click', '[data-continue]', () => { const qid = s.screen.slice(2); const v = s.pending || []; s.pending = null; if (v.length) answer(qid, v); }),
      on(box, 'click', '[data-skip]', (e, b) => {
        const qid = b.dataset.skip;
        const defaults = { feeling: 3, safety: 'skipped', concerns: ['unsure'], main: (s.answers.concerns || []).find((c) => c !== 'unsure') || 'wellbeing', impact: 'skip', time: 'short', style: 'skip', phq2a: 'skip', phq2b: 'skip', gad2a: 'skip', gad2b: 'skip' };
        s.pending = null;
        answer(qid, defaults[qid] ?? 'skip');
      }),
      on(box, 'click', '[data-freetext]', () => set({ screen: 'free', pending: null })),
      on(box, 'click', '[data-ft-cancel]', () => set({ screen: 'q:concerns' })),
      on(box, 'click', '[data-ft-go]', () => {
        const text = box.querySelector('#ft-text').value;
        const r = interpretText(text);
        perf.event('Read your words on this device', 0, `${r.areas.length} areas recognised`);
        if (r.crisis) { s.history = [...s.history, { answers: { ...s.answers }, screen: 'free' }]; set({ answers: { ...s.answers, crisisText: true }, screen: 'crisis', freeText: text }); return; }
        set({ screen: 'readback', reading: { areas: r.areas, lowEnergy: r.lowEnergy }, freeText: text, pending: r.areas.slice(0, 2).map((x) => x.area), answers: { ...s.answers, lowEnergy: r.lowEnergy || s.answers.lowEnergy } });
      }),
      on(box, 'click', '[data-pick]', (e, b) => { const cur = new Set(s.pending || []); const v = b.dataset.pick; if (cur.has(v)) cur.delete(v); else { cur.add(v); if (v === 'wellbeing') [...cur].forEach((x) => { if (x !== v) cur.delete(x); }); else cur.delete('wellbeing'); } set({ pending: [...cur] }); }),
      on(box, 'click', '[data-readback-go]', () => {
        const v = (s.pending && s.pending.length ? s.pending : ['unsure']);
        s.pending = null;
        if (s.answers.lowEnergy && s.answers.time == null) s.answers.time = 'tiny';
        answer('concerns', v);
      }),
      on(box, 'click', '[data-safe-now]', () => { s.history = [...s.history, { answers: { ...s.answers }, screen: 'crisis' }]; s.answers = { ...s.answers, safetyAck: true, crisisText: false }; advance(); }),
      on(box, 'click', '[data-others]', () => set({ showOthers: !s.showOthers })),
      on(box, 'click', '[data-choose]', (e, b) => { const rec = recommendPaths(s.answers); const spec = [rec.primary, ...rec.alternatives].find((x) => x.id === b.dataset.choose); if (spec) set({ chosenSpec: spec, showOthers: false }); }),
      on(box, 'click', '[data-restart]', () => { clear(); s = { answers: {}, history: [], screen: 'intro' }; draw(); }),
      on(box, 'click', '[data-accept]', async (e, b) => {
        const rec = recommendPaths(s.answers);
        const spec = s.chosenSpec || rec.primary;
        b.disabled = true;
        if (await startPath(spec, profileOf(s.answers))) { clear(); toast('Your path is ready.'); celebrate({ count: 120 }); go('/path', { started: '1' }); }
        else b.disabled = false;
      }),
    ];
    draw();
    return () => offs.forEach((f) => f());
  };
  return { title: 'Find my path', body, mount };
}

