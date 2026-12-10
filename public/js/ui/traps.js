// Thinking-trap example cards: the trapped thought on the front; turn the card over for a balanced reply.
// Turning works anywhere a card appears (the Traps page, area pages, the chat) via one click handler.
import { html } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { TRAP_BY_ID, TRAP_IDS, lifeName } from '../lib/traps.js';
import { isReduced } from './motion.js';

// Strong colour (passes AA with --c-on) and a soft tint, cycled across the traps.
const PALETTE = [['var(--c-blue)', 'var(--joy-sky-soft)'], ['var(--c-teal)', 'var(--joy-mint-soft)'], ['var(--c-amber)', 'var(--joy-sun-soft)'],
  ['var(--c-orange)', 'var(--joy-coral-soft)'], ['var(--c-pink)', 'var(--joy-pink-soft)'], ['var(--c-purple)', 'var(--joy-lav-soft)']];
export const trapStyle = (id) => { const [c, s] = PALETTE[Math.max(0, TRAP_IDS.indexOf(id)) % PALETTE.length]; return `--tc:${c};--tcs:${s}`; };

let seq = 0;
/** One example as a card with two faces. `showTrap` names the trap on the front (when examples are mixed). */
export function exampleCard(e, { showTrap = false, tag = 'li' } = {}) {
  const id = `exc${++seq}`;
  const trap = TRAP_BY_ID[e.trap];
  const inner = html`<div class="exc-face exc-front">
      <div class="exc-top">${showTrap ? html`<a class="exc-trap" href="#/traps?t=${e.trap}">${trap.name}</a>` : ''}<span class="exc-life">${lifeName(e.life)}</span></div>
      <p class="exc-sit">${e.situation}</p>
      <p class="exc-thought"><span class="sr-only">The trapped thought: </span>${e.thought}</p>
      <button type="button" class="exc-flip" data-flip aria-controls="${id}">${icon('refresh')} Talk back</button>
    </div>
    <div class="exc-face exc-back" id="${id}" hidden>
      <p class="exc-label">${icon('sparkle')} A kinder, more balanced thought</p>
      <p class="exc-balanced" tabindex="-1">${e.balanced}</p>
      <button type="button" class="exc-flip quiet" data-flip>See the trapped thought again</button>
    </div>`;
  return tag === 'div' ? html`<div class="exc" style="${trapStyle(e.trap)}">${inner}</div>` : html`<li class="exc" style="${trapStyle(e.trap)}">${inner}</li>`;
}

/** Turn a card over (or set a side). Focus follows the click so keyboard and screen-reader users land on the new text. */
export function flipCard(card, toBack = null, { focus = false } = {}) {
  const front = card.querySelector('.exc-front'), back = card.querySelector('.exc-back');
  if (!front || !back) return;
  const showBack = toBack ?? back.hidden; // no side given: turn over
  if (showBack === !back.hidden) return; // already showing that side
  const swap = () => {
    front.hidden = showBack; back.hidden = !showBack;
    card.classList.toggle('flipped', showBack);
    if (focus) (showBack ? back.querySelector('.exc-balanced') : front.querySelector('[data-flip]'))?.focus({ preventScroll: true });
  };
  if (isReduced() || typeof card.animate !== 'function') { swap(); return; }
  const half = card.animate([{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(90deg)' }], { duration: 140, easing: 'ease-in' });
  half.onfinish = () => {
    swap();
    card.animate([{ transform: 'perspective(900px) rotateY(-90deg)' }, { transform: 'perspective(900px) rotateY(0deg)' }], { duration: 180, easing: 'ease-out' });
  };
}

/** Once, at start-up. */
export function initTrapCards() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-flip]');
    const card = b?.closest('.exc');
    if (card) flipCard(card, null, { focus: true });
  });
}
