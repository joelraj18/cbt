// A small PDF writer for files made on this device: no library, nothing uploaded.
//
// It covers what the saved chat needs: A4 pages; the standard Helvetica fonts, with text in the WinAnsi
// character set measured by the real glyph widths so lines wrap where a reader expects; filled and outlined
// shapes with rounded corners; gradients; see-through colour; link annotations; RGB images with an alpha mask
// (for text the standard fonts can't show, drawn by the browser); document info; and a correct
// cross-reference table. Page content and images are compressed when the browser can (CompressionStream).
//
// Coordinates are in points (1/72 inch) from the top-left corner of the page, y going down, like the screen.
import { WIDTHS } from './pdffonts.js';

export const A4 = { w: 595.28, h: 841.89 };

export const FONTS = { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique', boldItalic: 'Helvetica-BoldOblique' };
const METRICS = { Helvetica: WIDTHS.Helvetica, 'Helvetica-Bold': WIDTHS['Helvetica-Bold'], 'Helvetica-Oblique': WIDTHS.Helvetica, 'Helvetica-BoldOblique': WIDTHS['Helvetica-Bold'] };

// Windows-1252 (WinAnsi) codes 128 to 159. Codes 32 to 126 and 160 to 255 are the same as Unicode.
const HIGH = new Map([[0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87],
  [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A], [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97], [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A],
  [0x203A, 0x9B], [0x0153, 0x9C], [0x017E, 0x9E], [0x0178, 0x9F]]);

/** The WinAnsi code of one character, or -1 if the standard fonts can't show it. */
export function winCode(ch) {
  const c = ch.codePointAt(0);
  if ((c >= 32 && c < 127) || (c >= 160 && c < 256)) return c;
  return HIGH.get(c) ?? -1;
}

// Characters that have a plain equivalent the standard fonts can show, and invisible ones to drop.
const PLAIN = {
  '‐': '-', '‑': '-', '‒': '-', '⁃': '-', '−': '-', '―': '—',
  '→': '->', '←': '<-', '↔': '<->', '⇒': '=>', '≈': '~', '≤': '<=', '≥': '>=', '≠': '!=',
  '′': '’', '″': '”', '‛': '‘', '‟': '“', '∙': '•', '●': '•', '▪': '•', '‣': '•',
  ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', '\t': ' ',
  '​': '', '‌': '', '‍': '', '⁠': '', '﻿': '', '︎': '', '️': '', '­': '', '\r': '', ' ': '\n', ' ': '\n',
};
const PLAIN_RE = new RegExp(`[${Object.keys(PLAIN).map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).join('')}]`, 'g');

/** Text made ready for the standard fonts: accents composed, and plain dashes, arrows and spaces. */
export function plainText(s) { return String(s ?? '').normalize('NFC').replace(PLAIN_RE, (c) => PLAIN[c]); }

/** True if the standard fonts can show every character (line breaks allowed). Use on plainText output. */
export function canEncode(s) {
  for (const ch of String(s)) if (ch !== '\n' && winCode(ch) < 0) return false;
  return true;
}

/** Width of a line of text in points. spacing is extra space after each character (Tc). */
export function textWidth(s, font = FONTS.regular, size = 10, spacing = 0) {
  const w = METRICS[font] || METRICS.Helvetica;
  let t = 0, n = 0;
  for (const ch of String(s)) { const c = winCode(ch); t += c >= 32 ? w[c - 32] : 556; n++; }
  return (t * size) / 1000 + spacing * n;
}

// Numbers as PDF writes them: no exponents, at most 2 (or 3) decimals.
const num = (v) => { const r = Math.round(v * 100) / 100; return Object.is(r, -0) ? '0' : String(r); };
const num3 = (v) => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) ? '0' : String(r); };

