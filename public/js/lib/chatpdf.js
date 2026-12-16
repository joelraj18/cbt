// The chat with the CBT companion as a designed PDF, made on this device (lib/pdfdoc.js): nothing is uploaded.
//
// A header with the companion's face, the title and when it was saved; then the conversation as it looked:
// your messages in the brand-coloured bubbles on the right, the companion's on the left with its face in the
// mood of each reply, and its cards (thought-record summaries, thinking traps, everyday examples, self-talk
// lines, links, crisis help). Reply buttons are left out. Every page has the title and "Page X of Y"; the
// last ends with a note about privacy and what the companion is.
//
// Pure, so it is unit-tested in Node. Text the standard PDF fonts can't show (emoji, many scripts) goes to
// opts.rasterize, which the page provides (ui/textimage.js draws it with the browser's own fonts).
import { PdfDoc, A4, FONTS, textWidth, plainText, canEncode, winCode, svgPath, ellipsePath, roundRectPath, rgb } from './pdfdoc.js';
import { FACE, POSES, star } from './face.js';
import { TRAP_BY_ID, TRAP_IDS, lifeName } from './traps.js';
import { voice } from './selftalk.js';
import { aiBlocks } from './aitext.js';
import { TOPICS, MOMENTS } from '../data/selftalk.js';

/* ---------- look ---------- */
// The site's light theme (app.css), as a printed page is always light.
const C = {
  text: '#1c1f1e', text2: '#4b504d', text3: '#5c615e', surface2: '#f3f0ea', border: '#e6e3de', white: '#ffffff',
  primary: '#23676f', lavInk: '#4b37b8', good: '#1f6b33', crisis: '#b0322a', crisisSoft: '#fcecea',
  skySoft: '#e6f3fd', lavSoft: '#efecfe', pinkSoft: '#fde9f3', mintSoft: '#e2f7f0', mintEdge: '#a8e5d6',
  sky: '#3ba4f0', lav: '#8b7cf6', pink: '#f45fa4', sun: '#ffc53d',
};
// The thinking-trap colours (ui/traps.js PALETTE): a strong colour and its soft tint, in the same order.
const TRAP_COLORS = [['#2c5fd8', '#e6f3fd'], ['#0f766e', '#e2f7f0'], ['#b45309', '#fff5d9'], ['#c2410c', '#ffece5'], ['#be185d', '#fde9f3'], ['#5a48d6', '#efecfe']];
const trapColors = (id) => TRAP_COLORS[Math.max(0, TRAP_IDS.indexOf(id)) % TRAP_COLORS.length];
const FACE_C = { skin: '#8db4ff', edge: '#6a91e6', ink: '#1f2547', leaf: '#22a985', cheek: '#ff8fb8', tongue: '#ff8a9a', extra: '#9d8ff5', spark: '#ffc53d', heart: '#f45fa4' };

const T = {
  body: { font: FONTS.regular, size: 10.5, color: C.text, lead: 15.2 },
  small: { font: FONTS.regular, size: 9, color: C.text2, lead: 12.8 },
  note: { font: FONTS.regular, size: 8.5, color: C.text2, lead: 12 },
  strong: { font: FONTS.bold, size: 10, color: C.text, lead: 14 },
  kicker: { font: FONTS.bold, size: 7, color: C.text3, lead: 11, spacing: 0.4 },
};

/* ---------- page grid (points) ---------- */
const PAGE = A4;
const M = 44; // side margins
const TOP = 40;
const LIMIT = PAGE.h - 60; // content stops here; the footer sits below
const CW = PAGE.w - 2 * M;
const AV = 26; // the companion's face beside its messages
const BOT_X = M + AV + 9;
const BOT_W = CW - AV - 9 - 30;
const ME_W = 372;
const LABEL_H = 14, MSG_GAP = 14, BOX_GAP = 6;

