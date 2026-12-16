// A stand-in for WebLLM, served in place of the vendored library during the browser tests. It reports
// download progress and streams a scripted reply, so the companion's AI mode (start-up, streaming, notes,
// stop, and falling back when the graphics chip fails) can be checked without a GPU or a model download.
// Set window.__fakeLLM to 'slow' (time to press Stop, and a slow speed report) or 'crash' (the device is lost
// mid-reply), and window.__fakeLLMWindow to a number of characters to refuse longer prompts the way WebLLM
// refuses one too long for the model's context window.
//
// Like WebLLM 0.2.89 it:
//  - streams an empty "<think>" block first when thinking is switched off (Qwen3), and getMessage() returns
//    the whole reply as the model holds it, think block included;
//  - ends with a finish_reason ('stop', or 'abort' after Stop) and, when asked, a usage report with speeds;
//  - saves the "downloaded" model in Cache Storage where WebLLM keeps it (a manifest with sizes and the weight
//    files; 300 MB by the manifest, a few bytes really), so the space list can show and free it;
//  - can carry on from its memory only when a request repeats the last chat exactly (everything but the new
//    message is the previous request plus the reply it gave, word for word) and the last reply finished
//    normally. engine.reuse records, for each request, whether it could.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REPLY = ['That sounds ', 'really draining. ', '**One thing to try** ', 'is a short wind-down routine [1].', '\n\n- Pick a set time to stop', '\n- Notice the thought, and come back to it later [2]'];
const THINK = '<think>\n\n</think>\n\n';

export class WebWorkerMLCEngineHandler { onmessage() {} }
export const prebuiltAppConfig = { model_list: [] };
export async function deleteModelWasmInCache() {}

const same = (a, b) => a.length === b.length && a.every((m, i) => m.role === b[i].role && m.content === b[i].content);

export async function CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback } = {}) {
  const steps = [[0, 'Start to fetch params'], [0.5, 'Fetching param cache[1/2]: 150MB fetched. 50% completed'], [1, 'Fetching param cache[2/2]: 300MB fetched. 100% completed'],
    [1, 'Loading model from cache[2/2]: 300MB loaded. 100% completed'], [1, 'Loading GPU shader modules[4/4]: 100% completed'], [1, 'Finish loading on WebGPU - fake']];
  for (const [progress, text] of steps) { initProgressCallback?.({ progress, text, timeElapsed: 0 }); await sleep(150); }
  if (typeof caches !== 'undefined') {
    const base = `https://huggingface.co/mlc-ai/${modelId}/resolve/main/`, c = await caches.open('webllm/model');
    const records = [0, 1].map((i) => ({ dataPath: `params_shard_${i}.bin`, nbytes: 150 * 1048576 }));
    await c.put(base + 'tensor-cache.json', new Response(JSON.stringify({ records })));
    for (const r of records) await c.put(base + r.dataPath, new Response('x'));
  }
  let stopped = false, said = '', last = null;
  const engine = {
    modelId, requests: [], reuse: [], unloaded: false,
    setInitProgressCallback() {},
    async reload(id) { engine.modelId = id; last = null; },
    async unload() { engine.unloaded = true; last = null; },
    interruptGenerate() { stopped = true; },
    async getMessage() { return said; },
    chat: { completions: { async create(req) {
      engine.requests.push(req);
      const reused = !!last && last.finish === 'stop' && same(req.messages.slice(0, -1), [...last.messages, { role: 'assistant', content: last.said }]);
      engine.reuse.push(reused);
      stopped = false; said = '';
      const mode = globalThis.__fakeLLM || 'ok';
      const think = req.extra_body?.enable_thinking === false ? THINK : '';
      const usage = (n) => ({ prompt_tokens: reused ? 60 : 900, completion_tokens: n, total_tokens: n + 900,
        extra: mode === 'slow' ? { time_to_first_token_s: 14.2, decode_tokens_per_s: 3.1, prefill_tokens_per_s: 60 } : { time_to_first_token_s: 0.8, decode_tokens_per_s: 24, prefill_tokens_per_s: 900 } });
      const end = (finish, n) => {
        last = { messages: req.messages, said, finish };
        const out = [{ choices: [{ index: 0, delta: { content: '' }, finish_reason: finish }] }];
        if (req.stream_options?.include_usage) out.push({ choices: [], usage: usage(n) });
        return out;
      };
      const size = req.messages.reduce((n, m) => n + m.content.length, 0), limit = globalThis.__fakeLLMWindow || 0;
      return (async function* stream() {
        if (limit && size > limit) { last = null; throw new Error(`ContextWindowSizeExceededError: Prompt tokens exceed context window size: number of prompt tokens: ${Math.round(size / 3)}; context window size: 4096`); }
        for (const [i, w] of REPLY.entries()) {
          await sleep(mode === 'slow' ? 450 : 50);
          if (stopped) { yield* end('abort', i); return; }
          if (mode === 'crash' && i === 2) { last = null; throw new Error('Device was lost. This can happen due to insufficient memory or other GPU constraints.'); }
          const piece = (i === 0 ? think : '') + w;
          said += piece;
          yield { choices: [{ index: 0, delta: { content: piece } }] };
        }
        yield* end('stop', REPLY.length);
      })();
    } } },
  };
  globalThis.__engine = engine;
  return engine;
}
