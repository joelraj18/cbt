// Optional on-device AI for the CBT companion. An open language model runs inside the browser with WebLLM
// (WebGPU), in a worker so the page stays responsive. What you type is never sent anywhere: the only network
// traffic is the one-time download of the model files (from Hugging Face and MLC's model library on GitHub),
// which the browser then keeps in its cache.
//
// The prompt helpers (buildMessages, postProcess, pickModel) are pure and unit-tested in Node.
import { MODELS, SYSTEM_PROMPT } from '../data/chat.js';

const WEBLLM = new URL('../../vendor/web-llm/0.2.89/index.js', import.meta.url).href;
const WORKER = new URL('../workers/llm-worker.js', import.meta.url);
const MODEL_REPO = 'https://huggingface.co/mlc-ai/';

/* ------------------------------------------------------------------------------------------ pure helpers */

/** The exact WebLLM model id for a size choice: 16-bit shaders where the graphics chip supports them. */
export function pickModel(choice, { f16 = true } = {}) {
  const m = MODELS.find((x) => x.id === choice) || MODELS.find((x) => x.recommended) || MODELS[0];
  return { ...m, modelId: f16 ? m.model : m.fallback };
}

/** Qwen3 models "think" out loud unless asked not to; the reply should be the answer only. */
export const needsNoThinking = (modelId) => /qwen3/i.test(String(modelId));

const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

// Sizes are in characters (about 4 per token). Every model has a 4,096-token context: 11,000 characters of
// prompt is about 2,800 tokens, which leaves room for the longest reply.
export const PROMPT = { budget: 11000, user: 1500, noteChars: 500, notes: 3 };
// The most a new message can take: the person's words plus a full set of notes and the line about them.
const MESSAGE_RESERVE = PROMPT.user + PROMPT.notes * (PROMPT.noteChars + 170) + 260;

/** Small talk ("hi", "thanks", "ok then") needs no notes: they would only slow the reply down. */
const SMALL_TALK = /^(hi|hiya|hello|hey|thanks|thank you|thank u|thx|cheers|ok|okay|yes|yeah|yep|no|nope|sure|cool|great|nice|lol|haha|bye|goodbye|good (morning|afternoon|evening|night)|morning|night)\b/i;
const QUESTION = /\?|^(what|how|why|when|where|which|who|can|could|should|would|will|is|are|do|does|did|am|have|has|tell me|explain|help me)\b/i;

/**
 * The notes worth giving the model with a message. Questions get the notes that clearly match; other
 * messages only get notes when the match is strong; small talk gets none. Every note the model reads
 * costs time before the first word, and a loosely related one can pull the reply off topic.
 *   passages: retrieve() results, best first, each with a score
 */
export function notesFor(text, passages = [], { max = PROMPT.notes, minScore = 3, strong = 5.5, keep = 0.5 } = {}) {
  const t = String(text || '').trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  const question = QUESTION.test(t);
  if (!passages.length || (words < 3 && !question) || (words <= 5 && SMALL_TALK.test(t))) return [];
  const score = (p) => (typeof p.score === 'number' ? p.score : Infinity);
  const top = score(passages[0]);
  if (top < (question ? minScore : strong)) return [];
  return passages.filter((p) => score(p) >= minScore && score(p) >= top * keep).slice(0, max);
}

/**
 * The new message as the model reads it: any notes first, then the person's words last. It is sent back
 * exactly like this in later turns, so it is built once and stored with the message.
 */
export function composeUser(user, passages = [], { noteChars = PROMPT.noteChars } = {}) {
  const said = clip(user, PROMPT.user);
  if (!passages.length) return said;
  const notes = passages.map((p, i) => `[${i + 1}] ${clip(p.title, 90)} (${clip(p.source, 60)}): ${clip(p.text, noteChars)}`);
  return `Notes that may help (from this website and the person’s own CBT library):\n${notes.join('\n')}\nIf you use a note, mention its number like [1]. If the notes don’t help, answer from general CBT knowledge or say you’re not sure.\n\nThe person says:\n${said}`;
}