/* ---------- words ---------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = (n) => String(n).padStart(2, '0');
export const fmtDay = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fmtDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fmtTime = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const MOMENT_NAME = Object.fromEntries(MOMENTS.map((m) => [m.id, m.name]));

// The crisis callout (ui/components.js crisisCallout), word for word; a unit test keeps the two the same.
export const CRISIS = {
  title: 'If you are thinking about suicide or self-harm, please reach out now',
  body: 'You deserve support right away. In the US or Canada call or text **988**; in the UK or Ireland call Samaritans on **116 123**; in Australia call Lifeline on **13 11 14**. If you are in immediate danger, call your local emergency number (911, 999, 112 or 000).',
  link: 'All crisis lines & help',
};

export const DEFAULT_TITLE = 'My CBT companion chat';

/** A file name for the saved chat: the title in plain letters and the date, e.g. my-cbt-companion-chat-2026-12-16.pdf. */
export function pdfFileName(title, date = new Date()) {
  const slug = String(title || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return `${slug || 'cbt-companion-chat'}-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.pdf`;
}

/** The messages that go in the PDF: finished ones with something to show. */
export function savable(messages) {
  return (Array.isArray(messages) ? messages : []).filter((m) => m && !m.pending && (m.who === 'me' ? String(m.text || '').trim() : (m.parts || []).some((p) => p && p.type !== 'chips')));
}

/** True once the person has said something: before that, there is nothing of theirs to save. */
export const hasChat = (messages) => savable(messages).some((m) => m.who === 'me');

/* ---------- text ---------- */
const BOLD = { [FONTS.regular]: FONTS.bold, [FONTS.italic]: FONTS.boldItalic, [FONTS.bold]: FONTS.bold, [FONTS.boldItalic]: FONTS.boldItalic };

/**
 * Markdown-lite as the chat shows it (aiHTML in views/chat.js): **bold**, and [n] note numbers drawn small and
 * raised. notes: false drops the note numbers (when the notes themselves are left out).
 */
export function inlineRuns(text, style, { notes = true } = {}) {
  const t = notes ? String(text) : String(text).replace(/\s*\[\d\]/g, '');
  const runs = [];
  const re = /\*\*([^*\n]+)\*\*|\[(\d)\]/g;
  let last = 0, m;
  while ((m = re.exec(t))) {
    if (m.index > last) runs.push({ ...style, text: t.slice(last, m.index) });
    if (m[1]) runs.push({ ...style, font: BOLD[style.font] || FONTS.bold, text: m[1] });
    else runs.push({ ...style, font: FONTS.bold, size: style.size * 0.72, color: style.color === C.white ? C.white : C.text2, rise: style.size * 0.34, text: `[${m[2]}]` });
    last = re.lastIndex;
  }
  if (last < t.length) runs.push({ ...style, text: t.slice(last) });
  return runs;
}

/** The AI's reply as paragraphs and list items (lib/aitext.js, as the chat shows it). */
export function aiParas(text) {
  return aiBlocks(text).flatMap((b) => (b.kind === 'p' ? [{ kind: 'p', text: b.text }]
    : b.items.map((t, i) => ({ kind: 'li', text: t, num: b.kind === 'ol' ? b.start + i : null }))));
}

const runWidth = (s, r) => textWidth(s, r.font, r.size, r.spacing || 0);
const same = (a, b) => a.font === b.font && a.size === b.size && a.color === b.color && a.url === b.url && (a.rise || 0) === (b.rise || 0) && (a.spacing || 0) === (b.spacing || 0);

/**
 * Wrap styled runs into lines no wider than maxW (points). Spaces collapse and never start or end a line;
 * "\n" starts a new line; a word longer than a line is split. Each line: { frags: [{ ...style, text, x, w }], w }.
 */
export function wrap(runs, maxW) {
  const lines = [];
  let frags = [], w = 0, space = null;
  const end = () => { lines.push({ frags, w }); frags = []; w = 0; space = null; };
  const put = (text, r) => {
    const tw = runWidth(text, r), last = frags[frags.length - 1];
    if (last && same(last, r)) { last.text += text; last.w += tw; } else frags.push({ ...r, text, x: w, w: tw });
    w += tw;
  };
  for (const r of runs) {
    for (const tok of String(r.text ?? '').split(/(\n| +)/)) {
      if (!tok) continue;
      if (tok === '\n') { end(); continue; }
      if (tok[0] === ' ') { if (frags.length) space = r; continue; }
      let word = tok, ww = runWidth(word, r);
      const sw = space ? runWidth(' ', space) : 0;
      if (frags.length && w + sw + ww > maxW) end();
      else if (space) put(' ', space);
      space = null;
      while (ww > maxW && [...word].length > 1) {
        const ch = [...word];
        let k = ch.length - 1;
        while (k > 1 && runWidth(ch.slice(0, k).join(''), r) > maxW) k--;
        put(ch.slice(0, k).join(''), r); end();
        word = ch.slice(k).join(''); ww = runWidth(word, r);
      }
      put(word, r);
    }
  }
  if (frags.length || !lines.length) end();
  return lines;
}

/** Shorten a single line of text to fit, ending in "…". */
function fit(text, style, maxW) {
  if (runWidth(text, style) <= maxW) return text;
  const ch = [...text];
  while (ch.length > 1 && runWidth(`${ch.join('').trimEnd()}…`, style) > maxW) ch.pop();
  return `${ch.join('').trimEnd()}…`;
}

/* ---------- the face ---------- */
/** The companion's face, still, in a mood: size × size points with its top-left corner at (x, y). */
export function drawFace(pg, x, y, size, mood = 'idle') {
  const pose = POSES[mood] || POSES.idle, s = size / 80;
  const rot = (deg, cx, cy) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); pg.transform(c, n, -n, c, cx - c * cx + n * cy, cy - n * cx - c * cy); };
  const scale = (sx, sy, cx, cy) => pg.transform(sx, 0, 0, sy, cx - sx * cx, cy - sy * cy);
  const fill = (color, path, alpha) => pg.save().alpha(alpha).op(`${rgb(color)} rg ${path} f`).restore();
  const line = (width, path) => pg.op(`${rgb(FACE_C.ink)} RG ${width} w 1 J 1 j ${path} S`);
  const ell = (e) => ellipsePath(e.cx, e.cy, e.rx ?? e.r, e.ry ?? e.r);

  pg.save().transform(s, 0, 0, -s, x, pg.h - y); // the face's own 80 × 80 grid, y going down as in the SVG
  pg.save();
  if (pose.tilt) rot(pose.tilt, 40, 38.5);
  pg.op(`${rgb(FACE_C.leaf)} RG 2.4 w 1 J ${svgPath(FACE.stem)} S`);
  FACE.leaves.forEach((d) => fill(FACE_C.leaf, svgPath(d)));
  const k = FACE.skin;
  pg.op(`${rgb(FACE_C.skin)} rg ${rgb(FACE_C.edge)} RG 1.2 w ${roundRectPath(k.x, k.y, k.width, k.height, k.rx)} B`);
  fill('#ffffff', ell(FACE.shine), 0.34);
  FACE.cheeks.forEach((c) => fill(FACE_C.cheek, ell(c), pose.cheeks ?? 0.5));
  if (pose.brows) {
    FACE.brows.forEach((d, i) => {
      pg.save();
      if (pose.brows.dy) pg.transform(1, 0, 0, 1, 0, pose.brows.dy);
      const deg = i ? pose.brows.r : pose.brows.l;
      if (deg) rot(deg, i ? 49 : 31, 36.97);
      line(2.2, svgPath(d));
      pg.restore();
    });
  }
  pg.save();
  if (pose.look) pg.transform(1, 0, 0, 1, pose.look[0], pose.look[1]);
  if (pose.eyes === 'open') {
    pg.save();
    if (pose.eyeScale) scale(pose.eyeScale[0], pose.eyeScale[1], 40, 46);
    FACE.eyes.forEach((e) => fill(FACE_C.ink, ell(e)));
    FACE.glints.forEach((g) => fill('#ffffff', ell(g)));
    pg.restore();
  } else (pose.eyes === 'happy' ? FACE.happy : FACE.closed).forEach((d) => line(2.9, svgPath(d)));
  pg.restore();
  if (pose.mouth === 'smile') line(2.6, svgPath(FACE.smile));
  else if (pose.mouth === 'soft') line(2.4, svgPath(FACE.soft));
  else if (pose.mouth === 'o') fill(FACE_C.ink, ell(FACE.o));
  else if (pose.mouth === 'open') {
    pg.save();
    if (pose.openScale) scale(pose.openScale, pose.openScale, 40, 55);
    fill(FACE_C.ink, svgPath(FACE.open));
    fill(FACE_C.tongue, svgPath(FACE.tongue));
    pg.restore();
  }
  pg.restore();
  if (pose.dots) FACE.dots.forEach((c) => fill(FACE_C.extra, ell(c)));
  if (pose.sparkles) FACE.sparkles.forEach((d) => fill(FACE_C.spark, svgPath(d)));
  if (pose.heart) fill(FACE_C.heart, svgPath(FACE.heart));
  pg.restore();
}

