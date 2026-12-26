// The authoritative simulation. Knows nothing about sockets, disks or screens:
// clients send intentions, and every outcome is decided here.
import { makeWorld, step, SPAWN, TOWN, LAIR, NPCS, N, zoneAt } from './world.js';
import { SPEED, MAX_LEVEL, BAG, POTION_PRICE, SIGHT, CLASSES, MOBS, COSMETICS, RARITY, GEAR, PREFIX, questAt, need, sellPrice, stats } from './rules.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r2 = n => Math.round(n * 100) / 100;
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

export function newProfile(name, cls, embers = 0) {
  return { name, cls, lvl: 1, xp: 0, gold: 20, pot: 3, x: SPAWN.x, y: SPAWN.y, hp: 9999, bag: [], eq: {},
    quest: { i: 0, n: 0, on: false }, embers, owned: [], look: {}, nextItem: 1 };
}

// Distance from town where a monster may live. The gap keeps strong ones off new players in the meadow.
const inBand = (m, d) => m.zone === 'meadow' ? d > TOWN.r + 3 && d < 23 : d > (m.lvl > 6 ? 35 : 31);

export class Game {
  constructor({ save = () => {}, random = Math.random } = {}) {
    this.world = makeWorld(); this.save = save; this.rnd = random;
    this.players = new Map(); this.mobs = new Map(); this.time = 0; this.nextId = 1; this.saveAt = 20;
    const spots = {};
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if (this.world.reach[y * N + x]) (spots[zoneAt(x, y)] ||= []).push([x + .5, y + .5]);
    for (const [kind, m] of Object.entries(MOBS)) for (let i = 0; i < m.count; i++) {
      let s = [LAIR.x, LAIR.y];
      if (!m.boss) do s = spots[m.zone][Math.floor(this.rnd() * spots[m.zone].length)];
      while (Math.hypot(s[0] - LAIR.x, s[1] - LAIR.y) < 9 || !inBand(m, Math.hypot(s[0] - 60, s[1] - 60)));
      const id = 'm' + this.nextId++;
      this.mobs.set(id, { id, kind, home: { x: s[0], y: s[1] }, x: s[0], y: s[1], hp: m.hp, dead: 0, cd: 0, slow: 0, hits: new Map(), foe: null, wander: null, face: 1 });
    }
  }

  // ---- players ----
  join(prof, send) {
    const id = 'p' + this.nextId++;
    const p = { ...prof, id, prof, send, dx: 0, dy: 0, foe: null, cd: 0, skill: [0, 0], potCd: 0, swift: 0, dead: 0, face: 1, sayAt: 0, dirty: true };
    p.hp = Math.max(1, Math.min(p.hp, stats(p).maxhp)); p.mp = stats(p).maxmp;
    this.players.set(id, p);
    this.sayAll({ e: 'sys', m: `${p.name} has entered Hollowmere.` });
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.persist(p); this.players.delete(id);
    for (const m of this.mobs.values()) { m.hits.delete(id); if (m.foe === id) m.foe = null; }
    this.sayAll({ e: 'sys', m: `${p.name} has left.` });
  }
  persist(p) {
    for (const k of ['lvl', 'xp', 'gold', 'pot', 'x', 'y', 'hp', 'bag', 'eq', 'quest', 'embers', 'owned', 'look', 'nextItem']) p.prof[k] = p[k];
    this.save(p.prof);
  }
  sayAll(ev) { for (const p of this.players.values()) p.send({ t: 'ev', ...ev }); }
  near(o, ev) { for (const p of this.players.values()) if (dist(p, o) < SIGHT) p.send({ t: 'ev', ...ev }); }
  note(p, m, k) { p.send({ t: 'ev', e: 'note', m, k }); }
  atNpc(p, id) {
    if (dist(p, NPCS.find(n => n.id === id)) < 3.5) return true;
    this.note(p, id === 'elder' ? 'Elder Maren is in the town square.' : 'Osk trades in the town square.'); return false;
  }