/**
 * Which earlier messages to send. WebLLM reuses the work it did for the last reply (its KV cache) when every
 * earlier message comes back exactly as before, so the window must not slide on by one message each turn.
 * It starts at a fixed "page" boundary, counted from the start of the conversation (a page is three quarters
 * of the room, and a page starts with one of the person's messages), and only moves on when the conversation
 * outgrows the room, dropping whole pages at once. Between those moves, each reply only has to read the new
 * message: in a simulated 60-message chat the model read about three quarters less before replying than when
 * the whole prompt changed every turn. Messages are kept exactly as given.
 *   history: [{ role: 'user'|'assistant', content }] (oldest first)
 */
export function keepHistory(history = [], room = PROMPT.budget - SYSTEM_PROMPT.length - MESSAGE_RESERVE) {
  const items = history.filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string' && h.content);
  if (room <= 0 || !items.length) return [];
  const page = Math.max(1, Math.floor(room * 0.75));
  const before = [0];
  for (const h of items) before.push(before.at(-1) + h.content.length);
  const total = before.at(-1);
  // A conversation must start with the person, so only their messages can open a page.
  let start = -1, prev = -1;
  for (let i = 0; i < items.length && start < 0; i++) {
    if (items[i].role !== 'user') continue;
    const opens = prev < 0 || Math.floor(before[i] / page) > Math.floor(before[prev] / page);
    prev = i;
    if (opens && total - before[i] <= room) start = i;
  }
  // A very long message can leave no page that fits: then keep whatever fits.
  if (start < 0) start = items.findIndex((h, i) => h.role === 'user' && total - before[i] <= room);
  return start < 0 ? [] : items.slice(start).map(({ role, content }) => ({ role, content }));
}

/**
 * The messages for one reply: the system prompt (always the same), the conversation so far (see
 * keepHistory) and the new message with any notes (see composeUser).
 *   passages: [{ title, source, text }], already chosen with notesFor()
 */
export function buildMessages({ user, history = [], passages = [], system = SYSTEM_PROMPT, budget = PROMPT.budget, noteChars = PROMPT.noteChars, maxNotes = PROMPT.notes } = {}) {
  const msg = composeUser(user, passages.slice(0, maxNotes), { noteChars });
  const kept = keepHistory(history, budget - system.length - MESSAGE_RESERVE);
  return [{ role: 'system', content: system }, ...kept, { role: 'user', content: msg }];
}

