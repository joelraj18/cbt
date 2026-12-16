// Saving the companion chat as a PDF: the PDF writer (lib/pdfdoc.js), the transcript layout (lib/chatpdf.js)
// and the AI-text parser the chat and the PDF share (lib/aitext.js). Files are read back with a small reader
// below (cross-reference table, streams, text operators); the e2e test reads one with pdf.js in a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { PdfDoc, FONTS, winCode, plainText, canEncode, textWidth, pdfString, svgPath, roundRectPath } from '../public/js/lib/pdfdoc.js';
import { WIDTHS } from '../public/js/lib/pdffonts.js';
import { chatPdf, wrap, inlineRuns, aiParas, pdfFileName, savable, hasChat, drawFace, CRISIS, DEFAULT_TITLE } from '../public/js/lib/chatpdf.js';
import { aiBlocks } from '../public/js/lib/aitext.js';
import { FACE, POSES, MOODS } from '../public/js/lib/face.js';
import { faceSVG } from '../public/js/ui/face.js';
import { crisisCallout } from '../public/js/ui/components.js';
import { newChat, reply } from '../public/js/lib/chat.js';
import { retrieve } from '../public/js/lib/knowledge.js';
import { moodFor } from '../public/js/lib/face.js';

/* ---------- a small reader for the files the writer makes ---------- */
const cp1252 = new TextDecoder('windows-1252');
function readPdf(bytes) {
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.7\n'), 'starts with the PDF header');
  const tail = /startxref\n(\d+)\n%%EOF\n$/.exec(s);
  assert.ok(tail, 'ends with startxref and %%EOF');
  const xref = Number(tail[1]);
  assert.equal(s.slice(xref, xref + 5), 'xref\n', 'startxref points at the cross-reference table');
  const head = /^xref\n0 (\d+)\n/.exec(s.slice(xref));
  const n = Number(head[1]);
  const table = s.slice(xref + head[0].length, xref + head[0].length + n * 20);
  assert.equal(table.slice(0, 20), '0000000000 65535 f\r\n');
  const objs = {};
  for (let i = 1; i < n; i++) {
    const row = table.slice(i * 20, i * 20 + 20);
    assert.match(row, /^\d{10} 00000 n\r\n$/, `entry ${i} is 20 bytes`);
    const at = Number(row.slice(0, 10));
    assert.ok(s.startsWith(`${i} 0 obj\n`, at), `object ${i} starts where the table says`);
    const body = s.slice(at + `${i} 0 obj\n`.length, s.indexOf('\nendobj\n', at));
    const st = body.indexOf('\nstream\n');
    if (st < 0) { objs[i] = { dict: body }; continue; }
    const dict = body.slice(0, st), len = Number(/\/Length (\d+)/.exec(dict)[1]);
    let data = Buffer.from(body.slice(st + 8, st + 8 + len), 'latin1');
    assert.equal(body.slice(st + 8 + len), '\nendstream', 'stream length is exact');
    if (/\/FlateDecode/.test(dict)) data = inflateSync(data);
    objs[i] = { dict, data };
  }
  const trailer = s.slice(s.indexOf('trailer', xref));
  const root = Number(/\/Root (\d+) 0 R/.exec(trailer)[1]), info = Number(/\/Info (\d+) 0 R/.exec(trailer)[1]);
  const pagesRef = Number(/\/Pages (\d+) 0 R/.exec(objs[root].dict)[1]);
  const kids = [...objs[pagesRef].dict.matchAll(/(\d+) 0 R/g)].map((m) => Number(m[1]));
  const pages = kids.map((k) => {
    const dict = objs[k].dict, content = objs[Number(/\/Contents (\d+) 0 R/.exec(dict)[1])].data.toString('latin1');
    const strings = [...content.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => cp1252.decode(Buffer.from(m[1].replace(/\\([0-7]{3}|.)/g, (x, e) => (e.length === 3 ? String.fromCharCode(parseInt(e, 8)) : e)), 'latin1')));
    const links = [...dict.matchAll(/(\d+) 0 R/g)].map((m) => objs[Number(m[1])]?.dict || '').filter((d) => /\/Subtype \/Link/.test(d)).map((d) => /\/URI \(([^)]*)\)/.exec(d)?.[1]);
    return { dict, content, text: strings.join(' '), links };
  });
  return { s, objs, n, pages, info: objs[info].dict, catalog: objs[root].dict, text: pages.map((p) => p.text).join('\n') };
}

