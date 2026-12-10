import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newChat, reply, parseFeelings, parseRating, crisisReply } from '../public/js/lib/chat.js';
import { retrieve, sitePassages, chunkPages, libraryEngine, lead } from '../public/js/lib/knowledge.js';
import { RESOURCES, MODELS, SYSTEM_PROMPT, STARTERS } from '../public/js/data/chat.js';
import { EXERCISE_BY_ID } from '../public/js/data/exercises/index.js';
import { THINKING_TRAPS } from '../public/js/data/learn.js';

const ctx = { retrieve: (q) => retrieve(q) };
const say = (state, text) => reply(state, text, ctx);
const texts = (r) => r.parts.filter((p) => p.type === 'text').map((p) => p.text).join(' ');
const kinds = (r) => r.parts.map((p) => p.type);
const sends = (r) => r.parts.filter((p) => p.type === 'chips').flatMap((p) => p.items.map((i) => i.send || i.href));

test('feelings and ratings are read from everyday answers', () => {
  assert.deepEqual(parseFeelings('anxious 80 and sad 50'), [{ name: 'Anxious', v: 80 }, { name: 'Sad', v: 50 }]);
  assert.deepEqual(parseFeelings('I felt anxious, like 8 out of 10'), [{ name: 'Anxious', v: 80 }]);
  assert.deepEqual(parseFeelings('70 scared'), [{ name: 'Scared', v: 70 }]);
  assert.deepEqual(parseFeelings('nervous 60%, worried'), [{ name: 'Anxious', v: 60 }]);
  assert.deepEqual(parseFeelings('guilty'), [{ name: 'Guilty', v: null }]);
  assert.deepEqual(parseFeelings('no idea'), []);
  assert.equal(parseRating('about 40'), 40);
  assert.equal(parseRating('4/10'), 40);
  assert.equal(parseRating('4'), 40);
  assert.equal(parseRating('40%'), 40);
  assert.equal(parseRating('250'), 100);
  assert.equal(parseRating('none'), null);
});

test('safety comes first: crisis words get crisis help, even in the middle of an exercise', () => {
  const s = newChat();
  say(s, 'Help me with a thought');
  assert.ok(s.flow, 'a thought record started');
  const r = say(s, 'honestly I want to die');
  assert.equal(r.crisis, true);
  assert.ok(kinds(r).includes('crisis'));
  assert.equal(s.flow, null, 'the exercise stops');
  assert.ok(sends(r).includes('#/help'));
  for (const p of crisisReply()) if (p.type === 'chips') for (const i of p.items) assert.ok(i.href.startsWith('#/'), 'crisis links stay inside the site');
  assert.ok(!say(newChat(), 'I killed it at work today').crisis, 'everyday phrases are not flagged');
});

test('greetings, thanks and the menu', () => {
  const hi = say(newChat(), 'hi');
  assert.ok(kinds(hi).includes('chips'));
  assert.match(texts(hi), /how are you feeling/i);
  assert.ok(say(newChat(), 'thanks!').parts.length >= 1);
  const menu = say(newChat(), 'menu');
  assert.ok(sends(menu).includes('Help me with a thought'));
  assert.equal(say(newChat(), '   ').parts.length, 0);
});

