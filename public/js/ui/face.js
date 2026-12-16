// The CBT companion's face: a small, original character drawn in inline SVG (no images, nothing to download).
// One drawing holds every expression; CSS shows the parts for the current mood (data-mood) and animates them
// only when motion is on (:root[data-motion="full"]), so Calm mode and reduced motion get still faces.
//
//   idle    a gentle smile, an occasional blink, the sprout swaying
//   listen  eyes a little wider, eyebrows up: you are typing
//   think   looking up to one side, "o" mouth, thought dots
//   talk    the mouth moves while the words arrive
//   cheer   happy eyes, a big smile, a hop and sparkles
//   care    soft eyes, a kind smile, head tilted, a small heart
//   calm    eyes closed, breathing in for 4 seconds and out for 6, like the breathing pacer
//   steady  calm and attentive, no bouncing: used with crisis help
import { html, raw } from '../core/dom.js';
import { MOODS } from '../lib/face.js';

const star = (x, y, s) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;

// Drawn on an 80 × 80 grid: the head sits low enough to leave room for the sprout, thought dots and sparkles.
const PARTS = `
<g class="f-move"><g class="f-tilt">
  <g class="f-sprout"><path class="f-stem" d="M40 23C40 18 40.4 15 41 11.5"/><path class="f-leaf" d="M40.7 14.6C35.2 14.2 31.6 11.2 31 7C36.1 7.1 39.8 10.1 40.7 14.6Z"/><path class="f-leaf" d="M41 12.8C44.6 8.8 49.1 7.7 52.8 9.1C50.8 13.2 46.1 15.3 41 12.8Z"/></g>
  <rect class="f-skin" x="13" y="22" width="54" height="48" rx="22"/>
  <ellipse class="f-shine" cx="33" cy="30" rx="13" ry="5"/>
  <g class="f-cheeks"><ellipse cx="23.5" cy="55.5" rx="4.6" ry="2.8"/><ellipse cx="56.5" cy="55.5" rx="4.6" ry="2.8"/></g>
  <g class="f-brows"><path class="f-brow f-brow-l" d="M26.5 37.6Q31 35.4 35.5 37"/><path class="f-brow f-brow-r" d="M44.5 37Q49 35.4 53.5 37.6"/></g>
  <g class="f-look">
    <g class="f-eyes"><g class="f-eye-shape"><ellipse class="f-ink" cx="31" cy="46" rx="4.3" ry="5.4"/><ellipse class="f-ink" cx="49" cy="46" rx="4.3" ry="5.4"/><circle class="f-glint" cx="32.7" cy="43.6" r="1.5"/><circle class="f-glint" cx="50.7" cy="43.6" r="1.5"/></g></g>
    <g class="f-happy"><path d="M26.5 47.8Q31 41.6 35.5 47.8"/><path d="M44.5 47.8Q49 41.6 53.5 47.8"/></g>
    <g class="f-closed"><path d="M26.5 45.6Q31 49.6 35.5 45.6"/><path d="M44.5 45.6Q49 49.6 53.5 45.6"/></g>
  </g>
  <g class="f-mouth">
    <path class="f-smile" d="M34 56Q40 61.6 46 56"/>
    <path class="f-soft" d="M35 57.4Q40 59.2 45 57.4"/>
    <ellipse class="f-o f-ink" cx="40" cy="57.6" rx="2.5" ry="2.9"/>
    <g class="f-open"><path class="f-ink" d="M33.4 55Q40 66.4 46.6 55Z"/><path class="f-tongue" d="M36.6 60.4Q40 64 43.4 60.4Q40 58.4 36.6 60.4Z"/></g>
  </g>
</g></g>
<g class="f-dots"><circle cx="62" cy="24.5" r="1.8"/><circle cx="67.2" cy="18.6" r="2.3"/><circle cx="72.8" cy="12" r="2.8"/></g>
<g class="f-sparkles"><path d="${star(9, 31, 4)}"/><path d="${star(71.5, 33, 3.4)}"/><path d="${star(11, 65, 3)}"/><path d="${star(70, 66, 4)}"/></g>
<path class="f-heart" d="M66.5 36C60.8 32.2 61.6 27.6 64.5 27.6C65.7 27.6 66.5 28.5 66.5 29.5C66.5 28.5 67.3 27.6 68.5 27.6C71.4 27.6 72.2 32.2 66.5 36Z"/>`;

let count = 0;

/**
 * The face as markup. still: never animates (used for the small faces beside messages).
 * cls: extra classes for size, e.g. 'face-lg'.
 */
export function faceSVG({ mood = 'idle', still = false, cls = '' } = {}) {
  // Each face blinks on its own rhythm, so a page of faces doesn't blink in unison.
  const delay = ((count++ * 1.9) % 6).toFixed(1);
  return html`<svg class="face${still ? ' still' : ''}${cls ? ` ${cls}` : ''}" viewBox="0 0 80 80" data-mood="${MOODS.includes(mood) ? mood : 'idle'}" aria-hidden="true" focusable="false" style="--blink-delay:-${delay}s">${raw(PARTS)}</svg>`;
}

/**
 * Drive a live face. rest(mood) sets the face it returns to; set(mood, ms) shows a face, for ms if given;
 * token() is called for each piece of a streamed reply, so the mouth moves while words arrive and the face
 * goes back to thinking if they pause.
 */
export function faceControl(svg, { rest = 'idle' } = {}) {
  let base = MOODS.includes(rest) ? rest : 'idle', mood = svg?.dataset?.mood || base, back = 0, quiet = 0;
  const apply = (m) => { mood = m; if (svg?.isConnected) svg.dataset.mood = m; };
  const ctl = {
    get mood() { return mood; },
    get resting() { return base; },
    rest(m) { if (MOODS.includes(m)) base = m; if (!back) apply(base); },
    set(m, ms = 0) {
      clearTimeout(back); back = 0;
      apply(MOODS.includes(m) ? m : base);
      if (ms) back = setTimeout(() => { back = 0; apply(base); }, ms);
    },
    token() {
      clearTimeout(quiet);
      if (mood !== 'talk') ctl.set('talk');
      quiet = setTimeout(() => { if (mood === 'talk') apply('think'); }, 900);
    },
    done(m = base, ms = 0) { clearTimeout(quiet); if (!ms) base = MOODS.includes(m) ? m : base; ctl.set(m, ms); },
    destroy() { clearTimeout(back); clearTimeout(quiet); },
  };
  return ctl;
}