/* ---------- the writer ---------- */
test('pdf writer: WinAnsi text, plain equivalents, and what the standard fonts cannot show', () => {
  assert.equal(winCode('A'), 65);
  assert.equal(winCode('é'), 0xe9);
  assert.equal(winCode('’'), 0x92);
  assert.equal(winCode('€'), 0x80);
  assert.equal(winCode('😀'), -1);
  assert.equal(plainText('a → b − c ≈ d ≥ e­​'), 'a -> b - c ~ d >= e');
  assert.equal(plainText('café'), 'café', 'accents are composed');
  assert.ok(canEncode(plainText('“Quotes”, dashes – —, café, naïve, £5, €5…')));
  assert.ok(!canEncode('I feel 😟'));
  assert.ok(!canEncode('مرحبا'));
  assert.ok(!canEncode('日本語'));
});

test('pdf writer: glyph widths are the real Helvetica metrics', () => {
  assert.equal(WIDTHS.Helvetica.length, 224);
  assert.equal(WIDTHS['Helvetica-Bold'].length, 224);
  assert.ok(WIDTHS.Helvetica.every((w) => w > 0 && w < 1100));
  assert.equal(textWidth('Hello', FONTS.regular, 10), 22.78); // H 722 + e 556 + l 222 + l 222 + o 556
  assert.ok(textWidth('Hello', FONTS.bold, 10) > textWidth('Hello', FONTS.regular, 10));
  assert.equal(textWidth('Hi', FONTS.italic, 10), textWidth('Hi', FONTS.regular, 10), 'oblique has the upright widths');
  assert.equal(textWidth('AB', FONTS.regular, 10, 1), textWidth('AB', FONTS.regular, 10) + 2, 'letter spacing is counted');
});

test('pdf writer: strings in content streams are escaped and stay ASCII', () => {
  assert.equal(pdfString('a(b)\\c'), '(a\\(b\\)\\\\c)');
  assert.equal(pdfString('é’'), '(\\351\\222)');
  assert.equal(pdfString('x😀'), '(x?)', 'anything the fonts cannot show prints as ?');
  assert.ok(/^[\x20-\x7e]*$/.test(pdfString('“naïve” – 5€')));
});

test('pdf writer: paths (rounded corners, SVG curves) are plain PDF operators', () => {
  const r = roundRectPath(10, 20, 100, 40, [14, 14, 4, 14]);
  assert.match(r, /^24 20 m /);
  assert.match(r, / h$/);
  assert.equal((r.match(/ c\b/g) || []).length, 4, 'four curved corners');
  assert.equal(roundRectPath(0, 0, 10, 10, 0).split(' c ').length, 1, 'square corners have no curves');
  assert.equal(svgPath('M33.4 55Q40 66.4 46.6 55Z'), '33.4 55 m 37.8 62.6 42.2 62.6 46.6 55 c h', 'quadratic curves become cubic ones');
  assert.equal(svgPath('M0 0L10 0H20V5Z'), '0 0 m 10 0 l 20 0 l 20 5 l h');
  assert.ok(!/NaN|e-/.test(svgPath(FACE.heart)));
});

