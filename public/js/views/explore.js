// Explore: everything in one calm place — topics, ways to work, your records and the science.
import { html } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { AREAS, areaColor } from '../data/areas.js';
import { EXERCISES } from '../data/exercises/index.js';
import { COURSES } from '../data/courses.js';
import { PROGRAMS } from '../data/programs.js';
import { research } from '../data/research.js';
import { pageHead } from '../ui/components.js';
import { countLines } from '../lib/selftalk.js';
import { allExamples } from '../lib/traps.js';
import { THINKING_TRAPS } from '../data/learn.js';
import { QUICK } from '../data/quick/index.js';
import { READS } from '../data/reads/index.js';

const tile = (href, ic, title, text) => html`<a class="tile" href="${href}"><span class="tile-icon" aria-hidden="true">${icon(ic)}</span><span class="tile-text"><strong>${title}</strong><span>${text}</span></span>${icon('arrow')}</a>`;

export async function exploreView() {
  const body = html`<div class="container">
    ${pageHead({ title: 'Explore', lede: 'Everything in one place. If you’d rather not choose, let your path guide you one level at a time.' })}
    <a class="finder-cta" href="#/start"><span class="fc-icon" aria-hidden="true">${icon('sparkle')}</span><span><strong>Not sure where to start?</strong><span class="small muted">Answer a few gentle questions and get a personal path — about 2 minutes.</span></span>${icon('arrow')}</a>

    <section class="section"><h2>Topics</h2>
      <div class="topic-grid">${AREAS.map((a) => html`<a class="topic" href="#/area/${a.id}" style="--area:${areaColor(a.id)}"><span class="topic-icon" aria-hidden="true">${icon(a.icon)}</span><span class="topic-text"><strong>${a.name}</strong><span>${a.tagline}</span></span><span class="topic-count">${EXERCISES.filter((e) => e.area === a.id || (e.also || []).includes(a.id)).length} exercises</span></a>`)}</div>
    </section>

    <section class="section"><h2>Ways to work</h2>
      <div class="tile-grid">
        ${tile('#/2min', 'timer', '2-minute exercises', `${QUICK.length} guided exercises with a timer and a worked example — for when you only have two minutes.`)}
        ${tile('#/reads', 'book', '2-minute reads', `${READS.length} short reads on how CBT works, each with an everyday example and one thing to try.`)}
        ${tile('#/course', 'target', 'CBT courses', `${COURSES.length} courses of 8 weekly sessions, shaped like CBT with a therapist.`)}
        ${tile('#/programs', 'calendar', 'Daily programmes', `${PROGRAMS.length} programmes: one short lesson and task a day for 2–4 weeks.`)}
        ${tile('#/toolbox', 'leaf', 'Quick tools for hard moments', 'Breathing, grounding, urge surfing and more — no sign-up, no waiting.')}
        ${tile('#/check-in', 'clipboard', 'Check-ins', 'Short questionnaires that show where you are and what is changing.')}
        ${tile('#/lines', 'quote', 'Things to say to yourself', `${countLines().total} believable self-talk lines for every topic and hard moment.`)}
        ${tile('#/chat', 'chat', 'CBT companion', 'A private chat that walks you through a thought, a worry or a small step — with optional on-device AI.')}
        ${tile('#/traps', 'notebook', 'Thinking traps', `${THINKING_TRAPS.length} traps, ${allExamples().length} everyday examples with kinder replies, and practice at spotting them.`)}
      </div>
    </section>

    <section class="section"><h2>Your space</h2>
      <div class="tile-grid">
        ${tile('#/journal', 'notebook', 'Journal', 'Everything you have saved, searchable — only on this device.')}
        ${tile('#/mood', 'smile', 'Mood log', 'Log your mood in seconds and see your calendar.')}
        ${tile('#/plan', 'list', 'My weekly plan', 'Choose what to practise each week, with calendar reminders.')}
        ${tile('#/reports', 'chart', 'Progress', 'Charts, trends and what is working for you.')}
      </div>
    </section>

    <section class="section"><h2>The science</h2>
      <div class="tile-grid">
        ${tile('#/learn', 'book', 'What is CBT?', 'A plain-language guide with everyday examples.')}
        ${tile('#/research', 'flask', 'Research library', `${research.length} verified studies behind every exercise.`)}
        ${tile('#/standards', 'shield', 'Clinical standards', 'How the courses follow psychologists’ own standards — and their limits.')}
      </div>
    </section>
  </div>`;
  return { title: 'Explore', body };
}
