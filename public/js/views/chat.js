// The CBT companion: a private chat for using CBT skills. Guide mode works everywhere with no download — it walks
// you through a thought record, the worry tree, small steps and self-kindness, spots thinking traps and answers
// questions from this site's guide and your own PDF library. Switching on the on-device AI adds open conversation
// with a small open model that runs inside your browser. Nothing you type is sent anywhere.
import { html, raw, esc, on, toast, confirmDialog, download } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { pageHead, cite, crisisCallout } from '../ui/components.js';
import { lineCard, getSelfTalk } from '../ui/selftalk.js';
import { exampleCard, trapStyle } from '../ui/traps.js';
import { saveExercise } from '../ui/save.js';
import { isReduced, celebrateFrom } from '../ui/motion.js';
import { faceSVG, faceControl } from '../ui/face.js';
import { moodFor } from '../lib/face.js';
import { aiBlocks } from '../lib/aitext.js';
import { fmtBytes } from '../core/format.js';
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { RESOURCES, MODELS, STARTERS } from '../data/chat.js';
import { newChat, reply, intentOf, suggestionsFor } from '../lib/chat.js';
import { retrieve, libraryEngine, chunkPages } from '../lib/knowledge.js';
import { readPdf, LIMITS } from '../lib/pdf.js';
import * as llm from '../lib/llm.js';

const KEY = 'chat', SET_KEY = 'chat-settings', LIB_KEY = 'library';
const MAX_MSGS = 160;
const safeHref = (u) => typeof u === 'string' && (/^#\/[\w\-/?=&%.~]*$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u));

/** AI replies: plain text with paragraphs, simple lists, **bold** and [1]-style note numbers. Escaped first. */
function aiHTML(t) {
  const inline = (s) => esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\[(\d)\]/g, '<sup class="note-n">[$1]</sup>');
  const items = (list) => list.map((x) => `<li>${inline(x)}</li>`).join('');
  return raw(aiBlocks(t).map((b) => (b.kind === 'p' ? `<p>${b.text.split('\n').map(inline).join('<br>')}</p>`
    : b.kind === 'ol' ? `<ol${b.start !== 1 ? ` start="${b.start}"` : ''}>${items(b.items)}</ol>` : `<ul>${items(b.items)}</ul>`)).join(''));
}

function chipHTML(c) {
  if (c.href) return safeHref(c.href) ? html`<a class="chip chat-chip" href="${c.href}">${c.label} ${icon('arrow')}</a>` : '';
  return html`<button type="button" class="chip chat-chip" data-send="${c.send}">${c.label}</button>`;
}

function partHTML(p, { i, k, active, st }) {
  switch (p?.type) {
    case 'text': return html`<p class="bubble">${p.text}</p>`;
    case 'ai': return html`<div class="bubble ai-text" data-ai-text>${p.text ? aiHTML(p.text) : html`<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>`}</div>`;
    case 'chips': {
      const items = (p.items || []).filter((c) => active || c.href);
      return items.length ? html`<div class="chat-chips" role="group" aria-label="${p.prompt || 'Suggestions'}">${items.map(chipHTML)}</div>` : '';
    }
    case 'links': return html`<ul class="chat-links">${(p.items || []).map((x) => html`<li>${safeHref(x.url) ? html`<a href="${x.url}">${x.title}</a>` : html`<strong>${x.title}</strong>`}${x.text ? html`<span class="small muted">${x.text}</span>` : ''}</li>`)}</ul>`;
    case 'lines': return html`<ul class="line-grid chat-lines">${(p.lines || []).filter((l) => l?.id && l?.text).map((l) => lineCard(l, st, { meta: false }))}</ul>`;
    case 'traps': return html`<ul class="chat-traps">${(p.items || []).map((x) => html`<li style="${trapStyle(x.id)}"><a href="#/traps?t=${x.id}"><strong>${x.name}</strong></a>${x.hits?.length ? html` <span class="small muted">— you wrote “${x.hits.slice(0, 2).join('”, “')}”</span>` : ''}<span class="small">Ask yourself: ${x.question}</span></li>`)}</ul>`;
    case 'example': return p.example ? html`<div class="chat-example"><p class="small muted">An everyday example of the same trap. Turn the card over for a kinder reply:</p>${exampleCard(p.example, { showTrap: true, tag: 'div' })}</div>` : '';
    case 'crisis': return crisisCallout();
    case 'breathe': return html`<div class="chat-pacer" data-pacer>
      <div class="pacer-ring" data-ring><div class="cue"><span data-cue>Ready</span><span class="count" data-count></span></div></div>
      <div class="cluster"><button type="button" class="btn primary small" data-breathe>${icon('play')} Breathe for 1 minute</button><a class="btn ghost small" href="#/exercise/paced-breathing?tab=do">More breathing</a></div></div>`;
    case 'summary': return html`<div class="chat-summary">
      <h3 class="h4">${icon('notebook')} ${p.title}</h3>
      <dl>${(p.rows || []).map(([a, b]) => html`<div><dt>${a}</dt><dd>${b || '—'}</dd></div>`)}</dl>
      ${p.save ? html`<div class="cluster"><button type="button" class="btn primary small" data-save-rec="${i}:${k}" ${p.saved ? raw('disabled') : ''}>${icon('check')} ${p.saved ? 'Saved to your thought records' : 'Save to my thought records'}</button><a class="btn ghost small" href="#/exercise/thought-record?tab=do">Open the full form</a></div>` : ''}</div>`;
    case 'source': return html`<p class="chat-source small">${icon('book')} From ${safeHref(p.url) ? html`<a href="${p.url}">${p.title}</a>` : html`<strong>${p.title}</strong>`}${p.source && p.source !== p.title ? html` · ${p.source}` : ''}</p>`;
    case 'sources': return html`<details class="chat-sources small"><summary>Notes the AI used</summary><ol>${(p.items || []).map((x) => html`<li value="${x.n}">${safeHref(x.url) ? html`<a href="${x.url}">${x.title}</a>` : html`<strong>${x.title}</strong>`} <span class="muted">· ${x.source}</span></li>`)}</ol></details>`;
    default: return '';
  }
}

