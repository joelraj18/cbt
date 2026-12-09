// Static checks on view templates. The html`` helper renders true/false as '' (so `${cond && html`…`}` works),
// which means a raw boolean inside an ARIA state attribute silently becomes aria-pressed="" — wrap it in String().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : []; });
const SRC = files(new URL('../public/js', import.meta.url).pathname);

test('ARIA state attributes never interpolate a raw boolean', () => {
  const bad = [];
  for (const f of SRC) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/aria-(pressed|expanded|checked|selected)="\$\{([^}]*)\}"/g)) if (!/^String\(/.test(m[2])) bad.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(bad, []);
});

test('the html helper renders String(boolean) as text', async () => {
  const { html } = await import('../public/js/core/dom.js');
  assert.equal(String(html`<b aria-pressed="${String(1 === 1)}"></b>`), '<b aria-pressed="true"></b>');
  assert.equal(String(html`<b aria-pressed="${1 === 1}"></b>`), '<b aria-pressed=""></b>');
});
