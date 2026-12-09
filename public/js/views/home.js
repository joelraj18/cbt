// Home: one clear way in. New visitors get a single invitation ("Find my path") and three doors by
// state of mind; returning visitors see their next step first. Everything else is one tap away in Explore.
import { html, raw } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { dayKey } from '../core/format.js';
import { AREAS, areaColor } from '../data/areas.js';
import { research } from '../data/research.js';
import { adSlot } from '../ui/components.js';
import { dailyStats, todaysCheckin, todaysReflection } from '../lib/coach.js';
import { pref } from '../core/dom.js';
import { syncPath, pathCard } from '../ui/pathbar.js';

/** A calm illustration: a path that climbs gently through three levels to a flag. Decorative only. */
function pathArt() {
  return `<svg viewBox="0 0 420 360" class="path-art" aria-hidden="true" focusable="false">
    <defs><linearGradient id="pa-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--art-1)"/><stop offset="1" stop-color="var(--art-2)"/></linearGradient></defs>
    <circle cx="250" cy="170" r="150" fill="url(#pa-sky)"/>
    <circle cx="335" cy="88" r="26" fill="var(--art-sun)" opacity=".9"/>
    <path d="M40 330 C 120 330, 120 262, 190 258 S 300 236, 300 190 S 252 130, 318 112" fill="none" stroke="var(--art-path)" stroke-width="22" stroke-linecap="round" opacity=".55"/>
    <path d="M40 330 C 120 330, 120 262, 190 258 S 300 236, 300 190 S 252 130, 318 112" fill="none" stroke="var(--surface)" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/>
    <g class="pa-node"><circle cx="112" cy="304" r="15" fill="var(--surface)" stroke="var(--primary)" stroke-width="3"/><text x="112" y="309" text-anchor="middle">1</text></g>
    <g class="pa-node"><circle cx="214" cy="254" r="15" fill="var(--surface)" stroke="var(--primary)" stroke-width="3"/><text x="214" y="259" text-anchor="middle">2</text></g>
    <g class="pa-node"><circle cx="284" cy="172" r="15" fill="var(--surface)" stroke="var(--primary)" stroke-width="3"/><text x="284" y="177" text-anchor="middle">3</text></g>
    <g><line x1="318" y1="112" x2="318" y2="62" stroke="var(--text-2)" stroke-width="3" stroke-linecap="round"/><path d="M320 62 L352 72 L320 84 Z" fill="var(--accent)"/></g>
  </svg>`;
}