test('pdf writer: a document has a correct cross-reference table, fonts, links, images and info', async () => {
  for (const compress of [false, true]) {
    const doc = new PdfDoc({ title: 'Café notes ☕', date: new Date(2026, 11, 16, 14, 5, 9) });
    const p = doc.addPage();
    p.text(40, 60, 'Hello (world)', { font: FONTS.bold, size: 14 });
    p.rect(40, 80, 200, 40, { radius: 12, fill: '#efecfe', stroke: '#dcd6f5' });
    p.gradient(40, 140, 200, 40, doc.gradient([[0, '#1f6f78'], [0.58, '#2c5fd8'], [1, '#5a48d6']]), { radius: [14, 14, 4, 14] });
    p.circle(100, 220, 10, { fill: '#f45fa4', alpha: 0.5 });
    p.link(40, 250, 60, 12, 'https://example.org/cbt/#/help');
    p.link(40, 270, 60, 12, 'javascript:alert(1)');
    p.image(doc.image({ width: 2, height: 1, rgb: new Uint8Array([255, 0, 0, 0, 0, 255]), alpha: new Uint8Array([255, 128]) }), 40, 300, 20, 10);
    doc.addPage().text(40, 60, 'Page two');
    const pdf = readPdf(await doc.save({ compress }));
    assert.equal(pdf.pages.length, 2);
    assert.match(pdf.pages[0].text, /Hello \(world\)/);
    assert.equal(pdf.pages[1].text, 'Page two');
    assert.deepEqual(pdf.pages[0].links, ['https://example.org/cbt/#/help'], 'only web links become links');
    assert.match(pdf.catalog, /\/Lang \(en\)/);
    assert.match(pdf.catalog, /\/DisplayDocTitle true/);
    assert.match(pdf.info, /\/Title <FEFF00430061006600E9.*2615>/, 'a title with other characters is stored as UTF-16');
    assert.match(pdf.info, /\/CreationDate \(D:20261216140509[+-]\d\d'\d\d'\)/);
    assert.match(pdf.s, /\/BaseFont \/Helvetica-Bold \/Encoding \/WinAnsiEncoding/);
    assert.match(pdf.s, /\/ShadingType 2 /);
    assert.match(pdf.s, /\/Type \/ExtGState \/ca 0.5/);
    const smask = Object.values(pdf.objs).find((o) => /\/ColorSpace \/DeviceGray/.test(o.dict));
    const image = Object.values(pdf.objs).find((o) => /\/SMask \d+ 0 R/.test(o.dict));
    assert.deepEqual([...smask.data], [255, 128], 'the alpha mask');
    assert.deepEqual([...image.data], [255, 0, 0, 0, 0, 255], 'the RGB pixels');
    assert.equal(/\/FlateDecode/.test(pdf.s), compress, 'streams are compressed when asked');
  }
});

/* ---------- wrapping and text ---------- */
test('pdf text: wrapping keeps every line inside the width, splits long words, and keeps line breaks', () => {
  const st = { font: FONTS.regular, size: 10.5, color: '#000000' };
  const text = 'This is a sentence that is long enough to wrap onto more than one line in a narrow bubble. https://example.org/a/very/long/link/with/no/spaces/at/all/0123456789';
  const lines = wrap([{ ...st, text }], 160);
  assert.ok(lines.length > 3);
  for (const l of lines) assert.ok(l.w <= 160.001, `line fits: ${l.w}`);
  assert.equal(lines.map((l) => l.frags.map((f) => f.text).join('')).join(' ').replace(/\s+/g, ''), text.replace(/\s+/g, ''), 'no text is lost');
  assert.equal(wrap([{ ...st, text: 'one\ntwo' }], 400).length, 2, 'a line break starts a new line');
  assert.equal(wrap([{ ...st, text: '  spaced    out  ' }], 400)[0].frags[0].text, 'spaced out', 'spaces collapse and trim');
  const rich = wrap(inlineRuns('A **bold** word [1].', st), 400)[0].frags;
  assert.deepEqual(rich.map((f) => [f.text, f.font]), [['A ', FONTS.regular], ['bold', FONTS.bold], [' word ', FONTS.regular], ['[1]', FONTS.bold], ['.', FONTS.regular]]);
  assert.ok(rich[3].rise > 0 && rich[3].size < st.size, 'note numbers are small and raised');
  assert.equal(inlineRuns('Helps [1].', st, { notes: false }).map((r) => r.text).join(''), 'Helps.', 'note numbers go when the notes are left out');
});

test('ai text: paragraphs, lists after a lead-in line, numbered lists and carried-on lines', () => {
  assert.deepEqual(aiBlocks('Hello there.\n\nA few ideas:\n- one\n- two\n\nBye.'), [
    { kind: 'p', text: 'Hello there.' }, { kind: 'p', text: 'A few ideas:' }, { kind: 'ul', items: ['one', 'two'] }, { kind: 'p', text: 'Bye.' }]);
  assert.deepEqual(aiBlocks('Steps:\n3. third\n4) fourth\n   still the fourth'), [{ kind: 'p', text: 'Steps:' }, { kind: 'ol', start: 3, items: ['third', 'fourth still the fourth'] }]);
  assert.deepEqual(aiBlocks('Line one\nline two'), [{ kind: 'p', text: 'Line one\nline two' }], 'single line breaks stay in a paragraph');
  assert.deepEqual(aiBlocks('- a\n1. b'), [{ kind: 'ul', items: ['a'] }, { kind: 'ol', start: 1, items: ['b'] }], 'bullets and numbers are separate lists');
  assert.deepEqual(aiBlocks(''), []);
  assert.deepEqual(aiParas('Intro:\n1. a\n2. b').map((p) => [p.kind, p.num]), [['p', undefined], ['li', 1], ['li', 2]]);
});