function msgHTML(m, i, last, st) {
  if (m.who === 'me') return html`<div class="msg me" data-i="${i}"><span class="sr-only">You said: </span><div class="bubble">${m.text}</div></div>`;
  return html`<div class="msg bot${m.ai ? ' ai' : ''}" data-i="${i}"><span class="bot-face" aria-hidden="true">${faceSVG({ mood: m.pending ? 'think' : m.mood || 'idle', still: true })}${m.ai ? html`<span class="bot-ai">${icon('sparkle')}</span>` : ''}</span>
    <div class="bot-parts"><span class="sr-only">${m.ai ? 'Companion (AI) said:' : 'Companion said:'} </span>${(m.parts || []).map((p, k) => partHTML(p, { i, k, active: last, st }))}</div></div>`;
}

const fmtSize = (chars) => (chars > 9500 ? `${Math.round(chars / 1000)}k characters` : `${chars} characters`);

// Before saving the chat as a PDF: a title, and whether to keep the notes and sources. The little sheet shows
// what the file will look like. Resolves { title, sources }, or null if cancelled.
function savePdfDialog({ count, title, hasSources }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'pdf-dialog';
    d.setAttribute('aria-labelledby', 'pdf-dlg-title');
    d.innerHTML = String(html`<form method="dialog"><div class="dialog-body">
      <div class="pdf-dlg-head">
        <div class="pdf-sheet" aria-hidden="true"><span class="pdf-sheet-band">${faceSVG({ mood: 'idle', still: true })}<i></i></span>
          <i class="pdf-sheet-msg"></i><i class="pdf-sheet-msg me"></i><i class="pdf-sheet-msg short"></i><i class="pdf-sheet-msg me short"></i><i class="pdf-sheet-msg"></i></div>
        <div><h3 id="pdf-dlg-title">Save this chat as a PDF</h3>
          <p class="muted">All ${count} messages, laid out like the chat with the companion’s faces. The file is made on this device and saved to your downloads. Nothing is uploaded.</p></div>
      </div>
      <div class="field"><label for="pdf-title">Title</label><input id="pdf-title" type="text" maxlength="80" value="${title}" autocomplete="off"></div>
      ${hasSources ? html`<label class="check"><input type="checkbox" data-pdf-sources checked><span>Include the notes and sources the companion used</span></label>` : ''}
      <p class="small muted pdf-dlg-note">${icon('lock')} It holds what you wrote, so keep it somewhere private.</p>
    </div>
    <div class="dialog-foot"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" value="ok">${icon('download')} Save PDF</button></div></form>`);
    document.body.append(d);
    const input = d.querySelector('#pdf-title'), sources = d.querySelector('[data-pdf-sources]');
    d.querySelector('[data-cancel]').addEventListener('click', () => d.close('cancel'));
    d.addEventListener('close', () => { resolve(d.returnValue === 'ok' ? { title: input.value.trim() || title, sources: sources ? sources.checked : true } : null); d.remove(); });
    d.showModal();
  });
}