test('a guided thought record runs from start to finish and is ready to save', () => {
  const s = newChat();
  assert.match(texts(say(s, 'Help me with a thought')), /what was happening/i);
  assert.match(texts(say(s, 'At work, my boss didn’t reply to my email')), /what went through your mind/i);
  assert.match(texts(say(s, 'She must think I’m useless')), /0 to 100/);
  assert.match(texts(say(s, 'anxious 80, ashamed 60')), /Anxious 80, Ashamed 60/);
  const against = say(s, 'She didn’t reply yesterday either');
  assert.ok(kinds(against).includes('traps'), 'traps in the thought are pointed out');
  assert.match(texts(say(s, 'She replied quickly last week and praised my work')), /balanced thought/i);
  assert.match(texts(say(s, 'She is probably busy, and she has praised my work before')), /How anxious do you feel now/);
  const end = say(s, '40');
  assert.equal(s.flow, null);
  assert.ok(end.save, 'a summary with save data');
  assert.equal(end.save.exercise, 'thought-record');
  assert.ok(EXERCISE_BY_ID[end.save.exercise]);
  const d = end.save.data;
  assert.equal(d.situation, 'At work, my boss didn’t reply to my email');
  assert.equal(d.hot, 'She must think I’m useless');
  assert.deepEqual(d.emotions, [{ name: 'Anxious', v: 80 }, { name: 'Ashamed', v: 60 }]);
  assert.ok(d.traps.includes('mind-reading'));
  assert.equal(d.after, 40);
  assert.equal(d.source, 'chat');
  assert.match(texts(end), /From 80 to 40/);
  // every field the saved record uses exists in the real thought-record form
  const ids = new Set(EXERCISE_BY_ID['thought-record'].form.steps.flatMap((st) => st.fields.map((f) => f.id)));
  for (const k of Object.keys(d)) if (k !== 'source') assert.ok(ids.has(k), `${k} is a thought-record field`);
});

test('a thought can be brought straight in, skipped answers are accepted, and “stop” ends an exercise', () => {
  const s = newChat();
  assert.match(texts(say(s, 'Help me with this thought: Nobody ever listens to me')), /Nobody ever listens to me/);
  assert.match(texts(say(s, 'In a meeting')), /0 to 100/, 'goes straight to feelings because the thought is known');
  assert.match(texts(say(s, 'not sure')), /my guess/);
  say(s, 'skip');
  say(s, 'My friend texted me back today');
  say(s, 'Some people don’t listen, and some do.');
  const end = say(s, 'skip');
  assert.equal(s.flow, null);
  assert.equal(end.save.data.after, null);
  const t = newChat();
  say(t, 'I keep worrying');
  assert.ok(t.flow);
  assert.match(texts(say(t, 'stop')), /stop there/);
  assert.equal(t.flow, null);
});

test('worry tree: both branches', () => {
  const a = newChat();
  const r1 = say(a, 'I keep worrying that I will fail my exam');
  assert.match(texts(r1), /I will fail my exam/);
  assert.ok(sends(r1).includes('Yes'));
  assert.match(texts(say(a, 'yes')), /small step/);
  const done = say(a, 'Revise chapter 3 on Tuesday evening');
  assert.match(texts(done), /Your plan: Revise chapter 3/);
  assert.equal(a.flow, null);
  const b = newChat();
  say(b, 'I am so worried');
  say(b, 'That my parents will get ill');
  const no = say(b, 'no');
  assert.match(texts(no), /can’t solve right now/);
  assert.ok(kinds(no).includes('lines') && kinds(no).includes('links'));
  assert.equal(b.flow, null);
});

test('small steps (behavioural activation) and self-kindness', () => {
  const s = newChat();
  const r = say(s, 'I can’t get started on anything');
  assert.ok(sends(r).includes('very little energy'));
  const pick = say(s, 'very little energy');
  assert.ok(pick.parts.some((p) => p.type === 'chips' && p.items.length >= 3));
  say(s, 'Open the curtains');
  const done = say(s, 'Right now');
  assert.match(texts(done), /Your plan: Open the curtains — right now/);
  const k = newChat();
  assert.match(texts(say(k, 'I’m being really hard on myself')), /criticising yourself/);
  assert.match(texts(say(k, 'I’m such an idiot for forgetting')), /harsh label/);
  say(k, 'Everyone forgets things sometimes');
  const end = say(k, 'I forgot, and I can make it right');
  assert.match(texts(end), /self-compassion/);
  assert.equal(k.flow, null);
});

