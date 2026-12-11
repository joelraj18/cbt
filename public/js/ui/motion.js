// Motion and delight: scroll reveals, celebrations, count-ups, word rotators, card tilt and page transitions.
// Everything here is decoration. Content is fully visible and usable without it, and all of it switches off when the
// device asks for reduced motion or the person picks "Reduced" in Settings (html[data-motion="reduced"]).
import { pref } from '../core/dom.js';

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 'auto' follows the device; 'full' or 'reduced' are the person's own choice in Settings. */
export const motionPref = () => { const p = pref.get('motion'); return p === 'full' || p === 'reduced' ? p : 'auto'; };
export const isReduced = () => { const p = motionPref(); return p === 'reduced' || (p === 'auto' && !!mq?.matches); };
export function applyMotionPref() { document.documentElement.dataset.motion = isReduced() ? 'reduced' : 'full'; }
export function setMotionPref(v) {
  if (v === 'full' || v === 'reduced') pref.set('motion', v); else pref.del('motion');
  applyMotionPref();
}

/* ------------------------------------------------------------------ scroll reveal */

const REVEAL = [
  '.card', '.door', '.topic', '.tile', '.topic-chip', '.how-steps li', '.trust-item', '.jl', '.option-card',
  '.rec-card', '.callout', '.fold', '.line-card', '.trap-card', '.lib-card', '.st-chip',
].join(',');
let io = null;

function revealObserver() {
  if (io || typeof IntersectionObserver !== 'function') return io;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); show(e.target); }
  }, { rootMargin: '0px 0px -4% 0px', threshold: 0 });
  return io;
}

/** Fade an element in, then drop the helper classes so its normal hover styles take over again. */
function show(el) {
  el.classList.add('in');
  const i = Number(el.style.getPropertyValue('--rv-i')) || 0;
  setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--rv-i'); }, 720 + i * 70);
}

/** Marks content in `root` to fade up as it scrolls into view (staggered between siblings). */
export function reveal(root = document.getElementById('main')) {
  if (!root || isReduced() || typeof IntersectionObserver !== 'function') return;
  const obs = revealObserver();
  const seen = new Set();
  const vh = innerHeight || 800;
  root.querySelectorAll(REVEAL).forEach((el) => {
    if (el.closest('.rv') && el.closest('.rv') !== el) return; // reveal the outer block only
    if (el.closest('dialog, .toasts, #pathbar, .chat-log, [data-no-reveal]')) return;
    const parent = el.parentElement;
    const i = seen.has(parent) ? [...parent.children].indexOf(el) : 0;
    seen.add(parent);
    el.style.setProperty('--rv-i', String(Math.max(0, Math.min(i, 8))));
    el.classList.add('rv');
    const top = el.getBoundingClientRect().top;
    if (top < vh * 0.94) requestAnimationFrame(() => requestAnimationFrame(() => show(el))); else obs.observe(el);
  });
}

/* ------------------------------------------------------------------ celebrations */

const COLORS = ['#3ba4f0', '#2bc4a0', '#ffc53d', '#ff7a59', '#f45fa4', '#8b7cf6'];

/** A short burst of confetti from a point (or the centre-top of the screen). Decorative; skipped when motion is reduced. */
export function celebrate({ x, y, count = 90, spread = 1 } = {}) {
  if (isReduced() || typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.append(c);
  const ctx = c.getContext('2d');
  if (!ctx) { c.remove(); return; }
  ctx.scale(dpr, dpr);
  const ox = x ?? innerWidth / 2, oy = y ?? innerHeight * 0.28;
  const parts = Array.from({ length: count }, () => {
    const a = (Math.random() * Math.PI * 1.2 + Math.PI * 1.4) * spread, v = 5 + Math.random() * 7;
    return { x: ox, y: oy, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * v - 4, r: 3 + Math.random() * 4,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, color: COLORS[Math.floor(Math.random() * COLORS.length)], shape: Math.random() < 0.35 ? 'c' : 'r' };
  });
  const t0 = performance.now();
  const frame = (t) => {
    const k = (t - t0) / 1700;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.28; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * k); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      if (p.shape === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-p.r, -p.r / 2.4, p.r * 2, p.r / 1.2);
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Celebrate from an element (e.g. the button that was pressed). */
export function celebrateFrom(el, opts = {}) {
  const r = el?.getBoundingClientRect?.();
  celebrate(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, ...opts } : opts);
}

/* ------------------------------------------------------------------ small delights */

/** Numbers that count up when they come into view: <span data-count="212">212</span>. */
function countUps(root) {
  // Only real numbers count up: a bare [data-count] is also used as a hook for live text (line totals, the breathing pacer).
  const els = [...root.querySelectorAll('[data-count]')].filter((el) => /^\d+$/.test(el.dataset.count || ''));
  if (!els.length || isReduced() || typeof IntersectionObserver !== 'function') return;
  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      obs.unobserve(e.target);
      const el = e.target, to = Number(el.dataset.count) || 0, t0 = performance.now(), dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.4 });
  els.forEach((el) => obs.observe(el));
}

