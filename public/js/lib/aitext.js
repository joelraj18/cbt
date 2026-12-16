// How the companion's AI replies are split into paragraphs and lists, for the chat (views/chat.js aiHTML)
// and for the PDF of a chat (lib/chatpdf.js), so both show a reply the same way. Pure, so it's unit-tested.
//
// Models often write a lead-in line straight above a list ("A few things that help:\n- one\n- two"), so lists
// are found line by line, not only when a whole paragraph is a list. Numbered lists keep their numbers.

const ITEM = /^\s*(?:([-*•])|(\d{1,3})[.)])\s+/;

/**
 * The reply as blocks, in order:
 *   { kind: 'p', text }            a paragraph; single line breaks kept as "\n"
 *   { kind: 'ul', items }          a bulleted list
 *   { kind: 'ol', start, items }   a numbered list, starting at its first number
 */
export function aiBlocks(text) {
  const out = [];
  for (const chunk of String(text || '').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter((l) => l.trim());
    let i = 0;
    while (i < lines.length) {
      const first = ITEM.exec(lines[i]);
      if (!first) {
        const p = [];
        while (i < lines.length && !ITEM.test(lines[i])) p.push(lines[i++].trim());
        out.push({ kind: 'p', text: p.join('\n') });
        continue;
      }
      const numbered = Boolean(first[2]);
      const items = [];
      while (i < lines.length) {
        const m = ITEM.exec(lines[i]);
        if (m && Boolean(m[2]) === numbered) { items.push(lines[i++].replace(ITEM, '').trim()); continue; }
        // An indented line with no marker carries on the item above it.
        if (!m && items.length && /^\s{2,}\S/.test(lines[i])) { items[items.length - 1] += ` ${lines[i++].trim()}`; continue; }
        break;
      }
      out.push(numbered ? { kind: 'ol', start: Number(first[2]), items } : { kind: 'ul', items });
    }
  }
  return out;
}