export async function chatView({ query = {} } = {}) {
  const st = await getSelfTalk();
  const saved = (await store.kvGet(KEY, null)) || {};
  const chat = { messages: Array.isArray(saved.messages) ? saved.messages.slice(-MAX_MSGS) : [], state: saved.state && typeof saved.state === 'object' ? saved.state : newChat() };
  const settings = { ai: false, choice: (MODELS.find((m) => m.recommended) || MODELS[0]).id, ...((await store.kvGet(SET_KEY, null)) || {}) };
  const library = { docs: [], ...((await store.kvGet(LIB_KEY, null)) || {}) };
  if (!Array.isArray(library.docs)) library.docs = [];

  const welcome = () => ({ who: 'bot', parts: [
    { type: 'text', text: 'Hi, I’m your CBT companion. I can help you work through a difficult thought, sort out a worry, plan a small step, calm your body, or answer questions about CBT.' },
    { type: 'text', text: 'Tell me what’s on your mind, or pick something below. Everything stays on this device.' },
  ] });
  if (!chat.messages.length) chat.messages.push(welcome());

  const resourceList = RESOURCES.map((g) => html`<li class="res-group"><a href="${g.url}" target="_blank" rel="noopener noreferrer"><strong>${g.org}</strong> ${icon('external')}</a>
    <span class="small muted">${g.about}</span>
    ${g.items.length ? html`<ul class="res-items">${g.items.map(([title, topic, url]) => html`<li><a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a> <span class="small muted">· ${topic}</span></li>`)}</ul>` : ''}</li>`);

  const body = html`<div class="container chat-page">
    ${pageHead({ title: 'CBT companion', lede: 'Talk things through, practise a CBT skill, or ask a question. Private by design: it runs on your device and nothing you type is sent anywhere.' })}
    <div class="chat-layout">
      <section class="card chat-card" aria-labelledby="h-chat">
        <div class="chat-top">
          <h2 class="h4" id="h-chat"><span class="chat-face" data-face>${faceSVG({ mood: 'idle' })}<span class="chat-dot" data-mode-dot></span></span> <span data-mode-label>Guide mode</span></h2>
          <div class="cluster chat-actions"><button type="button" class="btn ghost small" data-save-pdf>${icon('download')}<span class="chat-act-label"><span class="chat-act-long"> Save as</span> PDF</span></button><button type="button" class="btn ghost small" data-new-chat>${icon('refresh')}<span class="chat-act-label"> New<span class="chat-act-long"> chat</span></span></button></div>
        </div>
        <div class="chat-log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation" tabindex="0" data-log></div>
        <div class="chat-starters" data-starters></div>
        <form class="chat-form" data-form>
          <label class="sr-only" for="chat-input">Your message</label>
          <textarea id="chat-input" rows="1" maxlength="1500" placeholder="Type how you feel…" enterkeyhint="send" autocomplete="off"></textarea>
          <button class="btn primary chat-send" type="submit" data-send-btn aria-label="Send">${icon('send')}</button>
          <button class="btn chat-stop" type="button" data-stop hidden aria-label="Stop the reply">${icon('stop')}</button>
        </form>
        <p class="chat-note small muted">${icon('lock')} Not a therapist, and it can get things wrong. If you might be in danger, <a href="#/help">get help now</a>.</p>
      </section>

      <aside class="chat-side" aria-label="Companion settings and library">
        <section class="card" aria-labelledby="h-ai">
          <h2 class="h4" id="h-ai">${icon('sparkle')} On-device AI <span class="badge soft">optional</span></h2>
          <div data-ai-panel><p class="small muted">Checking what this device can do…</p></div>
        </section>

        <section class="card" aria-labelledby="h-lib">
          <h2 class="h4" id="h-lib">${icon('book')} Your CBT library</h2>
          <p class="small">The companion answers from this site’s guide. You can add trusted CBT workbooks too: download a free PDF from one of the services below, then add it here. It is read on this device only and never uploaded.</p>
          <div class="cluster lib-add"><input id="lib-file" type="file" accept="application/pdf,.pdf" multiple class="sr-only" data-lib-file><label class="btn small" for="lib-file">${icon('upload')} Add a PDF</label></div>
          <div data-lib-status aria-live="polite"></div>
          <ul class="lib-docs" data-lib-docs></ul>
          <details class="lib-res"><summary>Free CBT workbooks and guides</summary>
            <p class="small muted">Written by clinical psychologists and health services, free to download for personal use. Only add files you’re allowed to use.</p>
            <ul class="res-list">${resourceList}</ul></details>
        </section>

        <section class="card" aria-labelledby="h-about-chat">
          <h2 class="h4" id="h-about-chat">${icon('info')} How it works</h2>
          <ul class="small chat-how">
            <li><strong>Guide mode</strong> needs no download. It follows proven CBT steps — a thought record, the worry tree, small steps (behavioural activation) and self-compassion — and answers questions from the site’s guide and your library, showing where each answer came from.</li>
            <li><strong>On-device AI</strong> adds open conversation using a small open model that runs in your browser. The model downloads once, then works offline. Safety checks and the guided exercises always stay in charge.</li>
            <li><strong>Private:</strong> your messages are kept on this device so you can pick up where you left off. Clear them any time with “New chat”. They are not included in backups.</li>
          </ul>
          <p class="small">Does chatting help? In early trials, a CBT chatbot reduced depression symptoms in students within two weeks ${cite('fitzpatrick2017')}; a review of 35 studies found chatbots eased depression and distress ${cite('li2023')}; and a carefully built AI therapy chatbot helped adults with depression and anxiety in a 4-week trial ${cite('heinz2025')}. The research is still young, so use it alongside other support — not instead of it.</p>
        </section>
      </aside>
    </div>
  </div>`;

  const mount = (root) => {
    const log = root.querySelector('[data-log]');
    const input = root.querySelector('#chat-input');
    const form = root.querySelector('[data-form]');
    const startersEl = root.querySelector('[data-starters]');
    const aiPanel = root.querySelector('[data-ai-panel]');
    const timers = new Set();
    let alive = true, generating = false, saving = false, support = null, dl = 'none', space = null;
    // How much of the chat the AI is sent (see llm.PROMPT). It only shrinks if the model says a prompt was too
    // long for it, and stays that size for the rest of this chat, so earlier messages keep coming back the same.
    let promptBudget = llm.PROMPT.budget;
    const ai = { phase: 'off', progress: null, text: '', error: '', stats: null }; // off | loading | ready | error
    // The face in the header shows how the companion is: listening while you type, thinking, talking as a
    // reply arrives, then a face that fits it (caring, calm, steady with crisis help, or a cheer for progress).
    const face = faceControl(root.querySelector('[data-face] .face'));
    const lastMood = [...chat.messages].reverse().find((m) => m.who === 'bot')?.mood;
    face.rest(lastMood && lastMood !== 'cheer' ? lastMood : 'idle');
    // After a reply: a moment of talking, then its face. A cheer is a moment too, then back to a smile.
    const settle = (mood, talked = false) => {
      if (mood === 'cheer') { face.done('idle'); face.set('cheer', 2800); return; }
      face.done(mood);
      if (!talked && (mood === 'idle' || mood === 'care')) face.set('talk', 1000);
    };

    /* ---------- persistence ---------- */
    let saveT = null;
    const persist = () => {
      clearTimeout(saveT);
      saveT = setTimeout(() => store.kvSet(KEY, { messages: chat.messages.slice(-MAX_MSGS).filter((m) => !m.pending), state: chat.state }).catch(() => {}), 250);
    };
    const saveSettings = () => store.kvSet(SET_KEY, { ai: settings.ai, choice: settings.choice }).catch(() => {});

    /* ---------- rendering ---------- */
    const scrollDown = (smooth = true) => { log.scrollTo({ top: log.scrollHeight, behavior: smooth && !isReduced() ? 'smooth' : 'auto' }); };
    const renderLog = () => {
      const n = chat.messages.length;
      log.innerHTML = String(html`${chat.messages.map((m, i) => msgHTML(m, i, i === n - 1, st))}`);
      startersEl.innerHTML = n <= 1 ? String(html`<div class="chat-chips" role="group" aria-label="Ways to start">${STARTERS.map(chipHTML)}</div>`) : '';
      scrollDown(false);
    };
    const append = (m) => {
      const prevLast = log.lastElementChild;
      if (!m.pending && !m.at) m.at = Date.now(); // when it was said, for the saved PDF
      chat.messages.push(m);
      if (chat.messages.length > MAX_MSGS + 20) { chat.messages = chat.messages.slice(-MAX_MSGS); renderLog(); return log.lastElementChild; }
      // The previous message's reply buttons are no longer the current choices (links to pages stay).
      if (prevLast) {
        prevLast.querySelectorAll('.chat-chips [data-send]').forEach((b) => b.remove());
        prevLast.querySelectorAll('.chat-chips').forEach((g) => { if (!g.children.length) g.remove(); });
      }
      startersEl.innerHTML = '';
      log.insertAdjacentHTML('beforeend', String(msgHTML(m, chat.messages.length - 1, true, st)));
      const el = log.lastElementChild;
      if (!isReduced()) el.classList.add('msg-in');
      scrollDown();
      return el;
    };
    const rerender = (m, el) => {
      const i = chat.messages.indexOf(m);
      if (i < 0 || !el?.isConnected) return;
      el.outerHTML = String(msgHTML(m, i, i === chat.messages.length - 1, st));
    };

    /* ---------- the conversation ---------- */
    const libEngine = (() => { let cache = null, key = ''; return () => {
      if (!library.docs.length) return null;
      const k = library.docs.map((d) => d.id).join('|');
      if (k !== key) { cache = libraryEngine(library.docs); key = k; }
      return cache;
    }; })();
    const ctx = { retrieve: (q) => retrieve(q, { library: libEngine() }) };
    const aiReady = () => settings.ai && ai.phase === 'ready' && llm.isReady();
    const wait = (ms) => new Promise((r) => { const t = setTimeout(() => { timers.delete(t); r(); }, ms); timers.add(t); });

    async function send(text) {
      const t = String(text || '').trim();
      if (!t || generating) return;
      append({ who: 'me', text: t.slice(0, 1500) });
      const kind = intentOf(chat.state, t);
      if (kind === 'open' && aiReady()) { await aiReply(t); persist(); return; }
      generating = true;
      face.set('think');
      try {
        const typing = append({ who: 'bot', pending: true, parts: [{ type: 'ai', text: '' }] });
        await wait(isReduced() ? 120 : 420 + Math.min(500, t.length * 4));
        chat.messages.pop(); typing.remove();
        if (!alive) return;
        const r = reply(chat.state, t, ctx);
        chat.state = r.state;
        const mood = moodFor({ parts: r.parts, said: t });
        append({ who: 'bot', mood, parts: r.parts });
        settle(mood);
      } catch (e) {
        console.warn('Guide reply failed', e);
        chat.state = newChat();
        append({ who: 'bot', mood: 'care', parts: [{ type: 'text', text: 'Sorry, something went wrong on my side. Let’s start that again.' }, { type: 'chips', items: STARTERS.slice(0, 4) }] });
        settle('care', true);
      } finally { generating = false; }
      persist();
    }

    // The conversation as the model saw it. Your messages go back exactly as they were sent (with any notes)
    // and the AI's replies exactly as the model wrote them (raw), so WebLLM can tell it is the same
    // conversation and only has to read the new message (see keepHistory in lib/llm.js).
    const toHistory = (msgs) => msgs.filter((m) => !m.pending).map((m) => (m.who === 'me'
      ? { role: 'user', content: m.sent || m.text }
      : { role: 'assistant', content: m.raw || (m.parts || []).filter((p) => p.type === 'text' || p.type === 'ai').map((p) => p.text).join(' ') }))
      .filter((h) => h.content);

    async function aiReply(t) {
      generating = true; setBusy(true);
      const model = chosen();
      const passages = llm.notesFor(t, retrieve(t, { library: libEngine(), limit: 3 }), { max: model.notes });
      const mine = chat.messages.at(-1);
      const build = () => llm.buildMessages({ user: t, history: toHistory(chat.messages.slice(0, -1)), passages, maxNotes: model.notes, budget: promptBudget });
      let messages = build();
      if (mine?.who === 'me') mine.sent = messages.at(-1).content;
      const m = { who: 'bot', ai: true, pending: true, parts: [{ type: 'ai', text: '' }] };
      let el = append(m);
      face.set('think');
      let frame = 0, latest = '';
      const paint = () => { frame = 0; const box = el.querySelector('[data-ai-text]'); if (box) { box.innerHTML = String(aiHTML(latest)); scrollDown(false); } };
      try {
        const onToken = (txt) => { latest = txt; face.token(); if (!frame) frame = requestAnimationFrame(paint); };
        let res = null;
        while (!res) {
          try { res = await llm.generate(messages, { ...model.gen, maxTokens: model.maxTokens, onToken }); } catch (e) {
            // Too long for the model (text in some languages takes more room): keep less of the chat and try again.
            if (!llm.tooLong(e) || promptBudget <= 0) throw e;
            promptBudget = promptBudget > 4000 ? Math.floor(promptBudget / 2) : 0;
            messages = build();
          }
        }
        cancelAnimationFrame(frame);
        m.parts[0].text = res.text || 'Sorry — I lost my train of thought. Could you say that again?';
        if (res.raw && res.text) m.raw = res.raw;
        const used = llm.citedNotes(res.text, passages.length).map((n) => ({ n, ...passages[n - 1] }));
        if (used.length) m.parts.push({ type: 'sources', items: used.map((p) => ({ n: p.n, title: p.title, source: p.source, url: p.url })) });
        const sug = suggestionsFor(t);
        if (sug.length) m.parts.push({ type: 'chips', items: sug });
        m.mood = moodFor({ parts: m.parts, said: t });
        settle(m.mood, true);
        if (res.stats) { ai.stats = res.stats; drawSpeed(); }
      } catch (e) {
        cancelAnimationFrame(frame);
        console.warn('AI reply failed', e);
        const r = reply(chat.state, t, ctx);
        chat.state = r.state;
        m.ai = false;
        m.mood = moodFor({ parts: r.parts, said: t }) === 'steady' ? 'steady' : 'care';
        settle(m.mood, true);
        m.parts = [{ type: 'text', text: 'The AI ran into a problem, so I’ve answered in guide mode.' }, ...r.parts];
        // Switched off for real, so a device that keeps failing doesn't restart it on every visit.
        settings.ai = false; saveSettings();
        const lost = /device (was )?lost|memory|OOM|Instance dropped|Instance reference/i.test(String(e?.message || e));
        setAi({ phase: 'error', error: lost ? 'Your graphics chip stopped the AI. It may have run short of memory: try switching it on again, or choose the smaller size.' : 'The AI stopped unexpectedly. You can switch it on again.' });
        llm.unload();
      } finally {
        delete m.pending;
        m.at = Date.now();
        generating = false;
        if (alive) { rerender(m, el); el = null; setBusy(false); scrollDown(); }
      }
    }

    function setBusy(b) {
      root.querySelector('[data-stop]').hidden = !b;
      root.querySelector('[data-send-btn]').hidden = b;
    }

    /* ---------- breathing pacer ---------- */
    let pacer = null;
    function stopPacer(done) {
      if (!pacer) return;
      clearInterval(pacer.t); timers.delete(pacer.t);
      const { el } = pacer; pacer = null;
      face.done('idle');
      if (done) face.set('cheer', 2800);
      if (!el.isConnected) return;
      el.querySelector('[data-cue]').textContent = done ? 'Well done' : 'Stopped';
      el.querySelector('[data-count]').textContent = '';
      const ring = el.querySelector('[data-ring]'); ring.style.transitionDuration = '1.5s'; ring.style.transform = '';
      const b = el.querySelector('[data-breathe]'); b.innerHTML = String(html`${icon('play')} Again`); b.removeAttribute('aria-pressed');
    }
    function startPacer(el) {
      stopPacer(false);
      const phases = [['Breathe in', 4, 1], ['Breathe out', 6, 0]];
      const ring = el.querySelector('[data-ring]');
      const cue = el.querySelector('[data-cue]'), count = el.querySelector('[data-count]');
      let idx = -1, left = 0, elapsed = 0;
      const next = () => {
        idx = (idx + 1) % phases.length;
        const [label, secs, scale] = phases[idx];
        left = secs; cue.textContent = label;
        if (!isReduced()) { ring.style.transitionDuration = `${secs}s`; ring.style.transform = `scale(${0.62 + 0.38 * scale})`; }
      };
      next();
      const t = setInterval(() => {
        elapsed += 0.25; left -= 0.25;
        count.textContent = String(Math.max(1, Math.ceil(left)));
        if (left <= 0.001) next();
        if (elapsed >= 60) stopPacer(true);
      }, 250);
      timers.add(t);
      pacer = { el, t };
      face.set('calm');
      const b = el.querySelector('[data-breathe]'); b.innerHTML = String(html`${icon('stop')} Stop`); b.setAttribute('aria-pressed', 'true');
    }

    /* ---------- on-device AI panel ---------- */
    const chosen = () => llm.pickModel(settings.choice, { f16: support?.f16 !== false });
    const modelName = (id) => MODELS.find((x) => x.model === id || x.fallback === id)?.name || id;
    const speedText = () => {
      const s = llm.describeSpeed(ai.stats);
      return s && llm.isSlow(ai.stats) && chosen().id !== 'small' ? `${s} That’s slow: the Small and quick size usually answers much faster on this device.` : s;
    };
    const drawSpeed = () => { const el = aiPanel.querySelector('[data-ai-speed]'); if (el) el.textContent = speedText(); };

    /** What the AI keeps on this device, each with a clear button to free the space. */
    function spaceHTML() {
      const head = html`<h3>${icon('download')} Space on this device</h3>`;
      if (!space) return html`<div class="ai-space">${head}<p class="small muted" style="margin:0">Checking…</p></div>`;
      if (!space.any) return html`<div class="ai-space" data-ai-space>${head}<p class="small muted" style="margin:0">No AI files are stored in this browser.</p></div>`;
      const busy = ai.phase === 'loading';
      const inUse = llm.isReady() ? llm.loadedModel() : '';
      const off = busy ? raw('disabled') : '';
      return html`<div class="ai-space" data-ai-space>${head}
        <ul class="ai-space-list">${space.models.map((r) => html`<li><span class="ai-space-name"><strong>${modelName(r.modelId)} model</strong>
          <span class="small muted"><span class="ai-space-size">${r.bytes ? fmtBytes(r.bytes) : 'Size unknown'}</span> · ${r.state === 'partial' ? 'unfinished download' : r.modelId === inUse ? 'in use now' : 'downloaded'}</span></span>
          <button type="button" class="btn small danger" data-ai-free="${r.modelId}" ${off}>${icon('trash')} ${r.bytes ? `Free up ${fmtBytes(r.bytes)}` : 'Delete'}</button></li>`)}</ul>
        ${space.models.length !== 1 ? html`<button type="button" class="btn small danger" data-ai-free-all ${off}>${icon('trash')} Delete all AI files${space.total ? ` (${fmtBytes(space.total)})` : ''}</button>` : ''}
        <p class="small muted" style="margin:8px 0 0">${busy ? 'You can free this space once the AI has finished starting.' : 'Deleting switches the AI off if it’s using that model. Guide mode keeps working, and you can download it again any time.'}</p></div>`;
    }
    const modeLabel = () => {
      const dot = root.querySelector('[data-mode-dot]'), label = root.querySelector('[data-mode-label]');
      const on = aiReady();
      label.textContent = on ? `AI on · ${chosen().name}` : ai.phase === 'loading' ? 'Guide mode · AI starting…' : 'Guide mode';
      dot.className = `chat-dot${on ? ' on' : ai.phase === 'loading' ? ' busy' : ''}`;
    };
    function setAi(patch) {
      const onlyProgress = Object.keys(patch).every((k) => k === 'progress' || k === 'text') && ai.phase === 'loading';
      Object.assign(ai, patch);
      const bar = aiPanel.querySelector('[data-ai-bar]');
      if (onlyProgress && bar) {
        const pct = ai.progress == null ? null : Math.round(ai.progress * 100);
        if (pct == null) bar.removeAttribute('value'); else bar.value = pct;
        aiPanel.querySelector('[data-ai-text]').textContent = `${ai.text}${pct != null ? ` (${pct}%)` : ''}`;
        return;
      }
      drawAi(); modeLabel();
    }

    function drawAi() {
      if (!alive) return;
      if (!support) return;
      const hadFocus = aiPanel.contains(document.activeElement);
      if (!support.webgpu) {
        // Files downloaded earlier can still be deleted, even where the AI can't run.
        aiPanel.innerHTML = String(html`<p class="small">This browser can’t run the on-device AI here: it needs <strong>WebGPU</strong>, which recent Chrome and Edge on desktop, newer Android phones and the latest Safari support. Everything in guide mode still works.</p>${spaceHTML()}`);
        if (hadFocus) aiPanel.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
        return;
      }
      const busy = ai.phase === 'loading';
      const m = chosen();
      const pct = ai.progress == null ? null : Math.round(ai.progress * 100);
      aiPanel.innerHTML = String(html`
        <p class="small">Adds open conversation with a small open model (Qwen, by Alibaba Cloud) that runs inside your browser using your graphics chip. What you type never leaves this device.</p>
        <fieldset class="model-pick" ${busy || aiReady() ? raw('disabled') : ''}><legend class="small"><strong>Choose a size</strong></legend>
          ${MODELS.map((x) => html`<label class="model-opt"><input type="radio" name="ai-model" value="${x.id}" ${x.id === settings.choice ? raw('checked') : ''}>
            <span><span class="model-name"><strong>${x.name}</strong>${x.recommended ? html` <span class="badge soft">recommended</span>` : ''}</span><span class="small muted">Download ${x.download} · needs ${x.memory} of graphics memory. ${x.note}</span></span></label>`)}
        </fieldset>
        ${busy ? html`<div class="ai-progress"><progress max="100" data-ai-bar ${pct == null ? '' : raw(`value="${pct}"`)} aria-label="Starting the AI"></progress><p class="small" data-ai-text>${ai.text}${pct != null ? ` (${pct}%)` : ''}</p></div>` : ''}
        <p class="sr-only" role="status">${busy ? 'Starting the AI. This can take a few minutes the first time.' : aiReady() ? 'The AI is on.' : ''}</p>
        ${ai.phase === 'error' ? html`<p class="small note-bad" role="alert">${ai.error}</p>` : ''}
        <div class="cluster">
          ${aiReady()
            ? html`<button type="button" class="btn small" data-ai-off>${icon('pause')} Switch off</button>`
            : html`<button type="button" class="btn primary small" data-ai-on ${busy ? raw('disabled') : ''}>${icon(dl === 'complete' ? 'play' : 'download')} ${busy ? 'Starting…' : dl === 'complete' ? 'Switch on' : dl === 'partial' ? 'Finish the download and switch on' : `Download (${m.download}) and switch on`}</button>`}
        </div>
        <p class="small muted ai-speed" data-ai-speed aria-live="polite">${speedText()}</p>
        ${spaceHTML()}
        <p class="small muted">Downloads come from Hugging Face and MLC’s model library on GitHub and are kept by your browser. On a phone, use Wi-Fi.${support.f16 ? '' : ' Your graphics chip uses the 32-bit version, which needs a little more memory.'}</p>`);
      if (hadFocus) aiPanel.querySelector('button:not([disabled]), input:not([disabled])')?.focus({ preventScroll: true });
    }

    async function refreshDownloaded() {
      [dl, space] = await Promise.all([support?.webgpu ? llm.downloadState(chosen().modelId) : 'none', llm.storageReport()]);
    }

    /** Delete downloaded AI files (ids, or everything) after a clear confirmation, and say how much was freed. */
    async function freeSpace(ids) {
      if (ai.phase === 'loading' || !space) return;
      const all = !ids;
      const rows = all ? space.models : space.models.filter((r) => ids.includes(r.modelId));
      const bytes = all ? space.total : rows.reduce((a, r) => a + r.bytes, 0);
      const name = all ? 'all the AI files' : `the ${modelName(ids[0])} model`;
      const inUse = llm.isReady() ? llm.loadedModel() : '';
      const stopsAi = Boolean(inUse) && (all || ids.includes(inUse));
      const ok = await confirmDialog({ title: `Delete ${name}?`,
        body: `This frees ${bytes ? `about ${fmtBytes(bytes)}` : 'the space it uses'} on this device.${stopsAi ? ' The AI will switch off.' : ''} Guide mode keeps working, and you can download it again any time.`,
        confirm: bytes ? `Delete and free ${fmtBytes(bytes)}` : 'Delete', danger: true });
      if (!ok || !alive) return;
      const before = space.total;
      if (stopsAi || all || ids.includes(chosen().modelId)) { settings.ai = false; saveSettings(); }
      try { if (all) await llm.removeAllModels(); else for (const id of ids) await llm.removeModel(id); } catch (err) { console.warn('Could not delete the AI files', err); }
      await refreshDownloaded();
      if (!alive) return;
      if (stopsAi || !llm.isReady()) setAi({ phase: 'off', progress: null, error: '' }); else { drawAi(); modeLabel(); }
      const freed = Math.max(0, before - space.total);
      toast(space.any && !all ? `Done: ${fmtBytes(freed)} freed on this device.` : freed ? `Done: ${fmtBytes(freed)} freed. No AI files are left in this browser.` : 'Deleted from this browser.');
      (aiPanel.querySelector('[data-ai-on]') || aiPanel.querySelector('button:not([disabled])'))?.focus({ preventScroll: true });
    }

    async function startAi() {
      if (ai.phase === 'loading') return;
      settings.ai = true; saveSettings();
      setAi({ phase: 'loading', progress: null, text: 'Getting ready…', error: '' });
      try {
        await llm.load(chosen().modelId, { onProgress: (p) => { if (alive) setAi({ text: p.text, progress: p.progress }); } });
        dl = 'complete';
        setAi({ phase: 'ready', progress: 1, text: 'Ready' });
        if (alive) toast('The on-device AI is ready.');
        // The download now takes space on this device: list it, with its button to free the space.
        space = await llm.storageReport();
        if (alive && ai.phase === 'ready') drawAi();
      } catch (e) {
        console.warn('AI failed to start', e);
        const msg = String(e?.message || e);
        const friendly = /memory|OOM|allocation|device (was )?lost|DeviceLost/i.test(msg) ? 'This device ran out of graphics memory. Try the smaller size.'
          : /fetch|network|Failed to fetch|NetworkError/i.test(msg) ? 'The download didn’t finish. Check your connection and try again — it continues where it stopped.'
          : /quota|storage/i.test(msg) ? 'There isn’t enough storage space on this device for the model.'
          : 'The AI couldn’t start on this device. Guide mode still works.';
        settings.ai = false; saveSettings();
        await refreshDownloaded();
        setAi({ phase: 'error', error: friendly, progress: null });
      }
    }

    async function initAi() {
      support = await llm.checkSupport();
      if (!alive) return;
      await refreshDownloaded();
      if (llm.isReady() && llm.loadedModel() === chosen().modelId) { ai.phase = 'ready'; }
      drawAi(); modeLabel();
      // Still starting from an earlier visit, or switched on last time and fully downloaded: carry on. A download
      // that stopped part-way waits for a tap, so it never resumes on its own (on mobile data, say).
      if (support.webgpu && settings.ai && ai.phase === 'off' && (llm.isLoading() || dl === 'complete')) startAi();
    }

    /* ---------- library ---------- */
    const libStatus = root.querySelector('[data-lib-status]');
    const drawLib = () => {
      root.querySelector('[data-lib-docs]').innerHTML = String(html`${library.docs.map((d) => html`<li><span>${icon('file')} <strong>${d.name}</strong> <span class="small muted">· ${d.pages} page${d.pages === 1 ? '' : 's'} · ${fmtSize(d.chars)}</span></span>
        <button type="button" class="icon-btn small" data-lib-remove="${d.id}" aria-label="Remove ${d.name}">${icon('trash')}</button></li>`)}`);
    };
    const totalChars = () => library.docs.reduce((a, d) => a + (d.chars || 0), 0);
    async function addFiles(files) {
      for (const file of files) {
        if (library.docs.length >= LIMITS.docs) { libStatus.innerHTML = String(html`<p class="small">Your library is full (${LIMITS.docs} files). Remove one to add another.</p>`); break; }
        const name = String(file.name || 'Document.pdf').replace(/\.pdf$/i, '').slice(0, 80) || 'Document';
        try {
          libStatus.innerHTML = String(html`<p class="small">Reading “${name}”…</p>`);
          const res = await readPdf(file, { onProgress: (d, n) => { if (alive) libStatus.innerHTML = String(html`<p class="small">Reading “${name}”: page ${d} of ${n}…</p>`); } });
          const chunks = chunkPages(res.pages);
          const chars = chunks.reduce((a, c) => a + c.text.length, 0);
          if (!chunks.length) throw new Error('No text was found in that PDF. It may be scanned images rather than text.');
          if (totalChars() + chars > LIMITS.chars) throw new Error('That would make your library too large. Remove a file first.');
          library.docs.push({ id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: res.title || name, file: name, pages: res.pages.length, chars, added: new Date().toISOString(), chunks });
          await store.kvSet(LIB_KEY, library);
          drawLib();
          libStatus.innerHTML = String(html`<p class="small note-good">${icon('check')} Added “${res.title || name}” (${res.pages.length} pages${res.truncated ? `, the first ${res.pages.length} of ${res.numPages}` : ''}). Ask the companion a question about it.</p>`);
        } catch (e) {
          libStatus.innerHTML = String(html`<p class="small note-bad" role="alert">${String(e?.message || 'That file could not be read.')}</p>`);
        }
      }
    }

    /* ---------- save the chat as a PDF ---------- */
    // Made on this device (lib/chatpdf.js, loaded only when wanted) and downloaded: nothing is uploaded.
    async function savePdf(b) {
      if (saving) return;
      const msgs = chat.messages.filter((m) => !m.pending);
      if (!msgs.some((m) => m.who === 'me')) { toast('Nothing to save yet. Your chat can be saved once you’ve said something.'); return; }
      saving = true;
      const label = b.innerHTML;
      try {
        const [pdf, { rasterizeText }] = await Promise.all([import('../lib/chatpdf.js'), import('../ui/textimage.js')]);
        const hasSources = msgs.some((m) => (m.parts || []).some((p) => p?.type === 'source' || p?.type === 'sources'));
        const choice = await savePdfDialog({ count: pdf.savable(msgs).length, title: pdf.DEFAULT_TITLE, hasSources });
        if (!choice || !alive) return;
        b.setAttribute('aria-busy', 'true');
        b.innerHTML = String(html`${icon('download')}<span class="chat-act-label"> Making PDF…</span>`);
        const date = new Date();
        const out = await pdf.chatPdf({ messages: msgs, title: choice.title, date, includeSources: choice.sources, selftalk: st, base: location.href.split('#')[0], rasterize: rasterizeText });
        const name = pdf.pdfFileName(choice.title, date);
        download(name, new Blob([out.bytes], { type: 'application/pdf' }));
        if (alive) face.set('cheer', 2400);
        toast(`Saved “${name}”: ${out.pages} page${out.pages === 1 ? '' : 's'}. Look in your downloads.`, { timeout: 6000 });
      } catch (err) {
        console.warn('Saving the chat as a PDF failed', err);
        toast('Sorry, the PDF could not be made on this device.');
      } finally {
        saving = false;
        if (b.isConnected) { b.removeAttribute('aria-busy'); b.innerHTML = label; }
      }
    }

    /* ---------- the face listens while you type ---------- */
    function listening() {
      if (generating || pacer || face.resting === 'steady') return;
      const typing = input.value.trim().length > 0;
      if (typing && face.mood === face.resting) face.set('listen');
      else if (!typing && face.mood === 'listen') face.set(face.resting);
    }

    /* ---------- events ---------- */
    // Grow with the text (an empty box goes back to one line: Chrome counts the placeholder in scrollHeight).
    const autosize = () => { input.style.height = ''; if (input.value) input.style.height = `${Math.min(input.scrollHeight + 2, 160)}px`; };
    const offs = [
      on(root, 'submit', '[data-form]', (e) => { e.preventDefault(); const v = input.value; input.value = ''; autosize(); send(v); input.focus(); }),
      on(root, 'keydown', '#chat-input', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } }),
      on(root, 'input', '#chat-input', () => { autosize(); listening(); }),
      on(root, 'focusout', '#chat-input', () => { if (face.mood === 'listen') face.set(face.resting); }),
      on(root, 'click', '[data-send]', (e, b) => { send(b.dataset.send); input.focus({ preventScroll: true }); }),
      on(root, 'click', '[data-stop]', () => llm.stop()),
      on(root, 'click', '[data-breathe]', (e, b) => { const el = b.closest('[data-pacer]'); if (pacer?.el === el) stopPacer(false); else startPacer(el); }),
      on(root, 'click', '[data-save-rec]', async (e, b) => {
        const [i, k] = b.dataset.saveRec.split(':').map(Number);
        const p = chat.messages[i]?.parts?.[k];
        if (!p?.save || p.saved) return;
        b.disabled = true;
        try {
          await saveExercise(EXERCISE_BY_ID['thought-record'], p.save.data);
          p.saved = true; persist();
          b.innerHTML = String(html`${icon('check')} Saved to your thought records`);
          celebrateFrom(b, { count: 70 });
          face.set('cheer', 2800);
          toast('Saved. You can see it with your progress.', { action: 'View', onAction: () => { location.hash = '#/exercise/thought-record?tab=history'; } });
        } catch { b.disabled = false; toast('Sorry, that could not be saved.'); }
      }),
      on(root, 'click', '[data-save-pdf]', (e, b) => savePdf(b)),
      on(root, 'click', '[data-new-chat]', async () => {
        if (generating) return;
        if (chat.messages.length > 1 && !(await confirmDialog({ title: 'Start a new chat?', body: 'This clears the conversation from this device. Anything you saved, like thought records, stays.', confirm: 'Clear and start again' }))) return;
        stopPacer(false);
        chat.messages = [welcome()]; chat.state = newChat(); promptBudget = llm.PROMPT.budget;
        store.kvSet(KEY, { messages: [], state: newChat() }).catch(() => {});
        face.done('idle');
        renderLog(); input.focus();
      }),
      on(root, 'change', '[name="ai-model"]', async (e, r) => { settings.choice = r.value; saveSettings(); await refreshDownloaded(); drawAi(); modeLabel(); }),
      on(root, 'click', '[data-ai-on]', () => startAi()),
      on(root, 'click', '[data-ai-off]', async () => { settings.ai = false; saveSettings(); await llm.unload(); setAi({ phase: 'off', progress: null }); toast('The AI is off. Guide mode is still here.'); }),
      on(root, 'click', '[data-ai-free]', (e, b) => freeSpace([b.dataset.aiFree])),
      on(root, 'click', '[data-ai-free-all]', () => freeSpace(null)),
      on(root, 'change', '[data-lib-file]', async (e, inp) => { const files = [...(inp.files || [])]; inp.value = ''; await addFiles(files); }),
      on(root, 'click', '[data-lib-remove]', async (e, b) => {
        const d = library.docs.find((x) => x.id === b.dataset.libRemove);
        if (!d || !(await confirmDialog({ title: `Remove “${d.name}”?`, body: 'It is removed from your library on this device.', confirm: 'Remove', danger: true }))) return;
        library.docs = library.docs.filter((x) => x !== d);
        await store.kvSet(LIB_KEY, library);
        drawLib(); libStatus.innerHTML = '';
      }),
    ];

    renderLog(); drawLib(); initAi();
    // A thought passed from another page (#/chat?q=…) is put in the box, never sent without the person.
    if (typeof query.q === 'string' && query.q.trim()) { input.value = query.q.slice(0, 600); autosize(); input.focus({ preventScroll: true }); }
    return () => { alive = false; generating = false; timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers.clear(); clearTimeout(saveT); if (pacer) stopPacer(false); llm.stop(); face.destroy(); offs.forEach((f) => f()); };
  };

  return { title: 'CBT companion', body, mount };
}
