// What the CBT companion knows: short passages from this site's own guide, traps, topics and exercises,
// plus any PDFs the person adds to their on-device library. Both are searched with the site's BM25 engine.
// Pure functions (no DOM) — unit-tested in Node.
import { SearchEngine } from './search.js';
import { CBT_GUIDE, THINKING_TRAPS, GLOSSARY, FAQ } from '../data/learn.js';
import { TRAP_INFO } from '../data/traps.js';
import { AREAS } from '../data/areas.js';
import { EXERCISES } from '../data/exercises/index.js';

const flat = (v) => [].concat(v ?? []).flat(Infinity).filter((x) => typeof x === 'string').join(' ');
const clean = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** Every passage of the site's own content, each with a title, a link and where it comes from. */
export function sitePassages() {
  const out = [];
  const add = (id, title, url, source, text) => { const t = clean(text); if (t) out.push({ id, title: clean(title), url, source, text: t }); };
  CBT_GUIDE.forEach((g) => add(`guide:${g.id}`, g.title, `#/learn?s=${g.id}`, 'CBT guide', flat(g.body)));
  FAQ.forEach((f, i) => add(`faq:${i}`, f.q, '#/learn?s=faq', 'CBT guide — questions', f.a));
  GLOSSARY.forEach((g) => add(`term:${g.term}`, g.term, '#/learn?s=glossary', 'Glossary', g.def));
  THINKING_TRAPS.forEach((t) => {
    const i = TRAP_INFO[t.id] || {};
    add(`trap:${t.id}`, `Thinking trap: ${t.name}`, `#/traps?t=${t.id}`, 'Thinking traps',
      `${t.simple} ${i.why || ''} Other names: ${(i.aka || []).join(', ')}. Questions to ask: ${(i.questions || [t.question]).join(' ')}`);
  });
  AREAS.forEach((a) => add(`area:${a.id}`, a.name, `#/area/${a.id}`, 'Topics', `${flat(a.simple)} How CBT helps: ${flat(a.howCbtHelps)}`));
  EXERCISES.forEach((x) => add(`ex:${x.id}`, x.title, `#/exercise/${x.id}`, 'Exercises', `${flat(x.simple) || flat(x.tagline)} ${flat(x.why)} How to do it: ${flat(x.steps)}`));
  return out;
}

const FIELDS = { title: 3, tags: 2, summary: 1.2, body: 1 };
const siteDoc = (p) => ({ id: p.id, kind: 'knowledge', title: p.title, summary: p.text.slice(0, 220), body: p.text, url: p.url, passage: p });

let SITE = null;
/** The site's knowledge index (built once, on first use). */
export function siteEngine() {
  if (SITE) return SITE;
  SITE = new SearchEngine({ fields: FIELDS });
  for (const p of sitePassages()) SITE.add(siteDoc(p));
  SITE.build();
  return SITE;
}

/**
 * Split the text of a PDF's pages into passages of roughly `size` characters, ending at sentence boundaries,
 * each remembering its page. Pages: array of strings (page 1 first).
 */
export function chunkPages(pages, size = 900) {
  const out = [];
  pages.forEach((raw, i) => {
    const text = clean(raw);
    if (!text) return;
    const sentences = text.match(/[^.!?]+(?:[.!?]+["’”)]?|$)\s*/g) || [text];
    let buf = '';
    for (const s of sentences) {
      if (buf && (buf + s).length > size) { out.push({ page: i + 1, text: buf.trim() }); buf = ''; }
      // A very long "sentence" (tables, lists) is cut on its own.
      if (s.length > size * 1.5) { for (let k = 0; k < s.length; k += size) out.push({ page: i + 1, text: s.slice(k, k + size).trim() }); continue; }
      buf += s;
    }
    if (buf.trim()) out.push({ page: i + 1, text: buf.trim() });
  });
  return out.filter((c) => c.text.length > 20);
}

/**
 * One index over the site's passages and the person's PDFs (docs: [{ id, name, chunks: [{ page, text }] }]).
 * Sharing one index keeps scores comparable, however small the library is.
 */
export function libraryEngine(docs = []) {
  const e = new SearchEngine({ fields: FIELDS });
  for (const p of sitePassages()) e.add(siteDoc(p));
  for (const d of docs) {
    (d.chunks || []).forEach((c, i) => {
      const title = `${d.name}, page ${c.page}`;
      e.add({ id: `lib:${d.id}:${i}`, kind: 'library', title, summary: '', body: c.text, url: '', passage: { id: `lib:${d.id}:${i}`, title, url: '', source: `${d.name}, page ${c.page}`, text: c.text, library: true } });
    });
  }
  e.build();
  return e;
}

/** The best passages for a question, best first. `library` is an index from libraryEngine (it includes the site). */
export function retrieve(query, { library = null, limit = 4, site = true } = {}) {
  const q = String(query || '').slice(0, 300);
  if (!q.trim()) return [];
  const hits = [];
  for (const r of (library || siteEngine()).search(q, { limit: limit * 3, fuzzy: true }).results) {
    const p = r.doc.passage;
    if (!p || (!site && !p.library)) continue;
    // Library passages get a small lift: the person added them on purpose.
    hits.push({ ...p, score: r.score * (p.library ? 1.15 : 1) });
  }
  hits.sort((a, b) => b.score - a.score);
  const top = hits[0]?.score || 0;
  // Drop weak matches relative to the best one, so answers stay on topic.
  return hits.filter((h) => h.score >= top * 0.35).slice(0, limit);
}

/** The first one or two sentences of a passage, for a short answer. */
export function lead(text, max = 280) {
  const s = clean(text);
  const parts = s.match(/[^.!?]+[.!?]+["’”)]?/g) || [s];
  let out = '';
  for (const p of parts) { if ((out + p).length > max && out) break; out += p; }
  return (out || s.slice(0, max)).trim();
}
