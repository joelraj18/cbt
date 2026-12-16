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

/** A bright illustration: a path that climbs through three levels to a flag, with a little walker on the way.
 *  Decorative only; it holds still when motion is reduced and pauses while off screen. */
function pathArt() {
  const road = 'M40 330 C 120 330, 120 262, 190 258 S 300 236, 300 190 S 252 130, 318 112';
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return `<line x1="${(335 + c * 34).toFixed(1)}" y1="${(88 + s * 34).toFixed(1)}" x2="${(335 + c * 46).toFixed(1)}" y2="${(88 + s * 46).toFixed(1)}"/>`;
  }).join('');
  const star = (x, y, k, fill, cls) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="pa-spark ${cls}" d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8Z" fill="${fill}"/></g>`;
  return `<svg viewBox="0 0 420 360" class="path-art" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="pa-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--joy-sky-soft)"/><stop offset=".55" stop-color="var(--joy-lav-soft)"/><stop offset="1" stop-color="var(--joy-pink-soft)"/></linearGradient>
      <linearGradient id="pa-road" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3ba4f0"/><stop offset=".5" stop-color="#8b7cf6"/><stop offset="1" stop-color="#f45fa4"/></linearGradient>
    </defs>
    <circle cx="250" cy="170" r="150" fill="url(#pa-sky)"/>
    <g class="pa-rays" stroke="#ffc53d" stroke-width="4" stroke-linecap="round" opacity=".7">${rays}</g>
    <circle class="pa-sun" cx="335" cy="88" r="25" fill="#ffc53d"/>
    <g class="pa-cloud" fill="#ffffff" opacity=".92"><ellipse cx="150" cy="84" rx="36" ry="12"/><ellipse cx="166" cy="75" rx="20" ry="13"/><ellipse cx="140" cy="78" rx="14" ry="10"/></g>
    <g class="pa-cloud c2" fill="#ffffff" opacity=".85"><ellipse cx="372" cy="168" rx="26" ry="9"/><ellipse cx="364" cy="161" rx="14" ry="9"/></g>
    <path d="${road}" fill="none" stroke="url(#pa-road)" stroke-width="22" stroke-linecap="round" opacity=".75"/>
    <path class="pa-dash" d="${road}" fill="none" stroke="var(--surface)" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/>
    <g class="pa-node n1"><circle cx="112" cy="304" r="16" fill="#2c5fd8" stroke="var(--surface)" stroke-width="3"/><text x="112" y="309" text-anchor="middle">1</text></g>
    <g class="pa-node n2"><circle cx="214" cy="254" r="16" fill="#0f766e" stroke="var(--surface)" stroke-width="3"/><text x="214" y="259" text-anchor="middle">2</text></g>
    <g class="pa-node n3"><circle cx="284" cy="172" r="16" fill="#be185d" stroke="var(--surface)" stroke-width="3"/><text x="284" y="177" text-anchor="middle">3</text></g>
    <line x1="318" y1="112" x2="318" y2="58" stroke="var(--text-2)" stroke-width="3" stroke-linecap="round"/>
    <path class="pa-flag" d="M320 58 L356 70 L320 84 Z" fill="#ff7a59"/>
    <circle r="8" fill="#ffc53d" stroke="var(--surface)" stroke-width="3">
      <animateMotion dur="10s" repeatCount="indefinite" path="${road}" keyPoints="0;1;1" keyTimes="0;.82;1" calcMode="linear"/>
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.9;1" dur="10s" repeatCount="indefinite"/>
    </circle>
    ${star(70, 120, 1.1, '#f45fa4', 's1')}${star(392, 236, 0.9, '#8b7cf6', 's2')}${star(236, 60, 0.8, '#2bc4a0', 's3')}${star(190, 330, 0.7, '#ffc53d', 's2')}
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
        <div class="hero-blobs anim-zone" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <div class="welcome-text">
          <p class="eyebrow sparkle">${icon('sparkle')} Cognitive behavioural therapy, made simple</p>
          <h1 class="display"><span class="sr-only">Feel better, one small step at a time.</span><span aria-hidden="true">Feel <span class="rotator" data-words="better,|calmer,|braver,|lighter,|stronger,">better,</span><span class="h1-rest">one small step at a time.</span></span></h1>
          <p class="lead">Answer a few gentle questions and get your own path of proven CBT steps — explained in plain words, and private to you.</p>
          <div class="cluster hero-actions"><a class="btn primary lg" href="#/start">${icon('sparkle')} Find my path <span class="btn-note">2 min</span></a><a class="btn lg quiet" href="#/explore">Just explore</a></div>
          <ul class="reassure"><li>${icon('lock', 'icon')} Stays on this device</li><li>${icon('check', 'icon')} Free, no account</li><li>${icon('flask', 'icon')} <span data-count="${research.length}">${research.length}</span> verified studies</li></ul>
        </div>
        <div class="welcome-art anim-zone">${raw(pathArt())}</div>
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
    const practised = all.some((r) => (r.kind === 'exercise' || r.kind === 'quick') && dayKey(r.createdAt) === dayKey(now));
    const stepsDone = [ci, practised, pref.get('skill-seen') === dayKey(now), rf].filter(Boolean).length;
    body = html`<div class="container">
      <section class="hero welcome returning">
        <div class="hero-blobs anim-zone" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <p class="eyebrow sparkle">${icon('sparkle')} Welcome back</p>
        <h1 class="display-sm"><span class="grad-text">${greeting(now)}.</span></h1>
        <div class="grid-2 wide-left" style="margin-top:18px;align-items:start">
          ${pathCard(prog)}
          <section class="card today-mini" aria-labelledby="h-todaymini">
            <h2 class="h4" id="h-todaymini">${icon('sun')} Today</h2>
            <p class="today-mini-num"><strong>${stepsDone}</strong> of 4 daily steps${stepsDone === 4 ? html` <span class="cheer">${icon('sparkle')} All done</span>` : ''}</p>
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
