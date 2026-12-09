// Your CBT library: read the text of a PDF you choose (for example a free workbook you downloaded) on this
// device with pdf.js (Apache-2.0, vendored unmodified), so the companion can use it to answer questions.
// The file never leaves your device and is not uploaded anywhere.
const PDFJS = new URL('../../vendor/pdfjs/6.5.438/pdf.min.mjs', import.meta.url).href;
const PDF_WORKER = new URL('../../vendor/pdfjs/6.5.438/pdf.worker.min.mjs', import.meta.url).href;

export const LIMITS = { fileMB: 60, pages: 400, docs: 30, chars: 3_000_000 };

/** Join pdf.js text items into page text, keeping line breaks and spacing roughly as printed. Pure. */
export function itemsToText(items = []) {
  let out = '';
  for (const it of items) {
    if (!it || typeof it.str !== 'string') continue;
    const s = it.str;
    if (s && out && !/\s$/.test(out) && !/^\s/.test(s) && !/[-‐]$/.test(out)) out += ' ';
    out += s;
    if (it.hasEOL) out += '\n';
  }
  // Re-join words hyphenated across lines, tidy spaces.
  return out.replace(/(\w)[-‐]\n(\w)/g, '$1-$2').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

let lib = null;
async function pdfjs() {
  if (lib) return lib;
  lib = await import(PDFJS);
  lib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  return lib;
}

/**
 * Read a PDF File. onProgress(done, total). Returns { title, pages: [text per page], numPages, truncated }.
 * Throws an Error with a friendly message for files that cannot be read.
 */
export async function readPdf(file, { onProgress, signal } = {}) {
  if (!file) throw new Error('No file chosen.');
  if (file.size > LIMITS.fileMB * 1024 * 1024) throw new Error(`That file is larger than ${LIMITS.fileMB} MB. Try one chapter or module at a time.`);
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head) !== '%PDF-') throw new Error('That doesn’t look like a PDF file.');
  const p = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  // Text only: no fonts are loaded, no scripts run (isEvalSupported: false), and only errors are logged.
  const task = p.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, enableXfa: false, stopAtErrors: false, verbosity: 0 });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    task.destroy?.();
    throw new Error(e?.name === 'PasswordException' ? 'That PDF is password-protected, so it can’t be read here.' : 'That PDF could not be read. It may be damaged.');
  }
  try {
    const meta = await doc.getMetadata().catch(() => null);
    const n = Math.min(doc.numPages, LIMITS.pages);
    const pages = [];
    for (let i = 1; i <= n; i++) {
      if (signal?.aborted) throw new Error('Stopped.');
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      pages.push(itemsToText(tc.items));
      page.cleanup();
      onProgress?.(i, n);
    }
    const title = String(meta?.info?.Title || '').trim();
    return { title: title.length > 2 && title.length < 160 ? title : '', pages, numPages: doc.numPages, truncated: doc.numPages > n };
  } finally {
    await (task.destroy?.() ?? doc.destroy?.());
  }
}