function greeting(now) {
  const h = now.getHours();
  return h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export async function homeView() {
  const all = store.all();
  const now = new Date();
  const prog = await syncPath({ announce: false });
  const returning = all.length > 0 || !!prog;

  const doors = html`<section class="section doors-section" aria-labelledby="h-doors">
    <h2 class="h3 center" id="h-doors">Where would you like to start?</h2>
    <div class="doors">
      <a class="door" href="#/start?mode=gentle"><span class="door-icon" aria-hidden="true">${icon('leaf')}</span><strong>I’m having a hard time</strong><span>Gentle, tiny steps for today — and support if you need it.</span></a>
      <a class="door" href="#/start"><span class="door-icon" aria-hidden="true">${icon('flag')}</span><strong>I want to work on something</strong><span>A few short questions, then a path made for you.</span></a>
      <a class="door" href="#/learn"><span class="door-icon" aria-hidden="true">${icon('book')}</span><strong>I’m curious about CBT</strong><span>How it works, with everyday examples — 3 minutes.</span></a>
    </div>
    <p class="crisis-line">${icon('phone', 'icon')} In danger or thinking about suicide? <a href="#/help">Get help now</a></p>
  </section>`;

  const topics = html`<section class="section" aria-labelledby="h-topics">
    <div class="section-head"><h2 class="h3" id="h-topics">${returning ? 'Explore a topic' : 'Or explore a topic'}</h2><a class="arrow-link" href="#/explore"><span>See everything</span>${icon('arrow')}</a></div>
    <div class="topic-chips">${AREAS.map((a) => html`<a class="topic-chip" href="#/area/${a.id}" style="--area:${areaColor(a.id)}"><span class="area-dot" aria-hidden="true"></span>${a.name}</a>`)}</div>
  </section>`;

  const trust = html`<section class="section trust" aria-label="About CBT Toolkit">
    <div class="trust-item"><span class="trust-icon" aria-hidden="true">${icon('lock')}</span><div><strong>Private by design</strong><p>No account and no tracking. What you write stays in this browser.</p><a href="#/privacy">How privacy works</a></div></div>
    <div class="trust-item"><span class="trust-icon" aria-hidden="true">${icon('flask')}</span><div><strong>Built on evidence</strong><p>Every step links to the studies behind it — ${research.length} of them, all checked.</p><a href="#/research">See the research</a></div></div>
    <div class="trust-item"><span class="trust-icon" aria-hidden="true">${icon('shield')}</span><div><strong>Honest about limits</strong><p>Self-help, not a replacement for therapy — with help close by when you need it.</p><a href="#/standards">Clinical standards</a></div></div>
  </section>`;

  let body;
  if (!returning) {
    body = html`<div class="container">
      <section class="hero welcome">
        <div class="welcome-text">
          <p class="eyebrow">Cognitive behavioural therapy, made simple</p>
          <h1 class="display">Feel better, one small step at a time.</h1>
          <p class="lead">Answer a few gentle questions and get your own path of proven CBT steps — explained in plain words, and private to you.</p>
          <div class="cluster hero-actions"><a class="btn primary lg" href="#/start">${icon('sparkle')} Find my path <span class="btn-note">2 min</span></a><a class="btn lg quiet" href="#/explore">Just explore</a></div>
          <ul class="reassure"><li>${icon('lock', 'icon')} Stays on this device</li><li>${icon('check', 'icon')} Free, no account</li><li>${icon('flask', 'icon')} ${research.length} verified studies</li></ul>
        </div>
        <div class="welcome-art">${raw(pathArt())}</div>
      </section>
      ${doors}
      <section class="section how" aria-labelledby="h-how">
        <h2 class="center" id="h-how">How it works</h2>
        <ol class="how-steps">
          <li><span class="how-num" aria-hidden="true">1</span><strong>Tell us how you are</strong><span>A few short questions, based on the research.</span></li>
          <li><span class="how-num" aria-hidden="true">2</span><strong>Follow your path, level by level</strong><span>One clear step on each page — each one explained.</span></li>
          <li><span class="how-num" aria-hidden="true">3</span><strong>See what changes</strong><span>Quick check-ins show your progress over time.</span></li>
        </ol>
      </section>
      ${topics}
      ${trust}
      ${adSlot('banner')}
    </div>`;
  } else {
    const settings = (await store.kvGet('daily-settings', null)) || {};
    const ds = dailyStats(all, now, settings.weeklyGoal || 5);
    const ci = todaysCheckin(all, now), rf = todaysReflection(all, now);
    const practised = all.some((r) => r.kind === 'exercise' && dayKey(r.createdAt) === dayKey(now));
    const stepsDone = [ci, practised, pref.get('skill-seen') === dayKey(now), rf].filter(Boolean).length;
    body = html`<div class="container">
      <section class="hero welcome returning">
        <p class="eyebrow">Welcome back</p>
        <h1 class="display-sm">${greeting(now)}.</h1>
        <div class="grid-2 wide-left" style="margin-top:18px;align-items:start">
          ${pathCard(prog)}
          <section class="card today-mini" aria-labelledby="h-todaymini">
            <h2 class="h4" id="h-todaymini">${icon('sun')} Today</h2>
            <p class="today-mini-num"><strong>${stepsDone}</strong> of 4 daily steps</p>
            <p class="small muted" style="margin:0 0 12px">${ds.streak ? `${ds.streak}-day streak · ` : ''}${ds.weekPractice} practice day${ds.weekPractice === 1 ? '' : 's'} this week</p>
            <a class="btn" href="#/today">${stepsDone ? 'Continue today' : 'Open today'} ${icon('arrow')}</a>
          </section>
        </div>
      </section>
      ${topics}
      ${trust}
      ${adSlot('banner')}
    </div>`;
  }
  return { title: '', body };
}
