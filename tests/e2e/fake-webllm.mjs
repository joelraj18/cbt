// A stand-in for WebLLM, served in place of the vendored library during the browser tests. It reports
// download progress and streams a scripted reply, so the companion's AI mode (start-up, streaming, notes,
// stop, and falling back when the graphics chip fails) can be checked without a GPU or a model download.
// Set window.__fakeLLM to 'slow' (time to press Stop) or 'crash' (the device is lost mid-reply).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REPLY = ['That sounds ', 'really draining. ', '**One thing to try** ', 'is a short wind-down routine [1].', '\n\n- Pick a set time to stop', '\n- Notice the thought, and come back to it later [2]'];

export class WebWorkerMLCEngineHandler { onmessage() {} }
export const prebuiltAppConfig = { model_list: [] };
export async function deleteModelWasmInCache() {}

export async function CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback } = {}) {
  const steps = [[0, 'Start to fetch params'], [0.5, 'Fetching param cache[1/2]: 150MB fetched. 50% completed'], [1, 'Fetching param cache[2/2]: 300MB fetched. 100% completed'],
    [1, 'Loading model from cache[2/2]: 300MB loaded. 100% completed'], [1, 'Loading GPU shader modules[4/4]: 100% completed'], [1, 'Finish loading on WebGPU - fake']];
  for (const [progress, text] of steps) { initProgressCallback?.({ progress, text, timeElapsed: 0 }); await sleep(150); }
  let stopped = false;
  const engine = {
    modelId, requests: [], unloaded: false,
    setInitProgressCallback() {},
    async reload(id) { engine.modelId = id; },
    async unload() { engine.unloaded = true; },
    interruptGenerate() { stopped = true; },
    chat: { completions: { async create(req) {
      engine.requests.push(req);
      stopped = false;
      const mode = globalThis.__fakeLLM || 'ok';
      return (async function* stream() {
        for (const [i, w] of REPLY.entries()) {
          await sleep(mode === 'slow' ? 450 : 50);
          if (stopped) return;
          if (mode === 'crash' && i === 2) throw new Error('Device was lost. This can happen due to insufficient memory or other GPU constraints.');
          yield { choices: [{ delta: { content: w } }] };
        }
      })();
    } } },
  };
  globalThis.__engine = engine;
  return engine;
}
