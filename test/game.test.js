import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { Game, newProfile } from '../public/shared/game.js';
import { MOBS, questAt, CLASSES } from '../public/shared/rules.js';
import { NPCS, blocked, N } from '../public/shared/world.js';
import { startServer } from '../server.js';

const setup = (cls = 'warrior', embers = 0) => {
  const log = [], g = new Game(), p = g.join(newProfile('Ada', cls, embers), m => log.push(m));
  return { g, p, log };
};
const goto = (p, o) => { p.x = o.x; p.y = o.y; };

test('spawn points, NPCs and the boss are reachable', () => {
  const { g, p } = setup();
  assert.ok(!blocked(g.world, p.x, p.y));
  for (const o of [...NPCS, ...g.mobs.values()]) assert.ok(g.world.reach[Math.floor(o.y) * N + Math.floor(o.x)], o.kind || o.id);
});

test('nothing dangerous lives within reach of the beginner meadow', () => {
  for (let i = 0; i < 20; i++) {
    const all = [...setup().g.mobs.values()], slimes = all.filter(m => m.kind === 'slime');
    for (const m of all) if (m.kind !== 'slime') for (const s of slimes)
      assert.ok(Math.hypot(m.home.x - s.home.x, m.home.y - s.home.y) > MOBS[m.kind].aggro + 2, `${m.kind} too close`);
  }
});

test('a client cannot choose its speed', () => {
  const { g, p } = setup(); const x = p.x;
  g.handle(p.id, { t: 'move', x: 9999, y: 0 }); g.tick(.1);
  assert.ok(p.x - x < .5);
  g.handle(p.id, { t: 'move', x: NaN, y: 'a' }); g.tick(.1);
  assert.ok(Number.isFinite(p.x));
});

for (const cls of Object.keys(CLASSES)) test(`${cls} can finish the first quest at level 1`, () => {
  const { g, p } = setup(cls);
  goto(p, NPCS[0]); g.handle(p.id, { t: 'quest' });
  assert.ok(p.quest.on);
  for (const m of [...g.mobs.values()].filter(m => m.kind === 'slime').slice(0, 5)) {
    p.hp = 9999; goto(p, m); g.handle(p.id, { t: 'target', id: m.id });
    for (let i = 0; i < 300 && !m.dead; i++) g.tick(.066);
    assert.ok(m.dead); assert.ok(!p.dead);
  }
  assert.equal(p.quest.n, questAt(0).n);
  goto(p, NPCS[0]); g.handle(p.id, { t: 'quest' });
  assert.equal(p.quest.i, 1); assert.ok(p.lvl >= 2);
});

test('everyone who helps with a kill gets credit', () => {
  const { g, p } = setup(), b = g.join(newProfile('Bo', 'mage'), () => {});
  const m = [...g.mobs.values()].find(m => m.kind === 'wolf');
  goto(p, m); goto(b, m);
  g.hurtMob(p, m, 5); g.hurtMob(b, m, 9999);
  assert.equal(p.xp > 0 || p.lvl > 1, true); assert.equal(b.xp > 0 || b.lvl > 1, true);
});

test('dying sends you back to town', () => {
  const { g, p } = setup(), m = [...g.mobs.values()].find(m => m.kind === 'dragon');
  goto(p, m); g.hurtPlayer(p, m, 99999); assert.ok(p.dead);
  for (let i = 0; i < 80; i++) g.tick(.066);
  assert.ok(!p.dead); assert.ok(Math.hypot(p.x - 60, p.y - 60) < 6);
});

test('cosmetics cost embers once, cannot be overspent, and never change stats', () => {
  const { g, p } = setup('mage', 200); const before = g.me(p);
  g.handle(p.id, { t: 'cosmetic', id: 'fox' }); assert.deepEqual(p.owned, []);
  g.handle(p.id, { t: 'cosmetic', id: 'heather' }); assert.equal(p.embers, 50);
  g.handle(p.id, { t: 'cosmetic', id: 'heather' }); assert.equal(p.embers, 50);
  g.handle(p.id, { t: 'cosmetic', id: 'constructor' });
  for (const k of ['dmg', 'def', 'maxhp', 'maxmp']) assert.equal(g.me(p)[k], before[k]);
});

test('shop needs you to be at the trader and to have gold', () => {
  const { g, p } = setup(); p.x = 60.5; p.y = 70;
  g.handle(p.id, { t: 'buyPotion' }); assert.equal(p.pot, 3);
  goto(p, NPCS[1]); g.handle(p.id, { t: 'buyPotion' }); g.handle(p.id, { t: 'buyPotion' });
  assert.equal(p.pot, 4); assert.equal(p.gold, 8);
});

function client(port, join) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), seen = [], waits = [];
  ws.on('open', () => ws.send(JSON.stringify({ t: 'join', ...join })));
  ws.on('message', d => { const m = JSON.parse(d); seen.push(m); for (const w of [...waits]) if (w.f(m)) { waits.splice(waits.indexOf(w), 1); w.ok(m); } });
  return { ws, send: o => ws.send(JSON.stringify(o)),
    wait: f => { const m = seen.find(f); return m ? Promise.resolve(m) : new Promise((ok, no) => { waits.push({ f, ok }); setTimeout(() => no(new Error('timed out')), 4000).unref(); }); },
    close: () => new Promise(r => { ws.on('close', r); ws.close(); }) };
}

test('online: players meet, chat, save, return, and payments credit exactly once', async () => {
  const s = await startServer({ port: 0, db: ':memory:' });
  try {
    const a = client(s.port, { name: 'Ada', cls: 'mage' }), hi = await a.wait(m => m.t === 'welcome');
    const b = client(s.port, { name: 'Bo', cls: 'ranger' }); await b.wait(m => m.t === 'welcome');
    await a.wait(m => m.t === 'snap' && m.players.some(p => p[6] === 'Bo'));
    b.send({ t: 'chat', m: 'hello' }); assert.equal((await a.wait(m => m.e === 'chat')).from, 'Bo');
    const c = client(s.port, { name: 'ADA', cls: 'mage' }); assert.match((await c.wait(m => m.t === 'refused')).m, /taken/);

    assert.equal(s.credit(1, 500, 'pay_1'), true); assert.equal(s.credit(1, 500, 'pay_1'), false);
    await a.wait(m => m.t === 'me' && m.embers === 500);
    a.send({ t: 'cosmetic', id: 'fox' }); await a.wait(m => m.t === 'me' && m.owned.includes('fox'));
    await a.close();
    assert.equal(s.credit(1, 100, 'pay_2'), true); // while offline
    const again = client(s.port, { token: hi.token }), me = await again.wait(m => m.t === 'me');
    assert.equal(me.name, 'Ada'); assert.equal(me.embers, 100); assert.deepEqual(me.owned, ['fox']);
    const twin = client(s.port, { token: hi.token }); await twin.wait(m => m.t === 'welcome');
    await again.wait(m => m.t === 'refused'); assert.equal(s.game.players.size, 2);
    assert.equal((await fetch(`http://localhost:${s.port}/..%2fserver.js`)).status, 404);
  } finally { await s.close(); }
});