/** '#rrggbb' (or [r, g, b] from 0 to 1) as the three numbers PDF uses. */
export function rgb(c) {
  if (Array.isArray(c)) return c.map(num3).join(' ');
  const h = String(c || '#000000').replace('#', '');
  const v = h.length === 3 ? h.split('').map((x) => parseInt(x + x, 16)) : [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return v.map((x) => num3((Number.isFinite(x) ? x : 0) / 255)).join(' ');
}

/** A string in a content stream: WinAnsi bytes, with ( ) \ escaped and the rest as octal so the stream stays ASCII. */
export function pdfString(s) {
  let out = '(';
  for (const ch of String(s)) {
    let c = winCode(ch);
    if (c < 0) c = 63; // ?
    if (c === 40 || c === 41 || c === 92) out += `\\${String.fromCharCode(c)}`;
    else if (c < 32 || c > 126) out += `\\${c.toString(8).padStart(3, '0')}`;
    else out += String.fromCharCode(c);
  }
  return `${out})`;
}

// A text string outside the page (title, author): plain ASCII as is, anything else as UTF-16 with a byte-order mark.
function textString(s) {
  const t = String(s ?? '');
  if (/^[\x20-\x7e]*$/.test(t)) return `(${t.replace(/[\\()]/g, '\\$&')})`;
  let hex = 'FEFF';
  for (let i = 0; i < t.length; i++) hex += t.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

/** A date as PDF writes it: D:YYYYMMDDHHmmSS+HH'mm' (local time). */
export function pdfDate(d = new Date()) {
  const p = (v) => String(v).padStart(2, '0');
  const off = -d.getTimezoneOffset(), a = Math.abs(off);
  return `D:${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${off >= 0 ? '+' : '-'}${p(Math.floor(a / 60))}'${p(a % 60)}'`;
}

const K = 0.5523; // control-point distance for a quarter circle drawn with a Bézier curve

/**
 * A rounded rectangle path in PDF space (y up): (x, y) is the bottom-left corner. r is one radius or
 * [top-left, top-right, bottom-right, bottom-left] as seen on the page.
 */
export function roundRectPath(x, y, w, h, r = 0) {
  const m = Math.max(0, Math.min(w, h) / 2);
  const [tl, tr, br, bl] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.max(0, Math.min(+v || 0, m)));
  const R = x + w, T = y + h;
  return [
    `${num(x + bl)} ${num(y)} m`, `${num(R - br)} ${num(y)} l`,
    br ? `${num(R - br + br * K)} ${num(y)} ${num(R)} ${num(y + br - br * K)} ${num(R)} ${num(y + br)} c` : '',
    `${num(R)} ${num(T - tr)} l`,
    tr ? `${num(R)} ${num(T - tr + tr * K)} ${num(R - tr + tr * K)} ${num(T)} ${num(R - tr)} ${num(T)} c` : '',
    `${num(x + tl)} ${num(T)} l`,
    tl ? `${num(x + tl - tl * K)} ${num(T)} ${num(x)} ${num(T - tl + tl * K)} ${num(x)} ${num(T - tl)} c` : '',
    `${num(x)} ${num(y + bl)} l`,
    bl ? `${num(x)} ${num(y + bl - bl * K)} ${num(x + bl - bl * K)} ${num(y)} ${num(x + bl)} ${num(y)} c` : '',
    'h',
  ].filter(Boolean).join(' ');
}

/** An ellipse path, in whatever space the caller is drawing in. */
export function ellipsePath(cx, cy, rx, ry = rx) {
  const kx = rx * K, ky = ry * K;
  return [`${num(cx + rx)} ${num(cy)} m`,
    `${num(cx + rx)} ${num(cy + ky)} ${num(cx + kx)} ${num(cy + ry)} ${num(cx)} ${num(cy + ry)} c`,
    `${num(cx - kx)} ${num(cy + ry)} ${num(cx - rx)} ${num(cy + ky)} ${num(cx - rx)} ${num(cy)} c`,
    `${num(cx - rx)} ${num(cy - ky)} ${num(cx - kx)} ${num(cy - ry)} ${num(cx)} ${num(cy - ry)} c`,
    `${num(cx + kx)} ${num(cy - ry)} ${num(cx + rx)} ${num(cy - ky)} ${num(cx + rx)} ${num(cy)} c`, 'h'].join(' ');
}

/**
 * SVG path data as PDF path operators: the absolute commands M, L, H, V, C, Q and Z, which is what the
 * companion's face uses (relative ones are skipped). Quadratic curves become the matching cubic ones.
 */
export function svgPath(d) {
  const t = String(d).match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [];
  const isCmd = (v) => /^[A-Za-z]$/.test(v);
  const out = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const n = () => parseFloat(t[i++]);
  while (i < t.length) {
    if (isCmd(t[i])) { cmd = t[i++]; if (cmd === 'z') cmd = 'Z'; }
    if (cmd === 'Z') { out.push('h'); x = sx; y = sy; cmd = ''; continue; }
    if (i >= t.length || isCmd(t[i])) continue;
    switch (cmd) {
      case 'M': x = n(); y = n(); sx = x; sy = y; out.push(`${num(x)} ${num(y)} m`); cmd = 'L'; break;
      case 'L': x = n(); y = n(); out.push(`${num(x)} ${num(y)} l`); break;
      case 'H': x = n(); out.push(`${num(x)} ${num(y)} l`); break;
      case 'V': y = n(); out.push(`${num(x)} ${num(y)} l`); break;
      case 'C': { const a = [n(), n(), n(), n(), n(), n()]; out.push(`${a.map(num).join(' ')} c`); x = a[4]; y = a[5]; break; }
      case 'Q': {
        const qx = n(), qy = n(), ex = n(), ey = n();
        out.push(`${num(x + (2 / 3) * (qx - x))} ${num(y + (2 / 3) * (qy - y))} ${num(ex + (2 / 3) * (qx - ex))} ${num(ey + (2 / 3) * (qy - ey))} ${num(ex)} ${num(ey)} c`);
        x = ex; y = ey; break;
      }
      default: i++;
    }
  }
  return out.join(' ');
}

class Page {
  constructor(doc, w, h) { this.doc = doc; this.w = w; this.h = h; this.ops = []; this.links = []; }

  /** Write raw content-stream operators (in the current coordinate system). */
  op(s) { this.ops.push(s); return this; }
  save() { return this.op('q'); }
  restore() { return this.op('Q'); }
  /** Concatenate a matrix with the current one (PDF space). */
  transform(a, b, c, d, e, f) { return this.op(`${num3(a)} ${num3(b)} ${num3(c)} ${num3(d)} ${num(e)} ${num(f)} cm`); }
  alpha(a) { return a == null || a >= 1 ? this : this.op(`/${this.doc.alpha(a)} gs`); }

  paint(path, { fill, stroke, lineWidth = 1, alpha } = {}) {
    if (!fill && !stroke) return this;
    this.save().alpha(alpha);
    if (fill) this.op(`${rgb(fill)} rg`);
    if (stroke) this.op(`${rgb(stroke)} RG ${num(lineWidth)} w`);
    return this.op(`${path} ${fill && stroke ? 'B' : fill ? 'f' : 'S'}`).restore();
  }

  /** A rectangle with optional rounded corners (radius: one number or [tl, tr, br, bl]). */
  rect(x, y, w, h, { radius = 0, ...paint } = {}) {
    return this.paint(roundRectPath(x, this.h - y - h, w, h, radius), paint);
  }

  circle(cx, cy, r, paint = {}) { return this.paint(ellipsePath(cx, this.h - cy, r, r), paint); }

  line(x1, y1, x2, y2, { color = '#000000', width = 1, alpha, cap = 1 } = {}) {
    return this.save().alpha(alpha).op(`${rgb(color)} RG ${num(width)} w ${cap} J ${num(x1)} ${num(this.h - y1)} m ${num(x2)} ${num(this.h - y2)} l S`).restore();
  }

  /** Fill a (rounded) rectangle with a gradient made by doc.gradient(). */
  gradient(x, y, w, h, shading, { radius = 0, alpha } = {}) {
    const by = this.h - y - h;
    return this.save().alpha(alpha).op(`${roundRectPath(x, by, w, h, radius)} W n`).transform(w, 0, 0, h, x, by).op(`/${shading} sh`).restore();
  }

  /** Clip what follows (until restore) to a rounded rectangle. */
  clip(x, y, w, h, radius = 0) { return this.op(`${roundRectPath(x, this.h - y - h, w, h, radius)} W n`); }

  /**
   * One line of text, its baseline at y. Text must already be plainText; characters the fonts can't show
   * print as "?" (check with canEncode first). spacing adds room after each character.
   */
  text(x, y, s, { font = FONTS.regular, size = 10, color = '#000000', alpha, spacing = 0 } = {}) {
    if (!s) return this;
    const f = this.doc.font(font);
    this.save().alpha(alpha);
    this.op(`BT /${f} ${num(size)} Tf ${rgb(color)} rg${spacing ? ` ${num3(spacing)} Tc` : ''} ${num(x)} ${num(this.h - y)} Td ${pdfString(s)} Tj ET`);
    return this.restore();
  }

  /** Make an area a link. Web addresses only (https:, or the site's own pages made absolute by the caller). */
  link(x, y, w, h, url) {
    if (/^https?:\/\/[^\s]+$/i.test(String(url || ''))) this.links.push({ rect: [x, this.h - y - h, x + w, this.h - y], url: String(url) });
    return this;
  }

  /** Draw an image made by doc.image() into a box. */
  image(name, x, y, w, h) {
    return this.save().transform(w, 0, 0, h, x, this.h - y - h).op(`/${name} Do`).restore();
  }
}

async function deflate(bytes) {
  if (typeof CompressionStream !== 'function') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return null; }
}