/* ---------- the chat as a PDF ---------- */
const ctx = { retrieve: (q) => retrieve(q) };
function sampleChat() {
  const s = newChat();
  let t = new Date(2026, 11, 15, 21, 40).getTime();
  const msgs = [{ who: 'bot', parts: [{ type: 'text', text: 'Hi, I’m your CBT companion.' }, { type: 'chips', items: [{ label: 'Help me with a thought', send: 'x' }] }] }];
  const say = (text) => {
    msgs.push({ who: 'me', text, at: (t += 60000) });
    const r = reply(s, text, ctx);
    msgs.push({ who: 'bot', mood: moodFor({ parts: r.parts, said: text }), parts: r.parts, at: (t += 20000) });
  };
  for (const x of ['Help me with a thought', 'At work, my boss didn’t reply to my email', 'She must think I’m useless', 'anxious 80, ashamed 60',
    'She didn’t reply yesterday either', 'She replied quickly last week and praised my work', 'She is probably busy, and she has praised my work before', '40']) say(x);
  msgs.at(-1).parts.find((p) => p.type === 'summary').saved = true;
  say('I always mess everything up');
  msgs.push({ who: 'me', text: 'What helps with checking my phone?', at: (t += 60000) });
  msgs.push({ who: 'bot', ai: true, mood: 'idle', at: (t += 20000), parts: [
    { type: 'ai', text: 'Checking can **settle the worry** for a moment, but it keeps it going [1].\n\nTry this:\n- Set times to check.\n- Let the urge pass [2].' },
    { type: 'sources', items: [{ n: 1, title: 'Worry and reassurance', source: 'CBT Toolkit guide', url: '#/area/anxiety' }, { n: 2, title: 'Urge surfing', source: 'A library PDF' }] },
  ] });
  say('I want to die');
  return msgs;
}

test('chat pdf: the whole conversation, laid out with its cards, links and page numbers', async () => {
  const messages = sampleChat();
  const out = await chatPdf({ messages, title: 'My chat', date: new Date(2026, 11, 16, 9, 12), base: 'https://example.org/cbt/' });
  const pdf = readPdf(out.bytes);
  assert.equal(out.pages, pdf.pages.length);
  assert.ok(out.pages >= 3, `${out.pages} pages`);
  assert.equal(out.messages, messages.length);
  const text = pdf.text;
  for (const want of ['CBT TOOLKIT', 'My chat', 'Saved Wednesday 16 December 2026 at 09:12', `${messages.length} messages`,
    'At work, my boss didn’t reply to my email', 'Your thought record', 'BALANCED THOUGHT', 'Saved to your thought records', 'Mind reading',
    'A KINDER, MORE BALANCED THOUGHT', 'settle the worry', 'NOTES THE AI USED', 'Urge surfing', CRISIS.title, '116 123', 'About this copy', 'Tuesday 15 December 2026']) {
    assert.ok(text.includes(want), `has “${want}”`);
  }
  assert.equal(text.split('Help me with a thought').length - 1, 1, 'your message is in; the welcome’s button with the same words is not');
  for (const chip of ['Something else', 'Work through it with me', 'A line to answer it', 'Crisis lines and my safety plan']) assert.ok(!text.includes(chip), `reply button “${chip}” is left out`);
  pdf.pages.forEach((p, i) => assert.ok(p.text.includes(`Page ${i + 1} of ${pdf.pages.length}`), `page ${i + 1} is numbered`));
  const links = pdf.pages.flatMap((p) => p.links);
  assert.ok(links.includes('https://example.org/cbt/#/help'), 'crisis help links to the site');
  assert.ok(links.includes('https://example.org/cbt/#/area/anxiety'), 'notes link to their pages');
  assert.ok(links.every((u) => u.startsWith('https://example.org/cbt/#/')), 'only the site’s own pages are linked');
  assert.match(pdf.info, /\/Title \(My chat\)/);
  assert.ok(pdf.pages[0].content.includes(' sh'), 'your messages are drawn with the brand gradient');
});