/** Rotating words: <span class="rotator" data-words="calmer|braver|…">…</span>. Screen readers get static text instead.
 *  The words go round twice and then settle on the first one, so the headline does not keep moving. */
function rotators(root) {
  const timers = [];
  root.querySelectorAll('.rotator[data-words]').forEach((el) => {
    const words = el.dataset.words.split('|');
    if (words.length < 2) return;
    el.innerHTML = '';
    words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'rot-word' + (i === 0 ? ' on' : ''); s.textContent = w; el.append(s); });
    if (isReduced()) return;
    let i = 0, turns = 0;
    const t = setInterval(() => {
      if (document.hidden) return;
      const kids = el.children; if (!kids.length) return clearInterval(t);
      const prev = kids[i]; prev.classList.remove('on'); prev.classList.add('off');
      setTimeout(() => prev.classList.remove('off'), 600);
      i = (i + 1) % kids.length; kids[i].classList.add('on');
      if (i === 0 && ++turns >= 2) clearInterval(t);
    }, 2400);
    timers.push(t);
  });
  return () => timers.forEach(clearInterval);
}

/** A gentle 3-D tilt that follows the pointer on large cards (mouse and pen only). */
function tilt(root) {
  if (isReduced() || !matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  root.querySelectorAll('.door, .topic, .option-card, .line-card').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--tx', `${(-py * 5).toFixed(2)}deg`); el.style.setProperty('--ty', `${(px * 6).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`); el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.removeProperty('--tx'); el.style.removeProperty('--ty'); });
  });
}

/** A soft ripple where a button is pressed. */
function ripples() {
  document.addEventListener('pointerdown', (e) => {
    if (isReduced()) return;
    const b = e.target.closest?.('.btn, .answer, .chip, .st-chip');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'ripple';
    s.setAttribute('aria-hidden', 'true');
    const d = Math.max(r.width, r.height) * 2;
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(s);
    setTimeout(() => s.remove(), 650);
  }, { passive: true });
}

/** SVG (SMIL) animations do not follow CSS, so they are paused and resumed by hand. */
function svgAnim(zone, run) {
  zone.querySelectorAll('svg').forEach((svg) => {
    if (typeof svg.pauseAnimations !== 'function') return;
    if (run && !isReduced()) svg.unpauseAnimations(); else svg.pauseAnimations();
  });
}

/** Pause decorative SVG/CSS animations while they are off screen; keep them still when motion is reduced. */
function pauseOffscreen(root) {
  const zones = root.querySelectorAll('.anim-zone');
  if (!zones.length) return;
  if (isReduced()) { zones.forEach((z) => { z.querySelectorAll('svg').forEach((svg) => { try { svg.pauseAnimations?.(); svg.setCurrentTime?.(4.2); } catch { /* ignore */ } }); }); return; }
  if (typeof IntersectionObserver !== 'function') return;
  const obs = new IntersectionObserver((entries) => entries.forEach((e) => { e.target.classList.toggle('paused', !e.isIntersecting); svgAnim(e.target, e.isIntersecting); }));
  zones.forEach((el) => obs.observe(el));
  return () => obs.disconnect();
}

/** Page transitions: cross-fade between routes where the browser supports View Transitions. */
export function withTransition(update) {
  if (isReduced() || typeof document.startViewTransition !== 'function' || document.hidden) return update();
  let result;
  const vt = document.startViewTransition(async () => { result = await update(); });
  return vt.updateCallbackDone.then(() => result, () => result);
}

let stopPage = [];
/** Called after every page render. */
export function enhance(root = document.getElementById('main')) {
  stopPage.forEach((f) => { try { f && f(); } catch { /* ignore */ } });
  stopPage = [];
  if (!root) return;
  reveal(root);
  countUps(root);
  stopPage.push(rotators(root), pauseOffscreen(root));
  tilt(root);
}

/** Once, at start-up. */
export function initMotion() {
  applyMotionPref();
  mq?.addEventListener?.('change', applyMotionPref);
  ripples();
}