function randomHex(n = 16) {
  const b = new Uint8Array(n);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
  return [...b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export class PdfDoc {
  constructor({ title = '', author = '', subject = '', creator = 'CBT Toolkit', producer = 'CBT Toolkit (made on this device)', lang = 'en', date = new Date() } = {}) {
    this.info = { title, author, subject, creator, producer, lang, date };
    this.pages = [];
    this.fonts = new Map(); // base font -> resource name
    this.alphas = new Map(); // alpha -> resource name
    this.shadings = []; // { name, dict }
    this.images = []; // { name, width, height, rgb, alpha }
  }

  addPage(w = A4.w, h = A4.h) { const p = new Page(this, w, h); this.pages.push(p); return p; }

  font(base) {
    const b = METRICS[base] ? base : FONTS.regular;
    if (!this.fonts.has(b)) this.fonts.set(b, `F${this.fonts.size + 1}`);
    return this.fonts.get(b);
  }

  alpha(a) {
    const k = num3(Math.max(0, Math.min(1, a)));
    if (!this.alphas.has(k)) this.alphas.set(k, `GS${this.alphas.size + 1}`);
    return this.alphas.get(k);
  }

  /**
   * A linear gradient to use with page.gradient(). stops: [[0, '#hex'], …, [1, '#hex']]. from/to are points
   * in the box being filled, from 0 to 1 with y going down: the default runs from the left edge to the right.
   */
  gradient(stops, { from = [0, 0.5], to = [1, 0.5] } = {}) {
    const s = stops.length > 1 ? stops : [[0, stops[0]?.[1]], [1, stops[0]?.[1]]];
    const fn = (a, b) => `<< /FunctionType 2 /Domain [0 1] /C0 [${rgb(a)}] /C1 [${rgb(b)}] /N 1 >>`;
    const parts = s.slice(1).map((st, i) => fn(s[i][1], st[1]));
    const func = parts.length === 1 ? parts[0]
      : `<< /FunctionType 3 /Domain [0 1] /Functions [${parts.join(' ')}] /Bounds [${s.slice(1, -1).map((st) => num3(st[0])).join(' ')}] /Encode [${parts.map(() => '0 1').join(' ')}] >>`;
    const name = `Sh${this.shadings.length + 1}`;
    // The box is mapped to a 1 × 1 square with y going up, so flip the y of the points given.
    this.shadings.push({ name, dict: `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${num3(from[0])} ${num3(1 - from[1])} ${num3(to[0])} ${num3(1 - to[1])}] /Function ${func} /Extend [true true] >>` });
    return name;
  }

  /** An image from RGB bytes (width × height × 3), with an optional alpha mask (width × height). */
  image({ width, height, rgb: bytes, alpha = null }) {
    if (!(width > 0 && height > 0) || !bytes || bytes.length < width * height * 3) throw new Error('Bad image');
    const name = `Im${this.images.length + 1}`;
    this.images.push({ name, width, height, rgb: bytes, alpha: alpha && alpha.length >= width * height ? alpha : null });
    return name;
  }

  /** The finished file as bytes. compress: deflate streams when the browser can (on by default). */
  async save({ compress = true } = {}) {
    const enc = new TextEncoder();
    const objs = []; // each: { dict, stream? }
    const add = (dict = '', stream = null) => { objs.push({ dict, stream }); return objs.length; };
    const pack = async (bytes, extra = '') => {
      const z = compress ? await deflate(bytes) : null;
      return z && z.length < bytes.length ? { data: z, dict: `${extra} /Length ${z.length} /Filter /FlateDecode` } : { data: bytes, dict: `${extra} /Length ${bytes.length}` };
    };

    const catalog = add(), pagesObj = add(), infoObj = add(), resObj = add();
    const fontRefs = [...this.fonts].map(([base, name]) => [name, add(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`)]);
    const imageRefs = [];
    for (const im of this.images) {
      let mask = '';
      if (im.alpha) {
        const a = await pack(im.alpha.subarray(0, im.width * im.height), `/Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Interpolate true`);
        mask = ` /SMask ${add(`<<${a.dict} >>`, a.data)} 0 R`;
      }
      const c = await pack(im.rgb.subarray(0, im.width * im.height * 3), `/Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Interpolate true${mask}`);
      imageRefs.push([im.name, add(`<<${c.dict} >>`, c.data)]);
    }

    const kids = [];
    for (const p of this.pages) {
      const content = await pack(enc.encode(p.ops.join('\n')));
      const contentRef = add(`<<${content.dict} >>`, content.data);
      const annots = p.links.map((l) => add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.map(num).join(' ')}] /Border [0 0 0] /A << /Type /Action /S /URI /URI ${textString(l.url)} >> >>`));
      kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${num(p.w)} ${num(p.h)}] /Resources ${resObj} 0 R /Contents ${contentRef} 0 R${annots.length ? ` /Annots [${annots.map((a) => `${a} 0 R`).join(' ')}]` : ''} >>`));
    }

    const { title, author, subject, creator, producer, lang, date } = this.info;
    objs[catalog - 1].dict = `<< /Type /Catalog /Pages ${pagesObj} 0 R /Lang ${textString(lang)} /ViewerPreferences << /DisplayDocTitle true >> >>`;
    objs[pagesObj - 1].dict = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    objs[infoObj - 1].dict = `<< ${[['Title', title], ['Author', author], ['Subject', subject], ['Creator', creator], ['Producer', producer]]
      .filter(([, v]) => v).map(([k, v]) => `/${k} ${textString(v)}`).join(' ')} /CreationDate (${pdfDate(date)}) /ModDate (${pdfDate(date)}) >>`;
    const dictOf = (list) => list.map(([name, v]) => `/${name} ${v}`).join(' ');
    objs[resObj - 1].dict = `<< /ProcSet [/PDF /Text /ImageC /ImageB]${fontRefs.length ? ` /Font << ${dictOf(fontRefs.map(([n, r]) => [n, `${r} 0 R`]))} >>` : ''}`
      + `${this.alphas.size ? ` /ExtGState << ${dictOf([...this.alphas].map(([a, n]) => [n, `<< /Type /ExtGState /ca ${a} /CA ${a} >>`]))} >>` : ''}`
      + `${this.shadings.length ? ` /Shading << ${dictOf(this.shadings.map((s) => [s.name, s.dict]))} >>` : ''}`
      + `${imageRefs.length ? ` /XObject << ${dictOf(imageRefs.map(([n, r]) => [n, `${r} 0 R`]))} >>` : ''} >>`;

    // Write it out, noting where each object starts for the cross-reference table.
    const chunks = [];
    let size = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); size += b.length; };
    put('%PDF-1.7\n');
    put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A])); // a binary comment, so tools treat the file as binary
    const offsets = [];
    objs.forEach((o, i) => {
      offsets.push(size);
      if (o.stream) { put(`${i + 1} 0 obj\n${o.dict}\nstream\n`); put(o.stream); put('\nendstream\nendobj\n'); }
      else put(`${i + 1} 0 obj\n${o.dict}\nendobj\n`);
    });
    const xref = size;
    const id = randomHex();
    put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f\r\n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n\r\n`).join('')}`);
    put(`trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${infoObj} 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${xref}\n%%EOF\n`);

    const out = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  }
}