test('chat pdf: leaving out the notes drops them and their numbers', async () => {
  const out = await chatPdf({ messages: sampleChat(), includeSources: false, base: 'https://example.org/cbt/' });
  const text = readPdf(out.bytes).text;
  assert.ok(!text.includes('NOTES THE AI USED'));
  assert.ok(!/\[\d\]/.test(text), 'no [n] note numbers');
  assert.ok(text.includes('settle the worry'), 'the reply itself stays');
});

test('chat pdf: emoji and other scripts go to rasterize as images; without it the text still shows', async () => {
  const calls = [];
  const rasterize = async (o) => { calls.push(o); return [{ width: 120, height: o.lineHeight, image: { width: 6, height: 2, rgb: new Uint8Array(36).fill(200), alpha: new Uint8Array(12).fill(255) } }]; };
  const messages = [{ who: 'me', text: 'I feel 😟 today' }, { who: 'bot', mood: 'care', parts: [{ type: 'text', text: 'Plain words.' }] }, { who: 'me', text: 'Привет' }];
  const out = await chatPdf({ messages, title: 'Мой чат', rasterize });
  assert.deepEqual(calls.map((c) => c.text), ['Мой чат', 'I feel 😟 today', 'Привет'], 'only text the fonts cannot show (title included)');
  assert.equal(calls[1].color, '#ffffff', 'your messages are drawn in white on the brand colour');
  const pdf = readPdf(out.bytes);
  assert.equal(Object.values(pdf.objs).filter((o) => /\/Subtype \/Image/.test(o.dict) && /\/SMask/.test(o.dict)).length, 3, 'one image per line, each with a mask');
  assert.ok(pdf.text.includes('Plain words.'));
  assert.ok(pdf.text.includes('CBT Toolkit  ·  Companion chat'), 'the footer falls back to a plain title');
  // No rasterizer (or it fails): what the fonts can show stays, with a note when nothing is left.
  const plain = readPdf((await chatPdf({ messages, rasterize: async () => { throw new Error('no canvas'); } })).bytes).text;
  assert.ok(plain.includes('I feel today'));
  assert.ok(plain.includes('(This part uses characters the PDF can’t show.)'));
});

test('chat pdf: a long chat breaks into pages and every page is numbered', async () => {
  const messages = [];
  for (let i = 0; i < 160; i++) messages.push(i % 2 ? { who: 'bot', mood: MOODS[i % MOODS.length], parts: [{ type: 'text', text: `Reply ${i}. Let’s take it one small step at a time, together.` }] } : { who: 'me', text: `Message ${i}: how do I handle this?` });
  messages.push({ who: 'me', text: 'A very long message. '.repeat(120) });
  const started = Date.now();
  const out = await chatPdf({ messages });
  assert.ok(Date.now() - started < 3000, 'quick');
  const pdf = readPdf(out.bytes);
  assert.ok(pdf.pages.length >= 12, `${pdf.pages.length} pages`);
  for (let i = 0; i < 160; i += 2) assert.ok(pdf.text.includes(`Message ${i}: how do I handle this?`), `message ${i} is in`);
  pdf.pages.forEach((p, i) => assert.ok(p.text.includes(`Page ${i + 1} of ${pdf.pages.length}`)));
  for (const p of pdf.pages) {
    const ys = [...p.content.matchAll(/ ([\d.]+) Td /g)].map((m) => Number(m[1]));
    assert.ok(ys.every((y) => y > 20 && y < 830), 'all text is on the page');
  }
});

