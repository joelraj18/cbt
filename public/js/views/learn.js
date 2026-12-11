import { html, raw } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { CBT_GUIDE, MISTAKE_CYCLE, THINKING_TRAPS, GLOSSARY, FAQ, EVIDENCE_POINTS } from '../data/learn.js';
import { AREAS, LEVELS } from '../data/areas.js';
import { pageHead, adSlot, levelBadge, shortCite, REF_BY_ID, cite } from '../ui/components.js';
import { sectionTalk } from '../ui/selftalk.js';
import { cycleBlock, mountCycles } from '../ui/cycle.js';
import { countLines } from '../lib/selftalk.js';
import { allExamples } from '../lib/traps.js';
import { READS, READ_BY_ID } from '../data/reads/index.js';
import { getReadsDone, readCard } from '../ui/twomin.js';

/** Three reads that make a good first round: the core idea, the action loop and the alarm. */
const LEARN_READS = ['thoughts-are-guesses', 'motivation-follows-action', 'anxiety-is-an-alarm'];

export async function learnView({ query }) {
  const cycles = [MISTAKE_CYCLE, ...AREAS.map((a) => ({ id: a.id, name: a.short, ...a.cycle }))];
  const paras = (g) => g.body.map((p) => (p.trim().startsWith('<') ? raw(p) : html`<p>${raw(p)}</p>`));
  const section = (g) => html`<section class="section" id="s-${g.id}"><h2>${g.title}</h2>${paras(g)}</section>`;
  const fold = (id, title, inner) => html`<details class="card flat fold" id="s-${id}"><summary><h3 class="h4">${title}</h3></summary>${inner}</details>`;
  const [what, idea, ...rest] = CBT_GUIDE;
  const readsDone = await getReadsDone();
  const talk = await sectionTalk('learn');
  const body = html`<div class="container narrow">
    ${pageHead({ title: 'What is CBT? A plain-language guide', lede: 'A practical, down-to-earth explanation of Cognitive Behavioural Therapy — with everyday examples — so you can decide whether it is right for you.' })}
    ${section(what)}
    ${section(idea)}
    <div style="margin:8px 0 12px">${cycleBlock(cycles, { id: 'learn', intro: 'Choose an example. Click any box to highlight it, then switch to <strong>Breaking it with CBT</strong> to see how a different thought or action changes everything that follows.' })}</div>

    <section class="section" aria-labelledby="h-reads"><div class="section-head"><h2 id="h-reads">Short on time? Two-minute reads</h2><a class="arrow-link" href="#/reads"><span>All ${READS.length} reads</span>${icon('arrow')}</a></div>
      <p class="muted">Each one explains a single idea with an everyday example and one small thing to try.</p>
      <ul class="tm-list">${LEARN_READS.map((id) => readCard(READ_BY_ID[id], { done: !!readsDone[id] }))}</ul>
    </section>

    <section class="section" aria-labelledby="h-deeper"><h2 id="h-deeper">Go deeper, when you’re ready</h2>
      <p class="muted">Open whatever you’re curious about — there’s no need to read it all.</p>
      <div class="stack" style="--gap:12px">
        ${rest.map((g) => fold(g.id, g.title, paras(g)))}
        ${fold('traps', `The ${THINKING_TRAPS.length} thinking traps`, html`<p class="muted">Everyone falls into these sometimes — especially when stressed or low. They even show up in everyday language, and more often when someone is depressed ${cite('bathina2021')}; jumping to the worst case is common to many different problems ${cite('gellatly2016')}. Naming them makes them easier to question. <a href="#/traps">See ${allExamples().length} everyday examples and practise spotting them →</a></p>
      <div class="grid" style="--min:260px">${THINKING_TRAPS.map((t) => html`<div class="card flat"><h3 style="font-size:1rem"><a href="#/traps?t=${t.id}">${t.name}</a></h3><p class="small" style="margin:0 0 6px">${t.simple}</p><p class="small muted" style="margin:0 0 6px"><em>${t.example}</em></p><p class="small" style="margin:0"><strong>Ask yourself:</strong> ${t.question}</p></div>`)}</div>`)}
        ${fold('selftalk', 'Helpful self-talk (and why big affirmations can backfire)', html`<p>What you say to yourself in a hard moment matters — but it has to be believable. When people with low self-esteem repeated “I’m a lovable person”, they felt <em>worse</em> ${cite('wood2009')}. Balanced lines work better: they admit the difficulty and point to a next step.</p>
      <div class="compare-lines"><div class="cl-bad"><strong>Instead of</strong><p>“I’m amazing and nothing can stop me.”</p><p>“Everything will be fine.”</p></div><div class="cl-good"><strong>Try</strong><p>“This is hard, and I’ve handled hard things before.”</p><p>“I don’t have to feel ready. I just have to start small.”</p></div></div>
      <p>Two more tricks with good evidence: short <em>instructions</em> to yourself (“Next: open the file”) improve performance ${cite('hatzigeorgiadis2011')}, and talking to yourself by name (“You can do this, Sam”) helps you step back from stress ${cite('kross2014')}.</p>
      <p style="margin:0"><a class="btn soft" href="#/lines">${icon('quote')} Browse ${countLines().total} lines to say to yourself</a></p>`)}
        ${fold('evidence', 'The evidence, in brief', html`
      <div class="stack">${EVIDENCE_POINTS.map((p) => html`<div class="card flat"><h3>${p.title}</h3><p class="small">${p.text}</p><p class="small" style="margin:0">${p.refs.map((r, i) => html`${i ? ' · ' : ''}<a href="#/research/${r}">${shortCite(REF_BY_ID[r])}</a>`)}</p></div>`)}</div>
      <h3 style="margin-top:20px">How we grade each exercise</h3><div class="stack" style="--gap:8px">${Object.entries(LEVELS).map(([k, v]) => html`<div class="cluster" style="--gap:10px">${levelBadge(k)}<span class="small muted">${v.desc}</span></div>`)}</div>`)}
        ${fold('glossary', 'Glossary', html`<dl class="kv">${GLOSSARY.slice().sort((a, b) => a.term.localeCompare(b.term)).map((g) => html`<dt>${g.term}</dt><dd>${g.def}</dd>`)}</dl>`)}
        ${fold('faq', 'Frequently asked questions', html`<div class="stack">${FAQ.map((f) => html`<details class="more"><summary>${f.q}</summary><p style="margin:0">${f.a}</p></details>`)}</div>`)}
      </div>
    </section>

    ${adSlot('inArticle')}

    ${talk}

    <div class="callout info section"><div class="callout-title">${icon('play')} Ready to try it?</div><p style="margin:0 0 10px">Answer a few short questions and get your own path of small, proven steps — or browse the topics yourself.</p><div class="cluster"><a class="btn primary" href="#/start">${icon('sparkle')} Find my path</a><a class="btn" href="#/explore">Explore topics</a></div></div>
  </div>`;
  return {
    title: 'What is CBT?', body,
    mount(root) {
      const stop = mountCycles(root, { learn: cycles });
      if (query.s) setTimeout(() => { const el = root.querySelector(`#s-${query.s}`); if (!el) return; if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ block: 'start' }); el.querySelector('summary')?.focus({ preventScroll: true }); }, 30);
      return stop;
    },
  };
}