  handle(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg !== 'object') return;
    const fn = has(ACTIONS, msg.t) && ACTIONS[msg.t];
    if (!fn || (p.dead && msg.t !== 'chat')) return;
    fn.call(this, p, msg); p.dirty = true;
  }

  // ---- combat ----
  hurtMob(p, m, n, k) {
    if (m.dead) return;
    const crit = this.rnd() < .1;
    n = Math.max(1, Math.round(n * (.88 + this.rnd() * .24) * (crit ? 1.8 : 1)));
    m.hp -= n; m.hits.set(p.id, (m.hits.get(p.id) || 0) + n); m.foe ||= p.id;
    this.near(m, { e: 'hit', id: m.id, by: p.id, n, crit, k });
    if (m.hp <= 0) this.killMob(m);
  }
  killMob(m) {
    const d = MOBS[m.kind];
    m.dead = this.time + (d.boss ? 120 : 14 + this.rnd() * 10); m.hp = 0; m.foe = null;
    this.near(m, { e: 'die', x: r2(m.x), y: r2(m.y), kind: m.kind });
    if (d.boss) this.sayAll({ e: 'sys', m: `${d.name} has fallen to ${[...m.hits.keys()].map(i => this.players.get(i)?.name).filter(Boolean).join(', ')}!` });
    // Everyone who helped gets full credit, so grouping up never costs anything.
    for (const id of m.hits.keys()) {
      const p = this.players.get(id);
      if (!p || dist(p, m) > SIGHT * 1.5) continue;
      const g = Math.round(d.gold * (.7 + this.rnd() * .6));
      p.gold += g; p.dirty = true;
      const fade = Math.max(.15, 1 - Math.max(0, p.lvl - d.lvl - 3) * .15);
      this.giveXp(p, Math.round(d.xp * fade));
      if (p.quest.on && questAt(p.quest.i).mob === m.kind) p.quest.n = Math.min(questAt(p.quest.i).n, p.quest.n + 1);
      if (this.rnd() < (d.boss ? 1 : .22)) this.loot(p, m.kind);
    }
    m.hits.clear();
  }
  giveXp(p, n) {
    if (p.lvl >= MAX_LEVEL) return;
    p.xp += n; p.send({ t: 'ev', e: 'xp', n });
    while (p.lvl < MAX_LEVEL && p.xp >= need(p.lvl)) {
      p.xp -= need(p.lvl); p.lvl++;
      const s = stats(p); p.hp = s.maxhp; p.mp = s.maxmp;
      this.near(p, { e: 'lvl', id: p.id, lvl: p.lvl });
    }
    if (p.lvl >= MAX_LEVEL) p.xp = 0;
  }
  loot(p, kind) {
    const d = MOBS[kind];
    let roll = this.rnd() * 100, rar = 0;
    while (rar < 3 && roll >= RARITY[rar].w) roll -= RARITY[rar++].w;
    if (d.boss) rar = Math.max(2, rar);
    const slot = ['weapon', 'armor', 'charm'][Math.floor(this.rnd() * 3)];
    const base = slot === 'weapon' ? GEAR.weapon[p.cls] : GEAR[slot];
    const it = { id: p.nextItem++, slot, rar, lvl: d.lvl, name: `${PREFIX[kind]} ${base}`,
      pow: Math.max(1, Math.round((2 + d.lvl * 1.4) * RARITY[rar].mult * (.85 + this.rnd() * .3))) };
    if (p.bag.length >= BAG) { p.gold += sellPrice(it); return this.note(p, `Bag full. ${it.name} sold for ${sellPrice(it)} gold.`); }
    p.bag.push(it); this.note(p, `Found ${it.name} (${RARITY[rar].name.toLowerCase()})`, 'r' + rar);
  }
  hurtPlayer(p, m, n) {
    const def = stats(p).def;
    n = Math.max(1, Math.round(n * (.85 + this.rnd() * .3) * 60 / (60 + def)));
    p.hp -= n; p.hurtAt = this.time; p.dirty = true;
    this.near(p, { e: 'hit', id: p.id, by: m.id, n, k: m.kind });
    if (p.hp <= 0) {
      p.hp = 0; p.dead = this.time + 4; p.foe = null; p.dx = p.dy = 0;
      this.near(p, { e: 'down', id: p.id, m: MOBS[m.kind].name });
    }
  }
  around(o, r) { return [...this.mobs.values()].filter(m => !m.dead && dist(m, o) <= r); }

  // ---- the loop ----
  tick(dt) {
    this.time += dt;
    for (const p of this.players.values()) this.tickPlayer(p, dt);
    for (const m of this.mobs.values()) this.tickMob(m, dt);
    for (const p of this.players.values()) this.snapshot(p);
    if (this.time > this.saveAt) { this.saveAt = this.time + 20; for (const p of this.players.values()) this.persist(p); }
  }
  tickPlayer(p, dt) {
    const s = stats(p), c = CLASSES[p.cls];
    if (p.dead) {
      if (this.time < p.dead) return;
      Object.assign(p, { dead: 0, x: SPAWN.x, y: SPAWN.y, hp: s.maxhp, mp: s.maxmp, dirty: true });
      return;
    }
    if (p.dx || p.dy) {
      const v = SPEED * (this.time < p.swift ? 1.6 : 1) * dt;
      step(this.world, p, p.dx * v, p.dy * v);
      if (p.dx) p.face = Math.sign(p.dx);
    }
    const calm = this.time - (p.hurtAt ?? -99) > 6, home = Math.hypot(p.x - 60, p.y - 60) < TOWN.r;
    const hp = p.hp, mp = p.mp;
    p.hp = Math.min(s.maxhp, p.hp + s.maxhp * dt * (home ? .12 : calm ? .04 : .004));
    p.mp = Math.min(s.maxmp, p.mp + dt * (3 + s.maxmp * .035));
    if (Math.floor(hp) !== Math.floor(p.hp) || Math.floor(mp) !== Math.floor(p.mp)) p.dirty = true;
    p.cd -= dt;
    const m = this.mobs.get(p.foe);
    if (!m || m.dead || dist(p, m) > SIGHT) { if (p.foe) { p.foe = null; p.dirty = true; } return; }
    if (p.cd <= 0 && dist(p, m) <= c.range + (m.kind === 'dragon' ? 1.2 : 0)) {
      p.cd = c.rate; p.face = Math.sign(m.x - p.x) || 1;
      this.hurtMob(p, m, s.dmg, p.cls);
    }
  }
  tickMob(m, dt) {
    const d = MOBS[m.kind];
    if (m.dead) {
      if (this.time > m.dead) { Object.assign(m, { dead: 0, hp: d.hp, x: m.home.x, y: m.home.y, foe: null }); m.hits.clear(); }
      return;
    }
    m.cd -= dt;
    const speed = d.speed * (this.time < m.slow ? .35 : 1) * dt;
    const safe = p => Math.hypot(p.x - 60, p.y - 60) < TOWN.r;
    let foe = this.players.get(m.foe);
    if (foe && (foe.dead || safe(foe) || dist(m, m.home) > (d.boss ? 13 : 15))) { foe = null; m.foe = null; m.back = true; }
    if (!foe && !m.back) {
      let best = d.aggro;
      for (const p of this.players.values()) {
        // Monsters far below your level leave you alone.
        if (p.dead || safe(p) || (!d.boss && p.lvl > d.lvl + 5)) continue;
        const k = dist(p, m); if (k < best) { best = k; foe = p; }
      }
      if (foe) m.foe = foe.id;
    }
    const go = (t, v) => {
      const k = dist(m, t); if (k < .15) return false;
      if (Math.abs(t.x - m.x) > .1) m.face = Math.sign(t.x - m.x);
      v = Math.min(v, k); return step(this.world, m, (t.x - m.x) / k * v, (t.y - m.y) / k * v);
    };
    if (foe) {
      const k = dist(m, foe);
      if (k > d.range * .85) go(foe, speed);
      if (k <= d.range && m.cd <= 0) {
        m.cd = d.boss ? 1.9 : 1.4; m.face = Math.sign(foe.x - m.x) || 1;
        if (d.boss) {
          this.near(m, { e: 'fx', k: 'breath', x: r2(foe.x), y: r2(foe.y) });
          for (const p of this.players.values()) if (!p.dead && dist(p, foe) < 1.8) this.hurtPlayer(p, m, d.dmg);
        } else this.hurtPlayer(foe, m, d.dmg);
      }
    } else if (m.back) {
      m.hp = Math.min(d.hp, m.hp + d.hp * dt * .3); m.hits.clear();
      if (!go(m.home, d.speed * 1.5 * dt)) { if (dist(m, m.home) > .5) { m.x = m.home.x; m.y = m.home.y; } m.back = false; }
    } else {
      if (!m.wander || this.rnd() < dt * .25) m.wander = { x: m.home.x + (this.rnd() - .5) * 5, y: m.home.y + (this.rnd() - .5) * 5 };
      go(m.wander, speed * .4);
    }
  }
  snapshot(p) {
    const players = [], mobs = [];
    for (const o of this.players.values()) if (o === p || dist(o, p) < SIGHT)
      players.push([o.id, r2(o.x), r2(o.y), Math.ceil(o.hp), stats(o).maxhp, o.lvl, o.name, o.cls, o.look, o.face, o.dx || o.dy ? 1 : 0, o.dead ? 1 : 0]);
    for (const m of this.mobs.values()) if (!m.dead && dist(m, p) < SIGHT)
      mobs.push([m.id, r2(m.x), r2(m.y), Math.ceil(m.hp), m.kind, m.face, this.time < m.slow ? 1 : 0]);
    p.send({ t: 'snap', players, mobs, online: this.players.size });
    if (p.dirty) { p.dirty = false; p.send(this.me(p)); }
  }
  me(p) {
    const left = t => Math.max(0, r2(t - this.time));
    return { t: 'me', id: p.id, name: p.name, cls: p.cls, lvl: p.lvl, xp: p.xp, need: need(p.lvl), gold: p.gold, pot: p.pot,
      hp: Math.ceil(p.hp), mp: Math.floor(p.mp), ...stats(p), bag: p.bag, eq: p.eq, quest: p.quest, embers: p.embers, owned: p.owned,
      look: p.look, foe: p.foe, cds: [left(p.skill[0]), left(p.skill[1]), left(p.potCd)], swift: left(p.swift), dead: left(p.dead) };
  }
}