test('a thought with a thinking trap gets the trap named, an example, and a way to work on it', () => {
  const r = say(newChat(), 'She must think I’m useless');
  const traps = r.parts.find((p) => p.type === 'traps');
  assert.ok(traps.items.some((x) => x.id === 'mind-reading'));
  assert.ok(kinds(r).includes('example'));
  assert.ok(sends(r).some((x) => /^Help me with this thought: She must think/.test(x)));
  const lines = say(newChat(), 'Give me a line for mind reading');
  assert.ok(lines.parts.find((p) => p.type === 'lines').lines.every((l) => l.trap === 'mind-reading'));
  for (const t of THINKING_TRAPS) {
    const r2 = say(newChat(), `A line for ${t.name.toLowerCase().replace(/"/g, '')}`);
    assert.ok(r2.parts.find((p) => p.type === 'lines').lines.every((l) => l.trap === t.id), t.id);
  }
});

test('questions are answered from the guide, with the source shown', () => {
  const r = say(newChat(), 'What is CBT?');
  const src = r.parts.find((p) => p.type === 'source');
  assert.ok(src && src.url.startsWith('#/'));
  assert.ok(texts(r).length > 40);
  const none = say(newChat(), 'What is the capital of Peru?');
  assert.ok(!none.parts.some((p) => p.type === 'source'));
  const feel = say(newChat(), 'I feel so low and tired all the time');
  assert.ok(feel.parts.some((p) => p.type === 'links'));
  assert.ok(sends(feel).includes('Help me with a thought'));
});

test('knowledge: site passages, PDF chunks and retrieval', () => {
  const site = sitePassages();
  assert.ok(site.length > 100);
  for (const p of site) assert.ok(p.title && p.url.startsWith('#/') && p.text.length > 20, p.id);
  const chunks = chunkPages(['First page. ' + 'Calm breathing slows the body down. '.repeat(40), 'Second page about sleep.'], 400);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((c) => c.text.length <= 460 && c.page >= 1));
  assert.equal(chunks.at(-1).page, 2);
  const lib = [{ id: 'b1', name: 'My workbook.pdf', chunks: [{ page: 4, text: 'The zebra technique: imagine your worry as a striped zebra and let it walk past.' }] }];
  const found = retrieve('zebra technique for worry', { library: libraryEngine(lib) });
  assert.equal(found[0].library, true);
  assert.match(found[0].source, /My workbook\.pdf/);
  assert.match(found[0].source, /4/);
  assert.equal(retrieve('qqqq zzzz').length, 0);
  assert.ok(lead('One. Two three. Four five six.', 12).length <= 13);
});

test('chat data: workbooks link to their publishers, models and prompt are sensible', () => {
  assert.ok(RESOURCES.length >= 5);
  assert.ok(RESOURCES.flatMap((g) => g.items).length >= 10, 'at least ten named workbooks and guides');
  for (const g of RESOURCES) {
    assert.ok(g.id && g.org && g.about, g.id);
    for (const u of [g.url, ...g.items.map((i) => i[2])]) assert.match(u, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//, u);
    for (const [title, topic] of g.items) assert.ok(title && topic, g.id);
  }
  assert.equal(MODELS.filter((m) => m.recommended).length, 1);
  for (const m of MODELS) assert.match(m.model, /-MLC$/);
  assert.match(SYSTEM_PROMPT, /not a therapist/i);
  assert.match(SYSTEM_PROMPT, /crisis|emergency/i);
  assert.ok(STARTERS.length >= 4);
});

test('AI prompt helpers: notes, history budget, cleaning and model choice', async () => {
  const { buildMessages, postProcess, citedNotes, pickModel, needsNoThinking, describeProgress } = await import('../public/js/lib/llm.js');
  const passages = [{ title: 'Worry time', source: 'Exercises', text: 'Set aside 15 minutes a day for worries.' }, { title: 'My workbook, page 3', source: 'My workbook, page 3', text: 'Postpone worry until later.' }];
  const history = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `message ${i} `.repeat(30) }));
  const msgs = buildMessages({ user: 'How do I stop worrying at night?', history, passages, budget: 6000 });
  assert.equal(msgs[0].role, 'system');
  assert.match(msgs[0].content, /\[1\] Worry time \(Exercises\)/);
  assert.match(msgs[0].content, /\[2\] My workbook, page 3/);
  assert.equal(msgs.at(-1).content, 'How do I stop worrying at night?');
  assert.equal(msgs[1].role, 'user', 'the kept conversation starts with the person');
  assert.ok(JSON.stringify(msgs).length < 6000 + 1500, 'stays within the budget');
  assert.ok(msgs.length < history.length, 'older history is dropped first');
  assert.match(msgs.at(-2).content, /message 39/, 'the most recent history is kept');
  assert.equal(buildMessages({ user: 'hi' }).length, 2);
  assert.equal(postProcess('<think>hmm, let me see</think>\n\nAssistant: Hello there.\n\n\n\nBye'), 'Hello there.\n\nBye');
  assert.equal(postProcess('<think>still thinking'), '');
  assert.deepEqual(citedNotes('See [2] and [1], and [2] again, not [7].', 3), [2, 1]);
  assert.equal(pickModel('small', { f16: true }).modelId, 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
  assert.equal(pickModel('small', { f16: false }).modelId, 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC');
  assert.equal(pickModel('nonsense').id, 'balanced');
  assert.ok(needsNoThinking('Qwen3-1.7B-q4f16_1-MLC') && !needsNoThinking('Qwen2.5-0.5B-Instruct-q4f16_1-MLC'));
  assert.match(describeProgress({ text: 'Fetching param cache[3/40]: 312MB fetched. 30% completed', progress: 0.3 }).text, /312 MB/);
  assert.equal(describeProgress({ progress: 1, text: 'Finish loading' }).text, 'Ready');
});

