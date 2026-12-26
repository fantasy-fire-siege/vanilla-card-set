/**
 * The book cannot drift from the game: the keyword page of
 * docs/table-rules.html (between the keywords markers) must name EXACTLY
 * the engine's keywords and answers — the same list ffs-rules plays.
 * Re-run `npx tsx scripts/sync-table-rules.mjs` in the game repository
 * when it changes, then `npm run render:book` here.
 */
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIEGE_KEYWORD_RULES, SIEGE_ANSWER_RULES } from 'ffs-rules';

const html = readFileSync(new URL('../docs/table-rules.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('<!-- keywords:start -->'), html.indexOf('<!-- keywords:end -->'));
const names = [...block.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1].toLowerCase());

const engine = [...Object.keys(SIEGE_KEYWORD_RULES), ...Object.keys(SIEGE_ANSWER_RULES)];
const missing = engine.filter((k) => !names.includes(k));
const extra = names.filter((k) => !engine.includes(k));

test('the book names every keyword and answer, and nothing else', () => {
  assert.deepEqual({ missing, extra }, { missing: [], extra: [] });
});

test('each of them carries a rule', () => {
  for (const name of names) {
    const line = block.match(new RegExp(`<b>${name.charAt(0).toUpperCase()}${name.slice(1)}</b> — [^<]`));
    assert.ok(line, `${name} has no rule on the page`);
  }
});