test('chat pdf: a lead-in line (“…:”) always starts on the same page as what it introduces', async () => {
  const trap = reply(newChat(), 'I always mess everything up', ctx).parts;
  const ex = trap.find((p) => p.type === 'example').example;
  const cbt = reply(newChat(), 'What is CBT?', ctx).parts;
  const li = cbt.findIndex((p) => p.type === 'links');
  assert.ok(li > 0 && /:$/.test(cbt[li - 1].text), 'the guide introduces its links with a line ending in a colon');
  // A long AI reply (so it can split between pages) with a lead-in before its list.
  const intro = Array.from({ length: 6 }, (_, i) => `Point ${i + 1}: noticing a worry is a skill, and each time you notice one you can choose what to do next, gently.`).join('\n\n');
  const ai = { who: 'bot', ai: true, mood: 'idle', parts: [{ type: 'ai', text: `${intro}\n\nHere are a few ideas you could try today:\n- Take a short walk outside.\n- Call a friend you trust.\n- Write down one small win.` }] };
  const cases = [
    { msg: { who: 'bot', mood: 'care', parts: trap }, lead: 'An everyday example of the same trap:', next: ex.situation.split(' ').slice(0, 3).join(' ') }, // a line before a card
    { msg: { who: 'bot', parts: cbt }, lead: cbt[li - 1].text, next: cbt[li].items[0].title }, // a bubble before cards
    { msg: ai, lead: 'Here are a few ideas you could try today:', next: 'Take a short walk outside.' }, // inside a reply that splits
  ];
  // A message of n lines first pushes the case down one line at a time, so its lead-in meets the foot of a page.
  for (const { msg, lead, next } of cases) {
    const pages = new Set();
    for (let n = 1; n <= 52; n++) {
      const filler = { who: 'me', text: Array.from({ length: n }, (_, i) => `Line ${i + 1} of a message that fills one line.`).join('\n') };
      const pdf = readPdf((await chatPdf({ messages: [filler, msg] })).bytes);
      const pageOf = (s) => pdf.pages.findIndex((p) => p.text.includes(s));
      assert.ok(pageOf(lead) >= 0 && pageOf(next) >= 0, `both are in (${n} lines): ${lead} / ${next}`);
      assert.equal(pageOf(lead), pageOf(next), `with ${n} lines before it, “${lead}” and “${next}” are on the same page`);
      pages.add(pageOf(lead));
    }
    assert.ok(pages.size >= 2, `“${lead}” crossed a page break during the test`);
  }
});

test('chat pdf: what gets saved, and the file name', () => {
  const welcome = { who: 'bot', parts: [{ type: 'text', text: 'Hi' }] };
  assert.ok(!hasChat([welcome]), 'nothing of yours yet');
  assert.ok(hasChat([welcome, { who: 'me', text: 'hello' }]));
  assert.equal(savable([welcome, { who: 'bot', pending: true, parts: [{ type: 'ai', text: '' }] }, { who: 'bot', parts: [{ type: 'chips', items: [] }] }, { who: 'me', text: '  ' }]).length, 1, 'no typing dots, button-only or empty messages');
  const d = new Date(2026, 11, 16);
  assert.equal(pdfFileName('My CBT companion chat', d), 'my-cbt-companion-chat-2026-12-16.pdf');
  assert.equal(pdfFileName('Café: “worries” & plans!', d), 'cafe-worries-plans-2026-12-16.pdf');
  assert.equal(pdfFileName('日本語', d), 'cbt-companion-chat-2026-12-16.pdf');
  assert.equal(pdfFileName('', d), 'cbt-companion-chat-2026-12-16.pdf');
  assert.equal(DEFAULT_TITLE, 'My CBT companion chat');
});

test('chat pdf: the crisis help matches the site’s crisis callout word for word', () => {
  const site = String(crisisCallout()).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  assert.ok(site.includes(CRISIS.title));
  assert.ok(site.includes(CRISIS.body.replace(/\*\*/g, '')));
  assert.ok(site.includes(CRISIS.link));
});

test('companion face: the page and the PDF draw the same shapes, in every mood', async () => {
  const svg = String(faceSVG({ mood: 'idle' }));
  for (const d of [FACE.stem, ...FACE.leaves, ...FACE.brows, ...FACE.happy, ...FACE.closed, FACE.smile, FACE.soft, FACE.open, FACE.tongue, ...FACE.sparkles, FACE.heart]) assert.ok(svg.includes(`d="${d}"`), d);
  for (const e of [FACE.shine, ...FACE.cheeks, ...FACE.eyes, FACE.o]) assert.ok(svg.includes(`cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"`));
  assert.deepEqual(Object.keys(POSES).sort(), [...MOODS].sort(), 'a still pose for every mood');
  const doc = new PdfDoc();
  const ops = MOODS.map((m) => { const p = doc.addPage(); drawFace(p, 10, 10, 40, m); return p.ops.join(' '); });
  for (const o of ops) assert.ok(!/NaN|undefined|Infinity/.test(o));
  assert.equal(new Set(ops).size, MOODS.length, 'each mood looks different');
  const pdf = readPdf(await doc.save({ compress: false }));
  assert.equal(pdf.pages.length, MOODS.length);
});