// A small in-memory Cache API (the real one returns a fresh Response on every match).
function fakeCaches() {
  const stores = new Map();
  const url = (u) => (typeof u === 'string' ? u : u.url);
  const store = () => {
    const m = new Map();
    return { m, keys: async () => [...m.keys()].map((u) => new Request(u)), match: async (u) => (m.has(url(u)) ? new Response(m.get(url(u))) : undefined),
      put: async (u, r) => { m.set(url(u), await r.text()); }, delete: async (u) => m.delete(url(u)) };
  };
  return { stores, has: async (n) => stores.has(n), open: async (n) => { if (!stores.has(n)) stores.set(n, store()); return stores.get(n); },
    keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n) };
}

test('AI download check follows WebLLM’s cache, and delete clears only that model', async () => {
  const { downloadState, isDownloaded, removeModel } = await import('../public/js/lib/llm.js');
  const { prebuiltAppConfig, TENSOR_CACHE_MANIFEST_FILENAME } = await import('../public/vendor/web-llm/0.2.89/index.js');
  assert.equal(TENSOR_CACHE_MANIFEST_FILENAME, 'tensor-cache.json', 'the manifest our check reads (renamed from ndarray-cache.json in 0.2.8x)');
  const base = (m) => `https://huggingface.co/mlc-ai/${m}/resolve/main/`;
  for (const m of MODELS.flatMap((x) => [x.model, x.fallback])) {
    assert.equal(prebuiltAppConfig.model_list.find((r) => r.model_id === m)?.model, `https://huggingface.co/mlc-ai/${m}`, `${m} downloads from the address the check reads`);
  }
  const saved = globalThis.caches;
  const fake = fakeCaches();
  globalThis.caches = fake;
  try {
    const id = 'Qwen3-1.7B-q4f16_1-MLC', other = 'Qwen3-4B-q4f16_1-MLC';
    const put = async (name, u, body = 'x') => (await caches.open(name)).put(u, new Response(body));
    assert.equal(await downloadState(id), 'none');
    assert.equal(fake.stores.size, 0, 'checking never creates a cache');
    await put('webllm/model', base(id) + 'tokenizer.json');
    assert.equal(await downloadState(id), 'partial', 'stopped before the weights');
    await put('webllm/model', base(id) + 'tensor-cache.json', JSON.stringify({ records: [{ dataPath: 'params_shard_0.bin' }, { dataPath: 'params_shard_1.bin' }] }));
    await put('webllm/model', base(id) + 'params_shard_0.bin');
    assert.equal(await downloadState(id), 'partial', 'stopped half-way through the weights');
    await put('webllm/model', base(id) + 'params_shard_1.bin');
    assert.equal(await downloadState(id), 'complete');
    assert.equal(await isDownloaded(id), true);
    await put('webllm/config', base(id) + 'mlc-chat-config.json', '{}');
    await put('webllm/wasm', prebuiltAppConfig.model_list.find((r) => r.model_id === id).model_lib, 'wasm');
    await put('webllm/model', base(other) + 'tokenizer.json');
    await removeModel(id);
    assert.equal(await downloadState(id), 'none');
    assert.deepEqual([...fake.stores.values()].flatMap((c) => [...c.m.keys()]), [base(other) + 'tokenizer.json'], 'all of that model goes; other models stay');
  } finally {
    if (saved === undefined) delete globalThis.caches; else globalThis.caches = saved;
  }
});

