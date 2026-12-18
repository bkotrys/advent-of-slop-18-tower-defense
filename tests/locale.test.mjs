import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { messages, savedLanguage, translator } from '../src/locale.ts';
import { arms, heroes } from '../src/battle.ts';

test('Polish is the default even when storage is blocked or invalid', () => {
  for (const value of [null, '', 'de', 'pl'])
    assert.equal(
      savedLanguage(() => value),
      'pl',
    );
  assert.equal(
    savedLanguage(() => {
      throw new Error('Storage disabled');
    }),
    'pl',
  );
  assert.equal(
    savedLanguage(() => 'en'),
    'en',
  );
});

test('All labels, toolbar hints, tower offers and commander orders have both translations', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const keys = Array.from(html.matchAll(/data-(?:i18n|title|label)="([^"]+)"/g), (m) => m[1]);
  assert.match(html, /<html lang="pl">/);
  assert.ok(keys.includes('play'));
  for (const arm of arms) keys.push(arm.type, arm.type + 'Tip');
  for (const hero of heroes) keys.push(hero.name + 'Title', hero.name + 'Power', hero.name + 'Desc');
  for (const key of keys) assert.ok(Object.hasOwn(messages, key), key);
  const pl = translator('pl'),
    en = translator('en');
  for (const key of Object.keys(messages)) {
    assert.ok(pl(key).trim() && en(key).trim(), key);
    assert.notEqual(pl(key), en(key), key);
  }
  assert.equal(pl('title'), 'Obrona Rohanu');
  assert.equal(en('title'), 'Defend Rohan');
});