/** A reply cut off by the length limit ends at its last full sentence (or finished line), not mid-word. */
export function endAtSentence(text) {
  const t = String(text || '').trimEnd();
  if (!t || /[.!?…]["”’)]?$/.test(t)) return t;
  let end = -1;
  for (const m of t.matchAll(/[.!?…]["”’)]?(?=\s|$)/g)) end = m.index + m[0].length;
  // A line that was finished before the cut (a list item, say) is a fine place to stop too.
  const line = t.lastIndexOf('\n');
  if (line > end) end = t.slice(0, line).trimEnd().length;
  return end > t.length * 0.4 ? t.slice(0, end) : `${t}…`;
}

/** How quickly a reply came, in plain numbers, from WebLLM's usage report. */
export function speedStats(usage) {
  const x = usage?.extra;
  if (!x) return null;
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return { firstWord: n(x.time_to_first_token_s), tokensPerSec: n(x.decode_tokens_per_s), read: n(usage.prompt_tokens), wrote: n(usage.completion_tokens) };
}

/** "Started after 1.2 s, about 11 words a second." Tokens are about three quarters of a word. */
export function describeSpeed(s) {
  if (!s || s.firstWord == null || s.tokensPerSec == null) return '';
  const secs = s.firstWord < 10 ? s.firstWord.toFixed(1) : String(Math.round(s.firstWord));
  const words = Math.max(1, Math.round(s.tokensPerSec * 0.75));
  return `The last reply started after ${secs} s and came at about ${words} word${words === 1 ? '' : 's'} a second.`;
}

/**
 * True when WebLLM refused a prompt as too long for the model's 4,096-token window. The budget assumes about
 * 4 characters a token, which fits English; some languages take more tokens, so the chat is then sent again
 * with less of the conversation (the error comes from the worker as text, so it is matched on its words).
 */
export const tooLong = (e) => /context window size/i.test(String(e?.message || e));

/** True when replies are slow enough that a smaller size would feel much better. */
export const isSlow = (s) => Boolean(s && ((s.tokensPerSec != null && s.tokensPerSec < 5) || (s.firstWord != null && s.firstWord > 12)));

/** Clean a model reply: drop any "thinking", role labels and stray whitespace. */
export function postProcess(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, '')
    .replace(/^\s*(assistant|companion|cbt companion)\s*:\s*/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Which notes a reply mentions, as [1]-style numbers (1-based, unique, in order). */
export function citedNotes(text, count) {
  const out = [];
  for (const m of String(text || '').matchAll(/\[(\d)\]/g)) { const n = Number(m[1]); if (n >= 1 && n <= count && !out.includes(n)) out.push(n); }
  return out;
}

/** "Fetching param cache[12/40]: 300MB fetched. 25% completed, 40 secs elapsed." → a friendly line and 0–1. */
export function describeProgress(p) {
  const raw = String(p?.text || '');
  const frac = typeof p?.progress === 'number' ? Math.max(0, Math.min(1, p.progress)) : null;
  const mb = raw.match(/(\d+(?:\.\d+)?)\s*MB fetched/i);
  let text = 'Getting ready…';
  if (/fetch|download/i.test(raw)) text = frac === 1 ? 'Downloaded. Getting it ready…' : mb ? `Downloading the model: ${Math.round(Number(mb[1]))} MB so far` : 'Downloading the model…';
  else if (/from cache|loading model/i.test(raw)) text = 'Loading the model on this device…';
  else if (/shader|compil|gpu|tokenizer/i.test(raw)) text = 'Preparing your graphics chip…';
  if (/^\s*(finish|ready)/i.test(raw)) text = 'Ready';
  return { text, progress: frac, detail: raw };
}

/* ------------------------------------------------------------------------------------------ browser side */

/** What this browser can do. Never throws. */
export async function checkSupport() {
  const out = { webgpu: false, f16: false, reason: '', memory: typeof navigator !== 'undefined' ? navigator.deviceMemory || null : null };
  try {
    if (typeof navigator === 'undefined' || !navigator.gpu) { out.reason = 'no-webgpu'; return out; }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) { out.reason = 'no-adapter'; return out; }
    out.webgpu = true;
    out.f16 = adapter.features?.has?.('shader-f16') || false;
    out.maxBuffer = adapter.limits?.maxStorageBufferBindingSize || null;
  } catch { out.reason = 'error'; }
  return out;
}

// WebLLM keeps each model under its Hugging Face address in the browser's Cache API ('webllm/model' holds
// the weights, tokenizer and the tensor-cache.json manifest; 'webllm/config' the chat config). These helpers
// read it directly, so asking what is downloaded never needs the 7 MB AI library.
const modelBase = (modelId) => `${MODEL_REPO}${modelId}/resolve/main/`;
async function cachedUrls(cacheName) {
  if (typeof caches === 'undefined' || !(await caches.has(cacheName))) return null;
  const cache = await caches.open(cacheName);
  return { cache, requests: await cache.keys() };
}

/** How much of a model this browser holds: 'none', 'partial' (a download that stopped) or 'complete'.
 *  The same test WebLLM uses (tvmjs hasTensorInCache): the manifest plus every weight shard it lists.
 *  Reads the cache directly, so it works before the AI library has been downloaded. */
export async function downloadState(modelId) {
  try {
    const found = await cachedUrls('webllm/model');
    if (!found) return 'none';
    const base = modelBase(modelId);
    const urls = new Set(found.requests.map((r) => r.url).filter((u) => u.startsWith(base)));
    if (!urls.size) return 'none';
    const manifest = await found.cache.match(`${base}tensor-cache.json`);
    const records = manifest ? (await manifest.json())?.records : null;
    if (!Array.isArray(records) || !records.length) return 'partial';
    return records.every((r) => urls.has(new URL(r.dataPath, base).href)) ? 'complete' : 'partial';
  } catch { return 'none'; }
}
export const isDownloaded = async (modelId) => (await downloadState(modelId)) === 'complete';

let lib = null, worker = null, engine = null, loaded = '', busy = null, listener = null;
const webllm = async () => (lib ||= await import(WEBLLM));
const report = (p) => { try { listener?.(describeProgress(p)); } catch { /* the page went away */ } };

export const loadedModel = () => loaded;
export const isReady = () => Boolean(engine && loaded);
export const isLoading = () => Boolean(busy);

/**
 * Download (first time) and start a model. onProgress({ text, progress, detail }) — a later call replaces the
 * listener, so a page that is opened again while a download runs picks up its progress. Resolves when ready.
 */
export async function load(modelId, { onProgress } = {}) {
  listener = onProgress || null;
  while (busy) await busy.catch(() => {});
  if (engine && loaded === modelId) return;
  busy = (async () => {
    const w = await webllm();
    if (!worker) worker = new Worker(WORKER, { type: 'module', name: 'cbt-llm' });
    if (!engine) {
      engine = await w.CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback: report, logLevel: 'WARN' });
    } else {
      engine.setInitProgressCallback?.(report);
      await engine.reload(modelId);
    }
    loaded = modelId;
  })();
  try { await busy; } catch (e) { busy = null; await unload(); throw e; } finally { busy = null; }
}

/**
 * Stream a reply. onToken(fullTextSoFar) is called as words arrive. Call stop() to end early.
 * Returns { text, raw, finish, stats }:
 *   text   the cleaned reply to show (cut back to a full sentence if it hit the length limit)
 *   raw    the reply exactly as the model keeps it; send this back as the assistant's message next time,
 *          so WebLLM can see it is the same conversation and reuse its work
 *   finish 'stop', 'length' or 'abort'
 *   stats  how quickly it came (see speedStats), or null
 */
export async function generate(messages, { onToken, maxTokens = 380, temperature = 0.7, top_p = 0.8, ...penalties } = {}) {
  if (!engine) throw new Error('The AI is not running.');
  const req = { messages, stream: true, stream_options: { include_usage: true }, max_tokens: maxTokens, temperature, top_p };
  for (const k of ['presence_penalty', 'frequency_penalty', 'repetition_penalty']) if (typeof penalties[k] === 'number') req[k] = penalties[k];
  if (needsNoThinking(loaded)) req.extra_body = { enable_thinking: false };
  const chunks = await engine.chat.completions.create(req);
  let text = '', usage = null, finish = null;
  for await (const c of chunks) {
    if (c?.usage) usage = c.usage;
    const choice = c?.choices?.[0];
    if (choice?.finish_reason) finish = choice.finish_reason;
    const d = choice?.delta?.content || '';
    if (!d) continue;
    text += d;
    onToken?.(postProcess(text));
  }
  let raw = text;
  try { const m = await engine.getMessage?.(); if (typeof m === 'string' && m.trim()) raw = m; } catch { /* keep the streamed text */ }
  const clean = postProcess(text);
  finish = finish || 'stop';
  // raw is the reply exactly as the model holds it, to send back unchanged next time so it can carry on from its
  // memory instead of re-reading the chat. A stopped or cut-off reply is forgotten by WebLLM anyway, so the
  // words the person actually saw are kept for it instead (raw is '').
  return { text: finish === 'length' ? endAtSentence(clean) : clean, raw: finish === 'stop' ? raw : '', finish, stats: speedStats(usage) };
}

export function stop() { try { engine?.interruptGenerate(); } catch { /* nothing to stop */ } }

/** Free the graphics memory and stop the worker. */
export async function unload() {
  try { await engine?.unload(); } catch { /* already gone */ }
  try { worker?.terminate(); } catch { /* already gone */ }
  engine = null; worker = null; loaded = '';
}

/** Remove a model's downloaded files from this browser. */
export async function removeModel(modelId) {
  if (loaded === modelId) await unload();
  // Everything under the model's address goes, including the manifest WebLLM's own delete leaves behind and
  // the pieces of a download that stopped part-way (which WebLLM would first re-download the manifest to find).
  const base = modelBase(modelId);
  for (const name of ['webllm/model', 'webllm/config']) {
    const found = await cachedUrls(name).catch(() => null);
    if (found) await Promise.all(found.requests.filter((r) => r.url.startsWith(base)).map((r) => found.cache.delete(r)));
  }
  // The compiled model library is named in WebLLM's model list (no network needed).
  try { await (await webllm()).deleteModelWasmInCache(modelId); } catch { /* not cached, or storage blocked */ }
}

const sizeOf = (res) => { const n = Number(res?.headers?.get?.('content-length')); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * Every AI download this browser holds, with the space it takes, so it can be shown and freed:
 *   { models: [{ modelId, state: 'complete'|'partial', bytes }], programBytes, total }
 * Weight files are counted from the manifest's sizes (no need to read a gigabyte to measure it); other files
 * from their saved Content-Length. programBytes is WebLLM's compiled model code, shared by the models.
 * Never throws; needs no AI library and no graphics chip, so space can be freed on any browser.
 */
export async function storageReport() {
  const out = { models: [], programBytes: 0, total: 0, any: false };
  try {
    if (typeof caches === 'undefined') return out;
    const byModel = new Map();
    for (const name of ['webllm/model', 'webllm/config']) {
      const found = await cachedUrls(name);
      if (!found) continue;
      for (const req of found.requests) {
        if (!req.url.startsWith(MODEL_REPO)) continue;
        const modelId = decodeURIComponent(req.url.slice(MODEL_REPO.length).split('/')[0] || '');
        if (!modelId) continue;
        if (!byModel.has(modelId)) byModel.set(modelId, []);
        byModel.get(modelId).push({ cache: found.cache, req, isModel: name === 'webllm/model' });
      }
    }
    for (const [modelId, entries] of byModel) {
      const base = modelBase(modelId);
      const urls = new Set(entries.filter((e) => e.isModel).map((e) => e.req.url));
      const modelCache = entries.find((e) => e.isModel)?.cache;
      const manifest = modelCache ? await modelCache.match(`${base}tensor-cache.json`) : null;
      const records = manifest ? ((await manifest.json().catch(() => null))?.records || []) : [];
      const shards = new Map(records.map((r) => [new URL(r.dataPath, base).href, Number(r.nbytes) || 0]));
      let bytes = 0;
      for (const e of entries) bytes += shards.has(e.req.url) ? shards.get(e.req.url) : sizeOf(await e.cache.match(e.req));
      const complete = records.length > 0 && [...shards.keys()].every((u) => urls.has(u));
      out.models.push({ modelId, state: complete ? 'complete' : 'partial', bytes });
    }
    const wasm = await cachedUrls('webllm/wasm');
    if (wasm) for (const req of wasm.requests) out.programBytes += sizeOf(await wasm.cache.match(req));
    out.models.sort((a, b) => b.bytes - a.bytes);
    out.total = out.models.reduce((a, m) => a + m.bytes, 0) + out.programBytes;
    out.any = out.models.length > 0 || Boolean(wasm?.requests.length);
  } catch { /* storage blocked: report what was found */ }
  return out;
}

/** Remove every downloaded model (used by "Delete everything"). Does not need the AI library. */
export async function removeAllModels() {
  await unload();
  try {
    if (typeof caches === 'undefined') return;
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('webllm/')).map((k) => caches.delete(k)));
  } catch { /* storage blocked */ }
}