test('AI routing: safety, exercises and buttons stay with the guide', async () => {
  const { intentOf, suggestionsFor } = await import('../public/js/lib/chat.js');
  const s = newChat();
  assert.equal(intentOf(s, 'I want to end my life'), 'crisis');
  assert.equal(intentOf(s, 'Help me with a thought'), 'guide');
  assert.equal(intentOf(s, 'Breathe with me'), 'guide');
  assert.equal(intentOf(s, 'I’m having a panic attack'), 'guide');
  for (const st of STARTERS) assert.equal(intentOf(s, st.send), 'guide', st.send);
  assert.equal(intentOf(s, 'Why do I feel tired after work every day?'), 'open');
  say(s, 'I keep worrying');
  assert.equal(intentOf(s, 'my exam'), 'flow');
  assert.equal(intentOf(s, 'I want to die'), 'crisis', 'crisis beats an exercise in progress');
  assert.ok(suggestionsFor('I always mess everything up').some((c) => /^Help me with this thought:/.test(c.send)));
  assert.ok(suggestionsFor('I keep overthinking everything').some((c) => c.send === 'I keep worrying'));
  assert.deepEqual(suggestionsFor('The weather is nice'), []);
});

test('PDF text: items joined into readable page text', async () => {
  const { itemsToText } = await import('../public/js/lib/pdf.js');
  const items = [{ str: 'Thinking', hasEOL: false }, { str: 'traps are', hasEOL: true }, { str: 'common in self-', hasEOL: true }, { str: 'help books.', hasEOL: true }, { str: '', hasEOL: true }, { str: '', hasEOL: true }, { str: 'Page 2 text', hasEOL: false }];
  const t = itemsToText(items);
  assert.match(t, /^Thinking traps are\n/);
  assert.match(t, /self-help books\./);
  assert.ok(!/\n{3,}/.test(t));
  assert.equal(itemsToText([]), '');
});

test('backups keep companion settings but never the chat or the library', async () => {
  const { sanitizeBackup } = await import('../public/js/lib/sanitize.js');
  const { LOCAL_ONLY_KV } = await import('../public/js/core/store.js');
  assert.ok(LOCAL_ONLY_KV.has('chat') && LOCAL_ONLY_KV.has('library'));
  const { data } = sanitizeBackup({ app: 'cbt-toolkit', format: 1, records: [], kv: [
    { key: 'chat-settings', value: { ai: true, choice: 'best', extra: '<script>' } },
    { key: 'chat', value: { messages: [{ who: 'me', text: 'hi' }] } },
    { key: 'library', value: { docs: [] } },
  ] });
  assert.deepEqual(data.kv, [{ key: 'chat-settings', value: { ai: true, choice: 'best' } }]);
  const bad = sanitizeBackup({ app: 'cbt-toolkit', format: 1, records: [], kv: [{ key: 'chat-settings', value: { ai: 'yes', choice: 'huge' } }] });
  assert.deepEqual(bad.data.kv[0].value, { ai: false, choice: 'balanced' });
});