// A small four-point sparkle (the AI badge, the header).
function sparkle(pg, cx, cy, r, color) {
  pg.save().transform(1, 0, 0, -1, cx, pg.h - cy).op(`${rgb(color)} rg ${svgPath(star(0, 0, r))} f`).restore();
}

/* ---------- the document ---------- */
/**
 * Make the PDF.
 *   messages        the chat (views/chat.js messages)
 *   title           shown at the top and on every page
 *   date            when it was saved
 *   includeSources  keep "From …" lines and the notes the AI used (and their [n] numbers)
 *   selftalk        self-talk settings, so lines read the way the person chose (lib/selftalk.js voice)
 *   base            the site's address, to turn its own links (#/help) into web links
 *   rasterize       async ({ text, size, bold, italic, color, lineHeight, maxWidth }) => [{ width, height, image }]
 *                   for text the standard fonts can't show; image is { width, height, rgb, alpha } pixels
 * Returns { bytes, pages, messages }.
 */
export async function chatPdf({ messages, title = DEFAULT_TITLE, date = new Date(), includeSources = true, selftalk = {}, base = '', rasterize = null, compress = true } = {}) {
  const msgs = savable(messages);
  const name = String(title || '').trim().slice(0, 80) || DEFAULT_TITLE;
  const abs = (u) => {
    const s = String(u || '');
    if (/^https:\/\/[^\s"'<>]+$/.test(s)) return s;
    if (/^#\/[\w\-/?=&%.~]*$/.test(s) && /^https?:\/\//.test(base)) return `${base.split('#')[0]}${s}`;
    return null;
  };
  const kit = {}; // made per document: gradients

  /* rows: lines of text (or images of lines), each { h, w, draw(pg, x, y, width) } */
  const spacer = (h) => ({ h, w: 0, draw() {} });
  const drawLine = (pg, ln, x, y, lead, size) => {
    const base0 = y + lead / 2 + size * 0.35;
    for (const f of ln.frags) {
      const b = base0 - (f.rise || 0);
      pg.text(x + f.x, b, f.text, { font: f.font, size: f.size, color: f.color, spacing: f.spacing || 0 });
      if (f.url) { pg.line(x + f.x, b + 1.7, x + f.x + f.w, b + 1.7, { color: f.color, width: 0.6, cap: 0 }); pg.link(x + f.x, y, f.w, lead, f.url); }
    }
  };
  // What's left when there is no way to draw other scripts: the characters the fonts have, or a note.
  const fallback = (s) => {
    const kept = [...s].filter((ch) => ch === '\n' || winCode(ch) >= 0).join('').replace(/ {2,}/g, ' ').trim();
    const letters = (v) => (v.match(/\p{L}/gu) || []).length;
    return kept && letters(kept) >= letters(s) / 2 ? kept : null;
  };
  /**
   * Rows for one paragraph: text (with **bold** and [n] when rich), or ready-made styled runs. keep: keep
   * these rows with the next one at a page break (headings).
   */
  async function para(text, style, maxW, { bullet = false, num = null, rich = false, notes = true, runs = null, keep = false } = {}) {
    const indent = num != null ? 18 : bullet ? 13 : 0, lead = style.lead, rows = [];
    const mark = style.color === C.white ? C.white : C.text2;
    const dot = (pg, x, y) => {
      if (num == null) { pg.circle(x + 4.5, y + lead / 2, 1.8, { fill: mark }); return; }
      const n = `${num}.`;
      pg.text(x + indent - 5 - textWidth(n, FONTS.bold, style.size * 0.9), y + lead / 2 + style.size * 0.35, n, { font: FONTS.bold, size: style.size * 0.9, color: mark });
    };
    const src = runs ? runs.map((r) => plainText(r.text)).join('') : plainText(text);
    if (canEncode(src)) {
      const rs = runs ? runs.map((r) => ({ ...r, text: plainText(r.text) })) : rich ? inlineRuns(src, style, { notes }) : [{ ...style, text: src }];
      wrap(rs, maxW - indent).forEach((ln, i) => rows.push({ h: lead, w: ln.w + indent, keep, draw: (pg, x, y) => { if (bullet && i === 0) dot(pg, x, y); drawLine(pg, ln, x + indent, y, lead, style.size); } }));
      return rows;
    }
    // Characters the standard fonts don't have (emoji, many scripts): the page draws these lines as images.
    let shown = rich ? src.replace(/\*\*([^*\n]+)\*\*/g, '$1') : src;
    if (rich && !notes) shown = shown.replace(/\s*\[\d\]/g, '');
    let lines = null;
    if (rasterize) {
      try {
        lines = await rasterize({ text: shown, size: style.size, bold: style.font === FONTS.bold || style.font === FONTS.boldItalic, italic: style.font === FONTS.italic || style.font === FONTS.boldItalic, color: style.color, lineHeight: lead, maxWidth: maxW - indent });
      } catch { lines = null; }
    }
    if (Array.isArray(lines) && lines.length) {
      lines.forEach((ln, i) => {
        const h = Math.max(lead, ln.height || 0);
        rows.push({ h, w: Math.min(maxW, (ln.width || 0) + indent), keep, draw: (pg, x, y) => {
          if (bullet && i === 0) dot(pg, x, y);
          if (ln.image && ln.width > 0 && ln.height > 0) pg.image(pg.doc.image(ln.image), x + indent, y + (h - ln.height) / 2, ln.width, ln.height);
        } });
      });
      return rows;
    }
    const kept = fallback(shown);
    return para(kept || '(This part uses characters the PDF can’t show.)', kept ? style : { ...style, font: FONTS.italic, color: C.text3 }, maxW, { bullet, num, keep });
  }
  const paras = async (list, style, maxW, opts = {}) => {
    const rows = [];
    for (const [i, p] of list.entries()) {
      if (i) rows.push(spacer(p.kind === 'li' && list[i - 1].kind === 'li' ? 2 : 6));
      const got = await para(p.text, style, maxW, { ...opts, bullet: p.kind === 'li', num: p.num ?? null });
      // A lead-in ("Try this:") keeps its last line on the same page as the list it introduces.
      if (got.length && leadIn(p.text) && list[i + 1]?.kind === 'li') got[got.length - 1].keep = true;
      rows.push(...got);
    }
    return rows;
  };
  const leadIn = (t) => /:\s*$/.test(String(t || ''));
  const textParas = (t) => String(t || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean).map((x) => ({ kind: 'p', text: x }));
  const one = (text, style, extra = {}) => [{ ...style, text: plainText(text), ...extra }];

  /* boxes: a frame (or none) around rows; x, w are the outer box */
  // keepNext: a short lead-in ("…:") that starts on the same page as the box after it.
  const box = (rows, { x, w, pad = [0, 0, 0, 0], frame = null, shrink = false, align = 'left', keepNext = false }) => {
    let width = w;
    if (shrink) width = Math.min(w, Math.max(...rows.map((r) => r.w), 24) + pad[1] + pad[3]);
    return { rows, pad, frame, w: width, x: align === 'right' ? x + w - width : x, keepNext };
  };
  const card = (fill, { stroke = null, bar = null, radius = 10, barW = 3.5 } = {}) => (pg, x, y, w, h) => {
    pg.rect(x, y, w, h, { radius, fill, stroke, lineWidth: 0.75 });
    if (bar) { pg.save().clip(x, y, w, h, radius); pg.rect(x, y, barW, h, { fill: bar }); pg.restore(); }
  };
  const inner = (w, pad) => w - pad[1] - pad[3];

  async function meBoxes(m) {
    const pad = [8, 13, 9, 13];
    const rows = await paras(textParas(m.text), { ...T.body, color: C.white }, ME_W - pad[1] - pad[3]);
    return [box(rows, { x: M, w: CW, pad, shrink: true, align: 'right', frame: (pg, x, y, w, h) => pg.gradient(x, y, w, h, kit.brand, { radius: [14, 14, 4, 14] }) })];
  }

  async function botBoxes(m) {
    const out = [];
    const bubbleFrame = (pg, x, y, w, h) => pg.rect(x, y, w, h, { radius: [14, 14, 14, 4], fill: C.surface2 });
    const bubble = async (blocks, opts = {}) => {
      const pad = [8, 13, 9, 13];
      const rows = await paras(blocks, T.body, BOT_W - pad[1] - pad[3], opts);
      if (rows.length) out.push(box(rows, { x: BOT_X, w: BOT_W, pad, shrink: true, frame: bubbleFrame, keepNext: leadIn(blocks.at(-1)?.text) }));
    };
    for (const p of m.parts || []) {
      switch (p?.type) {
        case 'text': await bubble(textParas(p.text)); break;
        case 'ai': if (String(p.text || '').trim()) await bubble(aiParas(p.text), { rich: true, notes: includeSources }); break;
        case 'links': for (const it of p.items || []) {
          const pad = [7, 12, 8, 12], w = inner(BOT_W, pad), url = abs(it.url);
          const rows = [...await para('', T.strong, w, { runs: one(it.title, T.strong, { color: url ? C.primary : C.text, url }), keep: !!it.text })];
          if (it.text) rows.push(...await para(it.text, T.small, w));
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.white, { stroke: C.border }) }));
        } break;
        case 'lines': for (const l of (p.lines || []).filter((x) => x?.id && x?.text)) {
          const pad = [8, 12, 8, 15], w = inner(BOT_W, pad);
          const label = l.topic ? [TOPICS[l.topic]?.name, MOMENT_NAME[l.moment]].filter(Boolean).join(' · ') : '';
          const rows = await para(voice(l.text, selftalk), T.body, w);
          if (label) rows.push(spacer(2), ...await para(label, T.note, w));
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.lavSoft, { bar: C.lav }) }));
        } break;
        case 'traps': for (const it of p.items || []) {
          const pad = [7, 12, 8, 15], w = inner(BOT_W, pad), [strong, soft] = trapColors(it.id);
          const runs = one(it.name || TRAP_BY_ID[it.id]?.name || 'Thinking trap', T.strong, { color: strong, url: abs(`#/traps?t=${it.id}`) });
          if (it.hits?.length) runs.push({ ...T.small, text: plainText(` — you wrote “${it.hits.slice(0, 2).join('”, “')}”`) });
          const rows = await para('', T.strong, w, { runs });
          if (it.question) rows.push(spacer(1), ...await para(`Ask yourself: ${it.question}`, { ...T.small, color: C.text }, w));
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(soft, { bar: strong }) }));
        } break;
        case 'example': {
          const e = p.example;
          if (!e) break;
          out.push(box(await para('An everyday example of the same trap:', T.small, BOT_W), { x: BOT_X, w: BOT_W, keepNext: true }));
          const pad = [9, 13, 10, 16], w = inner(BOT_W, pad), [strong] = trapColors(e.trap);
          const head = [TRAP_BY_ID[e.trap]?.name, lifeName(e.life)].filter(Boolean).join(' · ').toUpperCase();
          const rows = [
            ...await para('', T.kicker, w, { runs: one(head, T.kicker, { color: strong, url: abs(`#/traps?t=${e.trap}`) }), keep: true }), spacer(2),
            ...await para(e.situation, T.small, w), spacer(3),
            ...await para(`“${e.thought}”`, { ...T.body, font: FONTS.italic }, w), spacer(7),
            { h: 1, w: 0, draw: (pg, x, y, ww) => pg.line(x, y + 0.5, x + ww, y + 0.5, { color: C.border, width: 0.75 }) }, spacer(7),
            ...await para('A KINDER, MORE BALANCED THOUGHT', { ...T.kicker, color: C.good }, w, { keep: true }), spacer(2),
            ...await para(e.balanced, T.body, w),
          ];
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.white, { stroke: C.border, bar: strong, radius: 12 }) }));
        } break;
        case 'crisis': {
          const pad = [10, 14, 11, 17], w = inner(BOT_W, pad);
          const rows = [
            ...await para(CRISIS.title, { ...T.strong, size: 10.5, color: C.crisis }, w, { keep: true }), spacer(4),
            ...await para('', T.small, w, { runs: inlineRuns(plainText(CRISIS.body), { ...T.small, color: C.text }) }), spacer(4),
            ...await para('', T.strong, w, { runs: one(CRISIS.link, { ...T.strong, size: 9.5 }, { color: C.crisis, url: abs('#/help') }) }),
          ];
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.crisisSoft, { bar: C.crisis, barW: 4, radius: 12 }) }));
        } break;
        case 'breathe': {
          const pad = [9, 13, 10, 13], w = inner(BOT_W, pad);
          const rows = [
            ...await para('Breathing pacer', T.strong, w, { keep: true }), spacer(2),
            ...await para('The companion offered a one-minute breathing pacer here: breathe in gently for 4, then out slowly for 6.', T.small, w), spacer(3),
            ...await para('', T.small, w, { runs: one('Open paced breathing', { ...T.small, font: FONTS.bold }, { color: C.primary, url: abs('#/exercise/paced-breathing?tab=do') }) }),
          ];
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.skySoft, { radius: 12 }) }));
        } break;
        case 'summary': {
          const pad = [11, 14, 12, 14], w = inner(BOT_W, pad), col = 112;
          const rows = [...await para(p.title || 'Your thought record', { ...T.strong, size: 11.5, lead: 16 }, w, { keep: true }), spacer(6)];
          for (const [i, [label, value]] of (p.rows || []).entries()) {
            if (i) rows.push(spacer(5));
            const vals = await para(String(value || '—'), { ...T.body, size: 10, lead: 14.4 }, w - col);
            const lab = fit(plainText(String(label || '')).toUpperCase(), T.kicker, col - 10);
            vals.forEach((r, j) => rows.push({ h: r.h, w: r.w + col, draw: (pg, x, y, ww) => {
              if (!j) pg.text(x, y + 10.4, lab, { font: T.kicker.font, size: T.kicker.size, color: C.text2, spacing: T.kicker.spacing });
              r.draw(pg, x + col, y, ww - col);
            } }));
          }
          if (p.saved) {
            rows.push(spacer(7), { h: 13, w, draw: (pg, x, y) => {
              pg.line(x + 0.5, y + 7, x + 3.6, y + 10, { color: C.good, width: 1.3 });
              pg.line(x + 3.6, y + 10, x + 9, y + 3.5, { color: C.good, width: 1.3 });
              pg.text(x + 14, y + 9.6, 'Saved to your thought records', { font: FONTS.bold, size: 8.5, color: C.good });
            } });
          }
          out.push(box(rows, { x: BOT_X, w: BOT_W, pad, frame: card(C.mintSoft, { stroke: C.mintEdge, radius: 14 }) }));
        } break;
        case 'source': if (includeSources && p.title) {
          const url = abs(p.url);
          const runs = [{ ...T.note, text: 'From ' }, ...one(p.title, T.note, { font: FONTS.bold, color: url ? C.primary : C.text2, url })];
          if (p.source && p.source !== p.title) runs.push(...one(` · ${p.source}`, T.note));
          out.push(box(await para('', T.note, BOT_W, { runs }), { x: BOT_X, w: BOT_W }));
        } break;
        case 'sources': if (includeSources && p.items?.length) {
          const rows = [...await para('NOTES THE AI USED', T.kicker, BOT_W, { keep: true }), spacer(1)];
          for (const it of p.items) {
            const url = abs(it.url);
            const runs = [...one(`${it.n}. `, T.note), ...one(it.title || 'Note', T.note, { font: FONTS.bold, color: url ? C.primary : C.text2, url })];
            if (it.source) runs.push(...one(` · ${it.source}`, T.note));
            rows.push(...await para('', T.note, BOT_W, { runs }));
          }
          out.push(box(rows, { x: BOT_X, w: BOT_W }));
        } break;
        default: break; // reply buttons and anything new are left out
      }
    }
    return out;
  }

  /* ---------- lay out every message into pages ---------- */
  const pages = [];
  let page = null, y = 0;
  const newPage = () => { page = { draws: [] }; pages.push(page); y = TOP; };
  newPage();

  // The header (first page): a soft gradient band with the face, the title and when it was saved.
  const titleStyle = { font: FONTS.bold, size: 20, color: C.text, lead: 24 };
  const textX = M + 18 + 76 + 18, textW = M + CW - 18 - textX;
  // A long title gets a smaller size over two lines (80 characters fit); the cut is only a guard.
  let titleRows = await para(name, titleStyle, textW);
  if (titleRows.length > 1) titleRows = await para(name, { ...titleStyle, size: 16.5, lead: 20 }, textW);
  if (titleRows.length > 2) titleRows = titleRows.slice(0, 2);
  const meta1 = `Saved ${fmtDay(date)} at ${fmtTime(date)}`;
  const count = msgs.length;
  const meta2 = `${count} message${count === 1 ? '' : 's'} · Made on this device. Nothing was uploaded.`;
  // kicker, title lines, two lines about the file; 22 points above and below, the face centred beside them
  const headH = 86 + titleRows.reduce((a, r) => a + r.h, 0);
  page.draws.push((pg) => {
    pg.gradient(M, TOP, CW, headH, kit.band, { radius: 18 });
    pg.save().clip(M, TOP, CW, headH, 18);
    pg.circle(M + CW - 34, TOP + 6, 58, { fill: C.sky, alpha: 0.13 });
    pg.circle(M + CW - 128, TOP + headH + 14, 44, { fill: C.pink, alpha: 0.12 });
    pg.circle(M + CW - 92, TOP + headH * 0.42, 15, { fill: C.sun, alpha: 0.32 });
    pg.restore();
    pg.rect(M, TOP, CW, headH, { radius: 18, stroke: '#dcd6f5', lineWidth: 0.75 });
    drawFace(pg, M + 18, TOP + (headH - 76) / 2, 76, 'idle');
    sparkle(pg, M + 92, TOP + 22, 4.2, C.sun);
    sparkle(pg, M + 100, TOP + 33, 2.6, C.lav);
    let ty = TOP + 28;
    pg.text(textX, ty, 'CBT TOOLKIT  ·  COMPANION CHAT', { font: FONTS.bold, size: 7.5, color: C.lavInk, spacing: 1 });
    ty += 6;
    for (const r of titleRows) { r.draw(pg, textX, ty, textW); ty += r.h; }
    ty += 14;
    pg.text(textX, ty, meta1, { font: FONTS.regular, size: 9.5, color: C.text2 });
    ty += 14;
    pg.text(textX, ty, meta2, { font: FONTS.regular, size: 8.5, color: C.text3 });
  });
  y = TOP + headH + 22;

  // How much of a box must fit before it starts on a page: all of a small one (kept in one piece), or the
  // first two rows of content of a big one, with any headings and spacers before them.
  const full = (b) => b.pad[0] + b.rows.reduce((a, r) => a + r.h, 0) + b.pad[2];
  const headRows = (b) => {
    const all = full(b);
    if (all <= 140) return all;
    let h = b.pad[0], n = 0, i = 0;
    while (i < b.rows.length && n < 2) { const r = b.rows[i++]; h += r.h; if (r.h >= 8 && !r.keep) n++; }
    return h + b.pad[2];
  };
  // With a short lead-in, the start of the box after it must fit too.
  const needAt = (boxes, k) => (boxes[k].keepNext && boxes[k + 1] && full(boxes[k]) <= 140 ? full(boxes[k]) + BOX_GAP + needAt(boxes, k + 1) : headRows(boxes[k]));
  // Place a box, splitting it between rows when the page fills. first(pg, top) runs at its first piece.
  const place = (b, first = null) => {
    let i = 0, start = true;
    while (i < b.rows.length) {
      if (!start) while (i < b.rows.length - 1 && b.rows[i].h < 8) i++; // no spacer at the top of a new page
      const top = y;
      let h = b.pad[0], j = i;
      while (j < b.rows.length && (j === i || top + h + b.rows[j].h + b.pad[2] <= LIMIT)) { h += b.rows[j].h; j++; }
      // Never carry a single line over to the next page on its own: take one more line with it.
      const lines = (from, to) => b.rows.slice(from, to).filter((r) => r.h >= 8 && !r.keep).length;
      if (j < b.rows.length && lines(j, b.rows.length) === 1 && lines(i, j) >= 3) { j--; h -= b.rows[j].h; }
      // Don't end a piece with a spacer or a heading: they go over with what follows.
      while (j < b.rows.length && j - 1 > i && (b.rows[j - 1].h < 8 || b.rows[j - 1].keep)) { j--; h -= b.rows[j].h; }
      h += b.pad[2];
      const rows = b.rows.slice(i, j), isFirst = start;
      page.draws.push((pg) => {
        if (b.frame) b.frame(pg, b.x, top, b.w, h);
        let ry = top + b.pad[0];
        for (const r of rows) { r.draw(pg, b.x + b.pad[3], ry, b.w - b.pad[1] - b.pad[3]); ry += r.h; }
        if (isFirst && first) first(pg, top);
      });
      y = top + h; i = j; start = false;
      if (i < b.rows.length) newPage();
    }
  };

  let lastDay = '';
  for (const m of msgs) {
    const boxes = m.who === 'me' ? await meBoxes(m) : await botBoxes(m);
    if (!boxes.length) continue;
    const when = Number.isFinite(m.at) ? new Date(m.at) : null;
    const day = when ? fmtDate(when) : '';
    const divider = day && day !== lastDay;
    if (day) lastDay = day;
    const need = (divider ? 30 : 0) + LABEL_H + needAt(boxes, 0);
    if (y > TOP && y + MSG_GAP + need > LIMIT) newPage(); else if (y > TOP) y += MSG_GAP;
    if (divider) {
      const label = fmtDay(when), lw = textWidth(label, FONTS.bold, 7.5, 0.4) + 22, top = y;
      page.draws.push((pg) => {
        pg.line(M, top + 9, M + CW / 2 - lw / 2 - 8, top + 9, { color: C.border, width: 0.6 });
        pg.line(M + CW / 2 + lw / 2 + 8, top + 9, M + CW, top + 9, { color: C.border, width: 0.6 });
        pg.rect(M + CW / 2 - lw / 2, top, lw, 18, { radius: 9, fill: C.surface2 });
        pg.text(M + CW / 2 - lw / 2 + 11, top + 12, label, { font: FONTS.bold, size: 7.5, color: C.text2, spacing: 0.4 });
      });
      y += 30;
    }
    const who = m.who === 'me' ? 'YOU' : m.ai ? 'COMPANION  ·  AI REPLY' : 'COMPANION';
    const label = when ? `${who}  ·  ${fmtTime(when)}` : who;
    const lw = textWidth(label, T.kicker.font, T.kicker.size, T.kicker.spacing) - T.kicker.spacing;
    const ly = y;
    page.draws.push((pg) => pg.text(m.who === 'me' ? M + CW - lw : BOT_X, ly + 9, label, { font: T.kicker.font, size: T.kicker.size, color: C.text3, spacing: T.kicker.spacing }));
    y += LABEL_H;
    for (const [i, b] of boxes.entries()) {
      if (i) { if (y + BOX_GAP + needAt(boxes, i) > LIMIT) newPage(); else y += BOX_GAP; }
      const face = i === 0 && m.who === 'bot' ? (pg, top) => {
        drawFace(pg, M - 1, top - 2, AV + 2, MOODS_OK.has(m.mood) ? m.mood : 'idle');
        if (m.ai) { pg.circle(M + AV - 1, top + AV - 3, 5.6, { fill: C.pink, stroke: C.white, lineWidth: 1.2 }); sparkle(pg, M + AV - 1, top + AV - 3, 3.3, C.white); }
      } : null;
      place(b, face);
    }
  }

  // The closing note: what this file is, and what the companion is.
  {
    const pad = [11, 15, 12, 15], w = CW - pad[1] - pad[3];
    const help = abs('#/help');
    const runs = [
      ...one(`This PDF was made on your device on ${fmtDate(date)}, and nothing was uploaded. It holds what you wrote, so keep it somewhere private. The companion is a self-help guide, not a therapist, and it can get things wrong. A doctor or mental health professional can help you go further, and the `, T.note),
      ...one('Get help now', T.note, { font: FONTS.bold, color: C.primary, url: help }),
      ...one(' page lists support lines.', T.note),
    ];
    const rows = [...await para('About this copy', { ...T.strong, size: 9.5, lead: 13 }, w, { keep: true }), spacer(2), ...await para('', T.note, w, { runs })];
    const b = box(rows, { x: M, w: CW, pad, frame: card(C.surface2, { radius: 12 }) });
    if (y + 20 + headRows(b) > LIMIT) newPage(); else y += 20;
    place(b);
  }

  /* ---------- draw ---------- */
  const doc = new PdfDoc({ title: name, subject: 'A chat with the CBT companion', date });
  kit.brand = doc.gradient([[0, '#1f6f78'], [0.58, '#2c5fd8'], [1, '#5a48d6']], { from: [0, 0.15], to: [1, 0.85] });
  kit.band = doc.gradient([[0, C.skySoft], [0.55, C.lavSoft], [1, C.pinkSoft]], { from: [0, 0.3], to: [1, 0.7] });
  const foot = plainText(name);
  const footTitle = canEncode(foot) ? foot : 'Companion chat';
  pages.forEach((p, i) => {
    const pg = doc.addPage(PAGE.w, PAGE.h);
    for (const d of p.draws) d(pg);
    const fy = PAGE.h - 30;
    pg.line(M, fy - 13, M + CW, fy - 13, { color: C.border, width: 0.6 });
    drawFace(pg, M - 1, fy - 9, 12, 'idle');
    const right = `Page ${i + 1} of ${pages.length}`;
    const rw = textWidth(right, FONTS.regular, 7.5);
    pg.text(M + 15, fy, fit(`CBT Toolkit  ·  ${footTitle}`, { font: FONTS.regular, size: 7.5 }, CW - rw - 40), { font: FONTS.regular, size: 7.5, color: C.text3 });
    pg.text(M + CW - rw, fy, right, { font: FONTS.regular, size: 7.5, color: C.text3 });
  });
  return { bytes: await doc.save({ compress }), pages: pages.length, messages: msgs.length };
}

const MOODS_OK = new Set(Object.keys(POSES));
