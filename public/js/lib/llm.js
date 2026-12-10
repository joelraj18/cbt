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

/**
 * The messages for one reply: the system prompt, numbered notes from the site and the person's library,
 * as much recent conversation as fits, then the new message. Sizes are in characters (about 4 per token);
 * the default budget leaves room for a reply inside a 4,096-token context.
 *   history: [{ role: 'user'|'assistant', content }] (oldest first)
 *   passages: [{ title, source, text }]
 */
export function buildMessages({ user, history = [], passages = [], system = SYSTEM_PROMPT, budget = 9000, noteChars = 650, maxNotes = 3 } = {}) {
  const notes = passages.slice(0, maxNotes).map((p, i) => `[${i + 1}] ${clip(p.title, 90)} (${clip(p.source, 60)}): ${clip(p.text, noteChars)}`);
  const sys = notes.length
    ? `${system}\n\nNotes that may help (from this website and the person’s own CBT library):\n${notes.join('\n')}\nIf you use a note, mention its number like [1]. If the notes do not answer the question, answer from general CBT knowledge or say you are not sure.`
    : system;
  const msg = clip(user, 1500);
  let room = budget - sys.length - msg.length;
  const kept = [];
  for (let i = history.length - 1; i >= 0 && room > 0; i--) {
    const h = history[i];
    if (!h || !['user', 'assistant'].includes(h.role) || !h.content) continue;
    const c = clip(h.content, 900);
    if (c.length > room) break;
    kept.unshift({ role: h.role, content: c });
    room -= c.length;
  }
  // A conversation must start with the person, not the assistant.
  while (kept.length && kept[0].role !== 'user') kept.shift();
  return [{ role: 'system', content: sys }, ...kept, { role: 'user', content: msg }];
}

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
 * Stream a reply. onToken(fullTextSoFar) is called as words arrive. Returns the final, cleaned text.
 * Call stop() to end early.
 */
export async function generate(messages, { onToken, temperature = 0.6, maxTokens = 380 } = {}) {
  if (!engine) throw new Error('The AI is not running.');
  const req = { messages, stream: true, temperature, top_p: 0.9, max_tokens: maxTokens, frequency_penalty: 0.3 };
  if (needsNoThinking(loaded)) req.extra_body = { enable_thinking: false };
  const chunks = await engine.chat.completions.create(req);
  let text = '';
  for await (const c of chunks) {
    const d = c?.choices?.[0]?.delta?.content || '';
    if (!d) continue;
    text += d;
    onToken?.(postProcess(text));
  }
  return postProcess(text);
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

/** Remove every downloaded model (used by "Delete everything"). Does not need the AI library. */
export async function removeAllModels() {
  await unload();
  try {
    if (typeof caches === 'undefined') return;
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('webllm/')).map((k) => caches.delete(k)));
  } catch { /* storage blocked */ }
}
