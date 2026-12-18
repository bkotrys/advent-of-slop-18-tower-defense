import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Battle,
  arms,
  breachTime,
  damage,
  price,
  radius,
  refund,
  supplyTime,
  supplyCost,
  tick,
} from '../src/battle.ts';

function advance(game, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / tick) && !game.lost; i++) {
    game.step();
    for (const event of game.events) events.push(event.name);
    game.events.length = 0;
  }
  return events;
}

function garrison() {
  const game = new Battle();
  game.gold = 10000;
  for (let i = 0; i < game.towers.length; i++) {
    game.build(i, i % 3);
    game.improve(i);
    game.improve(i);
  }
  return game;
}

test('Building, upgrades and resale cannot create free gold', () => {
  const g = new Battle();
  const start = g.gold;
  assert.ok(g.build(2, 1));
  assert.ok(!g.build(2, 1));
  const tower = g.towers[2];
  const before = damage(tower),
    range = radius(tower),
    fee = price(tower);
  assert.ok(g.improve(2));
  assert.equal(g.gold, start - arms[1].price - fee);
  assert.ok(damage(tower) > before && radius(tower) > range);
  assert.ok(!g.improve(2));
  g.step();
  const remaining = g.gold;
  assert.ok(g.sell(2));
  assert.ok(!g.sell(2));
  assert.equal(g.gold, remaining + refund(tower));
  assert.ok(g.gold < start);
});

test('Changing the entire plan before the signal costs nothing', () => {
  const g = new Battle(),
    start = g.gold;
  for (let i = 0; i < 8; i++) {
    assert.ok(g.build(i, 0) && g.improve(i) && g.sell(i));
  }
  assert.equal(g.gold, start);
});

test('A poorly defended gate falls before dawn and the end state freezes', () => {
  const g = new Battle();
  g.build(0, 0);
  advance(g, 100);
  assert.equal(g.gate, 0);
  assert.ok(g.lost && !g.dawn);
  const end = g.clock;
  assert.ok(end < 60 && end > 20);
  g.step();
  assert.equal(g.clock, end);
  assert.ok(!g.use(2) && !g.build(1, 1) && !g.improve(0) && !g.sell(0));
});

test('Commands respect the battle phase, cooldown, duration and gate maximum', () => {
  const g = new Battle();
  assert.ok(!g.use(3));
  g.step();
  assert.ok(!g.use(2));
  g.gate = 84;
  assert.ok(g.use(2));
  assert.equal(g.gate, 100);
  g.gate = 31;
  assert.ok(!g.use(2));
  for (const i of [0, 1, 3, 4]) {
    assert.ok(g.use(i));
    assert.ok(!g.use(i));
  }
  assert.ok(g.shots.length > 0 && g.charge === 0 && g.shield === 8 && g.boost === 9);
  advance(g, 10);
  assert.equal(g.boost, 0);
  assert.equal(g.shield, 0);
  assert.equal(g.charge, -1);
});

test('The breach opens a second front and the relief arrives exactly once at 60 seconds', () => {
  const g = garrison();
  assert.ok(advance(g, breachTime - tick).includes('warning'));
  assert.ok(!g.breachOpen);
  assert.ok(advance(g, tick).includes('break'));
  assert.ok(g.enemies.some((e) => e.alt));
  const events = advance(g, 60 - breachTime - tick);
  assert.ok(events.includes('chief'));
  assert.ok(!g.dawn);
  const gold = g.gold;
  assert.ok(advance(g, tick).includes('dawn'));
  assert.equal(g.clock, 60);
  assert.ok(g.dawn && g.charge >= 0 && g.gold >= gold + 90);
  assert.equal(g.wave, 4);
  const later = advance(g, 140);
  assert.ok(!later.includes('dawn') && later.includes('chief'));
  assert.equal(g.wave, 11);
  assert.ok(!g.lost && g.kills > 200);
});

test('Real starting budget reaches the first goal but cannot sustain an idle defense', () => {
  const g = new Battle();
  for (const [i, arm] of [
    [5, 2],
    [4, 0],
    [7, 0],
  ])
    assert.ok(g.build(i, arm));
  assert.equal(g.gold, 20);
  advance(g, 60);
  assert.ok(g.dawn && !g.lost);
  advance(g, 100);
  assert.ok(g.lost);
});

test('Pitch costs gold, requires tier III at dawn and wears off', () => {
  const g = garrison(),
    tower = g.towers[1],
    base = damage(tower);
  assert.ok(!g.supply(1));
  advance(g, 60);
  const start = g.gold;
  assert.ok(g.supply(1));
  assert.equal(g.gold, start - supplyCost);
  assert.ok(damage(tower) > base && !g.supply(1));
  advance(g, supplyTime + tick);
  assert.equal(damage(tower), base);
  assert.ok(g.supply(1));
  assert.ok(g.sell(2) && g.build(2, 1) && !g.supply(2));
});
