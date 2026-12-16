// Text the standard PDF fonts can't show (emoji, Arabic, Chinese, Hindi and many more), drawn with the
// browser's own fonts as images for the PDF of a chat (lib/chatpdf.js). Each line becomes one image with an
// alpha mask, so it sits cleanly on any bubble colour. Drawn at 3 pixels per point, so it stays sharp in print.
const SCALE = 3;

const segmenter = (granularity) => {
  try { return typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity }) : null; } catch { return null; }
};
const WORDS = segmenter('word');
const GRAPHEMES = segmenter('grapheme');
const pieces = (s) => (WORDS ? [...WORDS.segment(s)].map((x) => x.segment) : s.split(/(\s+)/).filter(Boolean));
const graphemes = (s) => (GRAPHEMES ? [...GRAPHEMES.segment(s)].map((x) => x.segment) : Array.from(s));

/** Break text into lines no wider than maxWidth, at word boundaries (any script), splitting very long words. */
export function wrapText(measure, text, maxWidth) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    const push = () => { out.push(line.trimEnd()); line = ''; };
    for (const piece of pieces(para)) {
      if (!line.trim() || measure((line + piece).trimEnd()) <= maxWidth) line = line.trim() ? line + piece : piece.trimStart();
      else { push(); line = piece.trimStart(); }
      if (measure(line.trimEnd()) > maxWidth) { // one piece is wider than a line: break it between letters
        let part = '';
        for (const g of graphemes(line)) {
          if (part && measure(part + g) > maxWidth) { out.push(part); part = ''; }
          part += g;
        }
        line = part;
      }
    }
    push();
  }
  return out;
}

/**
 * The rasterize() that lib/chatpdf.js asks for: the lines of the text as images.
 * Returns [{ width, height, image: { width, height, rgb, alpha } }] with width and height in points.
 */
export async function rasterizeText({ text, size = 10.5, bold = false, italic = false, color = '#1c1f1e', lineHeight = size * 1.45, maxWidth = 400 }) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  if (document.fonts?.ready) { try { await document.fonts.ready; } catch { /* draw with what's there */ } }
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const font = `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${size}px ${family}`;
  ctx.font = font;
  const lines = wrapText((s) => ctx.measureText(s).width, text, maxWidth);
  return lines.map((line) => {
    const w = Math.min(maxWidth, ctx.measureText(line).width);
    if (!line || w <= 0) return { width: 0, height: lineHeight, image: null };
    const W = Math.max(1, Math.ceil(w * SCALE) + 2), H = Math.max(1, Math.ceil(lineHeight * SCALE));
    canvas.width = W; canvas.height = H; // also clears the canvas and resets the drawing state
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.scale(SCALE, SCALE);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(line, 0, lineHeight / 2);
    const px = ctx.getImageData(0, 0, W, H).data;
    const rgb = new Uint8Array(W * H * 3), alpha = new Uint8Array(W * H);
    for (let i = 0, j = 0, k = 0; k < W * H; i += 4, j += 3, k++) { rgb[j] = px[i]; rgb[j + 1] = px[i + 1]; rgb[j + 2] = px[i + 2]; alpha[k] = px[i + 3]; }
    return { width: W / SCALE, height: H / SCALE, image: { width: W, height: H, rgb, alpha } };
  });
}
