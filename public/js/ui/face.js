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
import { MOODS, FACE as F } from '../lib/face.js';

const ell = (e, cls = '') => `<ellipse${cls ? ` class="${cls}"` : ''} cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/>`;
const dot = (c, cls = '') => `<circle${cls ? ` class="${cls}"` : ''} cx="${c.cx}" cy="${c.cy}" r="${c.r}"/>`;
const paths = (list) => list.map((d) => `<path d="${d}"/>`).join('');

// Drawn on an 80 × 80 grid: the head sits low enough to leave room for the sprout, thought dots and sparkles.
// The shapes live in lib/face.js, so the PDF of a chat draws the same face.
const PARTS = `
<g class="f-move"><g class="f-tilt">
  <g class="f-sprout"><path class="f-stem" d="${F.stem}"/><path class="f-leaf" d="${F.leaves[0]}"/><path class="f-leaf" d="${F.leaves[1]}"/></g>
  <rect class="f-skin" x="${F.skin.x}" y="${F.skin.y}" width="${F.skin.width}" height="${F.skin.height}" rx="${F.skin.rx}"/>
  ${ell(F.shine, 'f-shine')}
  <g class="f-cheeks">${F.cheeks.map((c) => ell(c)).join('')}</g>
  <g class="f-brows"><path class="f-brow f-brow-l" d="${F.brows[0]}"/><path class="f-brow f-brow-r" d="${F.brows[1]}"/></g>
  <g class="f-look">
    <g class="f-eyes"><g class="f-eye-shape">${F.eyes.map((e) => ell(e, 'f-ink')).join('')}${F.glints.map((g) => dot(g, 'f-glint')).join('')}</g></g>
    <g class="f-happy">${paths(F.happy)}</g>
    <g class="f-closed">${paths(F.closed)}</g>
  </g>
  <g class="f-mouth">
    <path class="f-smile" d="${F.smile}"/>
    <path class="f-soft" d="${F.soft}"/>
    ${ell(F.o, 'f-o f-ink')}
    <g class="f-open"><path class="f-ink" d="${F.open}"/><path class="f-tongue" d="${F.tongue}"/></g>
  </g>
</g></g>
<g class="f-dots">${F.dots.map((c) => dot(c)).join('')}</g>
<g class="f-sparkles">${paths(F.sparkles)}</g>
<path class="f-heart" d="${F.heart}"/>`;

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
