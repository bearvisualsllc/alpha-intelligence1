import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { Game, newProfile } from '../public/shared/game.js';
import { stepOf } from '../public/shared/story.js';
import { MOBS, questAt, CLASSES, need, stats, unspent, ATTR_MAX, FORM } from '../public/shared/rules.js';
import { NPCS, SITES, blocked, N } from '../public/shared/world.js';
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

for (const cls of Object.keys(CLASSES)) test(`${cls} can clear slimes for a hunt at level 1`, () => {
  const { g, p } = setup(cls); p.hunts = true; p.quest.i = 0;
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

// ---- The Drowned Bell, Act I ----
const say = (g, p, spot, choice) => { goto(p, SITES[spot]); g.handle(p.id, { t: 'story', step: stepOf(p.story)?.id, spot, choice }); };
function play(g, p, { linen = 'osk', slime = 'trail', pipe = 'mark', rope = 'linn' } = {}) {
  say(g, p, 'trader', 'take'); for (let i = 0; i < 13; i++) say(g, p, 'well');
  say(g, p, 'well', 'c'); say(g, p, linen === 'osk' ? 'trader' : 'elder', linen);
  say(g, p, 'marker', 'look'); g.tick(.066);
  const m = g.mobs.get('s' + p.id); assert.ok(m, 'the ditch slime appears');
  if (slime === 'jar') g.hurtMob(p, m, 999);
  else { for (let i = 0; i < 400 && p.story.step === 1; i++) { const k = Math.min(1, i / 60); p.x = SITES.ditch.x + (SITES.chalk.x + .9 - SITES.ditch.x) * k; p.y = SITES.ditch.y + (SITES.chalk.y - 1.2 - SITES.ditch.y) * k; g.tick(.066); } }
  assert.equal(p.story.flags.slime, slime);
  say(g, p, 'pipe', 'n'); say(g, p, 'pipe', pipe);
  say(g, p, 'race', 'go'); say(g, p, 'oak', 'oak'); say(g, p, 'ring', 'ring'); say(g, p, 'race', 'ring'); say(g, p, 'race', rope);
}

for (const [linen, slime, pipe, rope] of [['osk', 'trail', 'mark', 'linn'], ['maren', 'jar', 'plug', 'seed']])
  test(`Act I finishes with ${linen}, ${slime}, ${pipe}, ${rope} and pays the budget in the book`, () => {
    const { g, p } = setup('ranger'); const extra = slime === 'jar' ? MOBS.slime.xp : 0;
    play(g, p, { linen, slime, pipe, rope });
    let total = p.xp; for (let l = 1; l < p.lvl; l++) total += need(l);
    assert.equal(total, 600 + extra); assert.equal(p.lvl, 4); assert.equal(p.gold, 20 + 55);
    assert.deepEqual(p.story.flags, { linen, slime, pipe, rope });
    assert.ok(p.owned.includes('ferry')); assert.equal(p.look.cloak, 'ferry');
    assert.equal(p.bag.filter(i => i.slot === 'weapon' && i.rar === 1).length, 1); assert.ok(p.hunts);
    const xp = p.xp; say(g, p, 'race', rope); g.handle(p.id, { t: 'story', step: 'pull', spot: 'race', choice: rope }); assert.equal(p.xp, xp);
  });

test('story steps cannot be skipped, repeated, answered wrongly or done from afar', () => {
  const { g, p } = setup();
  g.handle(p.id, { t: 'story', step: 'pull', spot: 'race', choice: 'linn' }); assert.equal(p.story.step, 0);
  p.x = 60.5; p.y = 66; g.handle(p.id, { t: 'story', step: 'job', spot: 'trader', choice: 'take' }); assert.equal(p.story.step, 0);
  say(g, p, 'trader', 'who'); assert.equal(p.story.step, 0);
  say(g, p, 'trader', 'take'); say(g, p, 'trader', 'take'); assert.equal(p.story.step, 1);
  for (let i = 0; i < 13; i++) say(g, p, 'well'); say(g, p, 'well', 'a'); assert.equal(p.story.step, 2);
});

test('story spots are reachable, and one player never sees the slime of another', () => {
  const { g, p } = setup(), seen = [], b = g.join(newProfile('Bo', 'mage'), m => seen.push(m));
  for (const [k, s] of Object.entries(SITES)) if (!['oak', 'ring'].includes(k)) assert.ok(g.world.reach[Math.floor(s.y) * N + Math.floor(s.x)], k);
  p.story = { ch: 1, step: 1, n: 0, seen: [], flags: {} }; goto(p, SITES.ditch); goto(b, SITES.ditch); g.tick(.066); g.tick(.066);
  const id = 's' + p.id; assert.ok(g.mobs.has(id));
  assert.ok(!seen.some(m => m.t === 'snap' && m.mobs.some(o => o[0] === id)));
  g.handle(b.id, { t: 'target', id }); assert.equal(b.foe, null); g.leave(p.id); assert.ok(!g.mobs.has(id));
});

test('heavy attacks warn first, and a sidestep avoids them', () => {
  for (const dodge of [false, true]) {
    const { g, p, log } = setup(), m = [...g.mobs.values()].find(m => m.kind === 'boar');
    for (const o of [...g.mobs.values()]) if (o !== m) g.mobs.delete(o.id);
    goto(m, { x: 60, y: 73 }); m.home = { x: 60, y: 73 }; goto(p, { x: 61, y: 73 }); m.foe = p.id; m.blows = 2; m.cd = 0; g.tick(.066);
    assert.ok(log.some(e => e.e === 'warn')); const hp = p.hp;
    for (let i = 0; i < 15; i++) g.tick(.066); assert.ok(p.hp >= hp, 'nothing lands during the warning');
    if (dodge) { p.dy = 1; g.handle(p.id, { t: 'step' }); p.dy = 0; }
    for (let i = 0; i < 8; i++) g.tick(.066); assert.equal(p.hp < hp, !dodge);
  }
});

test('class reactions unlock at level 4 and do what the book says', () => {
  const mk = cls => { const s = setup(cls); s.p.lvl = 3; s.g.handle(s.p.id, { t: 'react' }); assert.equal(s.p.reactCd, 0); s.p.lvl = 4; s.p.hp = 100; s.m = [...s.g.mobs.values()].find(m => m.kind === 'wolf'); goto(s.p, { x: 60, y: 70 }); goto(s.m, { x: 62, y: 70 }); s.p.foe = s.m.id; s.g.rnd = () => .5; return s; };
  const w = mk('warrior'), ally = w.g.join(newProfile('Bo', 'mage'), () => {}); goto(ally, { x: 58.8, y: 70 }); ally.hp = 70;
  w.g.handle(w.p.id, { t: 'react' }); w.g.hurtPlayer(w.p, w.m, 50); w.g.hurtPlayer(ally, w.m, 50); assert.equal(w.p.hp, 80); assert.equal(ally.hp, 50);
  const r = mk('ranger'); r.m.wind = { end: 9, a: 0 }; r.g.handle(r.p.id, { t: 'react' }); assert.equal(r.m.wind, null); const x = r.m.x; for (let i = 0; i < 30; i++) r.g.tick(.066); assert.equal(r.m.x, x);
  const m = mk('mage'); m.p.hp = 60; m.g.handle(m.p.id, { t: 'react' }); m.g.hurtPlayer(m.p, m.m, 10); assert.equal(m.p.hp, 60); m.g.hurtPlayer(m.p, m.m, 50); assert.ok(m.p.hp > 0 && m.p.hp < 60);
});

test('field drops match the published odds and never include a legendary', () => {
  const { g, p } = setup(); const n = [0, 0, 0, 0], N0 = 100000; g.note = () => {}; g.give = (_, it) => n[it.rar]++;
  for (let i = 0; i < N0; i++) if (g.rnd() < .22) g.loot(p, 'slime');
  [.1364, .0572, .0264, 0].forEach((q, i) => assert.ok(Math.abs(n[i] / N0 - q) <= 4 * Math.sqrt(q * (1 - q) / N0), `rarity ${i}: ${n[i] / N0}`));
});

test('a full bag sends finds to the chest, and earned cloaks cannot be bought', () => {
  const { g, p } = setup('mage', 5000); g.rnd = () => .5;
  for (let i = 0; i < 22; i++) g.loot(p, 'slime'); assert.equal(p.bag.length, 20); assert.equal(p.chest.length, 2); assert.equal(p.gold, 20);
  g.handle(p.id, { t: 'unchest', id: p.chest[0].id }); assert.equal(p.chest.length, 2);
  p.bag.pop(); g.handle(p.id, { t: 'unchest', id: p.chest[0].id }); assert.equal(p.chest.length, 1);
  g.handle(p.id, { t: 'cosmetic', id: 'ferry' }); assert.ok(!p.owned.includes('ferry')); assert.equal(p.embers, 5000);
});

test('heroes saved before the story keep their hunts', () => {
  const g = new Game(), { story, hunts, chest, ...old } = newProfile('Ada', 'mage'); old.quest = { i: 2, n: 3, on: true }; old.lvl = 6;
  const p = g.join(old, () => {}); g.tick(.066); assert.ok(p.hunts); assert.equal(p.quest.n, 3); assert.equal(p.story.ch, 0);
});

test('level points raise stats, cannot be overspent, and move for gold only', () => {
  const { g, p } = setup(); const raise = k => g.handle(p.id, { t: 'raise', k });
  raise('might'); assert.equal(unspent(p), 0); assert.deepEqual(p.attr, {});
  p.lvl = 3; const a = stats(p);
  for (const k of ['might', 'vigor', 'guard', 'focus', 'grace', 'constructor', 'nope']) raise(k);
  assert.equal(unspent(p), 0); assert.deepEqual(p.attr, { might: 1, vigor: 1, guard: 1, focus: 1 });
  const b = stats(p); assert.equal(b.maxhp, a.maxhp + 7); assert.equal(b.maxmp, a.maxmp + 3); assert.ok(b.def > a.def && b.power > a.power && b.dmg >= a.dmg);
  goto(p, NPCS[0]); p.gold = 29; g.handle(p.id, { t: 'respec' }); assert.equal(unspent(p), 0);
  p.gold = 30; const e = p.embers; g.handle(p.id, { t: 'respec' }); assert.equal(unspent(p), 4); assert.equal(p.gold, 0); assert.equal(p.embers, e);
  p.lvl = 20; for (let i = 0; i < 60; i++) raise('might'); assert.equal(p.attr.might, ATTR_MAX);
});

test('looks are cleaned, saved and never change stats', () => {
  const g = new Game(), prof = newProfile('Ada', 'mage', 0, { build: 2, skin: 99, hair: '<b>', dye: 3, extra: 1 });
  assert.deepEqual(Object.keys(prof.form), Object.keys(FORM)); assert.equal(prof.form.build, 2); assert.equal(prof.form.skin, FORM.skin[1]); assert.equal(prof.form.hair, FORM.hair[1]);
  const p = g.join(prof, () => {}), before = stats(p);
  g.handle(p.id, { t: 'restyle', form: { hair: 4 } }); assert.equal(prof.form.hair, 4); assert.deepEqual(stats(p), before);
  const old = newProfile('Bo', 'ranger'); delete old.form; delete old.attr; old.lvl = 7;
  const q = g.join(old, () => {}); assert.equal(unspent(q), 12); assert.equal(q.form.build, FORM.build[1]);
});

test('other players see which gear a hero wears', () => {
  const g = new Game(() => .5), seen = [], prof = newProfile('Ann', 'warrior'), p = g.join(prof, m => seen.push(m));
  const row = () => { g.tick(.1); return seen.filter(m => m.players).at(-1).players.find(r => r[0] === p.id); };
  assert.equal(row()[13], '000');
  p.bag = [{ id: 1, slot: 'armor', rar: 2, lvl: 1, name: 'Damp coat', pow: 3 }];
  g.handle(p.id, { t: 'equip', id: 1 });
  assert.equal(row()[13], '030');
});