const ACTIONS = {
  move(p, { x, y }) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const l = Math.hypot(x, y); // direction only; the server owns speed and position
    p.dx = l > .01 ? x / l : 0; p.dy = l > .01 ? y / l : 0;
  },
  target(p, { id }) {
    const m = this.mobs.get(id);
    p.foe = m && !m.dead && dist(p, m) < SIGHT ? id : null;
  },
  skill(p, { n }) {
    if (n !== 0 && n !== 1) return;
    const c = CLASSES[p.cls], sk = c.skills[n], s = stats(p);
    if (this.time < p.skill[n]) return;
    if (p.mp < sk.mp) return this.note(p, 'Not enough mana.');
    let foe = this.mobs.get(p.foe);
    if (foe?.dead) foe = null;
    if (n === 0 && p.cls !== 'warrior') {
      foe ||= this.around(p, c.range + 1).sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (!foe || dist(p, foe) > c.range + 1.5) return this.note(p, 'No target in range.');
      p.foe = foe.id;
      this.near(p, { e: 'fx', k: p.cls === 'mage' ? 'fireball' : 'volley', x: r2(foe.x), y: r2(foe.y), by: p.id });
      for (const m of this.around({ x: foe.x, y: foe.y }, 2.2)) this.hurtMob(p, m, s.dmg * (p.cls === 'mage' ? 2 : 1.7), 'skill');
    } else if (n === 0) {
      this.near(p, { e: 'fx', k: 'cleave', x: r2(p.x), y: r2(p.y) });
      for (const m of this.around(p, 2.6)) this.hurtMob(p, m, s.dmg * 1.9, 'skill');
    } else if (p.cls === 'warrior') {
      p.hp = Math.min(s.maxhp, p.hp + s.maxhp * .35); this.near(p, { e: 'fx', k: 'heal', x: r2(p.x), y: r2(p.y) });
    } else if (p.cls === 'ranger') {
      p.swift = this.time + 4; this.near(p, { e: 'fx', k: 'swift', x: r2(p.x), y: r2(p.y) });
    } else {
      this.near(p, { e: 'fx', k: 'frost', x: r2(p.x), y: r2(p.y) });
      for (const m of this.around(p, 3.6)) { m.slow = this.time + 4; this.hurtMob(p, m, s.dmg * .9, 'skill'); }
    }
    p.mp -= sk.mp; p.skill[n] = this.time + sk.cd;
  },
  potion(p) {
    if (this.time < p.potCd) return;
    if (!p.pot) return this.note(p, 'No potions left. Osk sells them in town.');
    const max = stats(p).maxhp;
    if (p.hp >= max) return;
    p.pot--; p.potCd = this.time + 8; p.hp = Math.min(max, p.hp + max * .45);
    this.near(p, { e: 'fx', k: 'heal', x: r2(p.x), y: r2(p.y) });
  },
  equip(p, { id }) {
    const i = p.bag.findIndex(o => o.id === id);
    if (i < 0) return;
    const [it] = p.bag.splice(i, 1);
    if (p.eq[it.slot]) p.bag.push(p.eq[it.slot]);
    p.eq = { ...p.eq, [it.slot]: it }; p.hp = Math.min(p.hp, stats(p).maxhp);
  },
  sell(p, { id }) {
    if (!this.atNpc(p, 'trader')) return;
    const i = p.bag.findIndex(o => o.id === id);
    if (i < 0) return;
    p.gold += sellPrice(p.bag[i]); p.bag.splice(i, 1);
  },
  buyPotion(p) {
    if (!this.atNpc(p, 'trader')) return;
    if (p.gold < POTION_PRICE) return this.note(p, 'Not enough gold.');
    if (p.pot >= 20) return this.note(p, 'You can carry 20 potions.');
    p.gold -= POTION_PRICE; p.pot++;
  },
  quest(p) {
    if (!this.atNpc(p, 'elder')) return;
    const q = questAt(p.quest.i);
    if (!p.quest.on) { p.quest = { ...p.quest, on: true, n: 0 }; return this.note(p, `Quest accepted: ${q.title}`); }
    if (p.quest.n < q.n) return;
    p.gold += q.gold; p.quest = { i: p.quest.i + 1, n: 0, on: false };
    this.note(p, `Quest complete: ${q.gold} gold`, 'r2'); this.giveXp(p, q.xp);
  },
  cosmetic(p, { id }) {
    if (!has(COSMETICS, id)) return;
    const c = COSMETICS[id];
    if (!p.owned.includes(id)) {
      if (p.embers < c.price) return this.note(p, 'Not enough embers.');
      p.embers -= c.price; p.owned = [...p.owned, id]; p.look = { ...p.look, [c.slot]: id };
      this.persist(p); return this.note(p, `${c.name} is yours.`, 'r2');
    }
    p.look = { ...p.look, [c.slot]: p.look[c.slot] === id ? null : id };
  },
  chat(p, { m }) {
    if (typeof m !== 'string' || this.time < p.sayAt) return;
    m = m.replace(/[\p{C}]/gu, '').trim().slice(0, 140);
    if (!m) return;
    p.sayAt = this.time + .8;
    this.sayAll({ e: 'chat', id: p.id, from: p.name, m });
  },
};
