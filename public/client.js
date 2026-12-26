import { MODE } from './config.js';
import { makeWorld, step, zoneAt, ZONES, NPCS, SITES, N, LAIR } from './shared/world.js';
import { CLASSES, MOBS, COSMETICS, RARITY, gearOf, ATTR, ATTR_MAX, FORM, cleanForm, spent, respecCost, SPEED, POTION_PRICE, SIGHT, questAt, sellPrice, REACT_LEVEL, STEP } from './shared/rules.js';
import { loadDetail } from './detail.js';
import { CHAPTERS, REMARKS, stepOf, textOf } from './shared/story.js';
import { drawGround, drawProp, drawHero, drawMob, drawBridge, drop, glow, mapImage } from './art.js';
import { createStage, createPortrait } from './stage.js';
import { SKIN, TINT, DYES } from './actors.js';

const $ = s => document.querySelector(s);
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } } };
const world = makeWorld(), solo = MODE === 'solo', KEY = solo ? 'hollowmere.save' : 'hollowmere.token';
let send = () => {}, me = null, meAt = 0, pos = null, online = 1, profile = null, playing = false;
const ents = new Map(), fx = [], floats = [], says = new Map();

// ---- connection: a real socket, or the same game rules running in this page ----
async function connect(join) {
  if (solo) {
    const { Game, newProfile } = await import('./shared/game.js');
    profile = join.profile || newProfile(join.name, join.cls, 600, join.form);
    const keep = p => { profile = p; store.set(KEY, JSON.stringify(p)); };
    const game = new Game({ save: keep });
    const p = game.join(profile, m => receive(structuredClone(m)));
    send = m => game.handle(p.id, m);
    receive({ t: 'welcome', id: p.id }); game.persist(p);
    let then = performance.now();
    setInterval(() => { const t = performance.now(); game.tick(Math.min(.2, (t - then) / 1000)); then = t; }, 66);
    setInterval(() => game.persist(p), 4000);
    return;
  }
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  let refused = false;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ...join }));
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'refused') refused = true; receive(m); };
  ws.onclose = () => { if (playing || !refused) leaveToTitle(refused ? $('#joinmsg').textContent : 'Lost the connection. Your progress is saved.'); };
  send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
}
function leaveToTitle(m) {
  playing = false; me = pos = null; ents.clear(); stage?.clear(); $('#hud').hidden = true; $('#title').hidden = false; $('#panel').close();
  maker(false); showResume(); $('#joinmsg').textContent = m; $('#play').disabled = false;
}

function receive(m) {
  if (m.t === 'refused') { if (!$('#maker').hidden) maker(false); if (m.forget) { store.set(KEY, null); showResume(); } $('#joinmsg').textContent = m.m; $('#play').disabled = $('#resume').disabled = false; }
  if (m.t === 'welcome') {
    if (m.token) store.set(KEY, m.token);
    playing = true; $('#title').hidden = true; $('#hud').hidden = false; document.activeElement?.blur();
    $('#log').replaceChildren();
    logLine(solo ? 'Solo demo: you have the island to yourself.' : 'Welcome to Hollowmere.');
  }
  if (m.t === 'me') { const first = !me; me = m; meAt = performance.now(); if (first) buildActions(); hud(); }
  if (m.t === 'snap') {
    online = m.online; const seen = new Set();
    const put = (id, o) => {
      seen.add(id); const e = ents.get(id);
      if (!e) return ents.set(id, { ...o, id, tx: o.x, ty: o.y, seed: ents.size * 1.7, swing: 0 });
      const { x, y, ...rest } = o; Object.assign(e, rest, { tx: x, ty: y });
      if (Math.hypot(e.x - x, e.y - y) > 4) { e.x = x; e.y = y; }
    };
    for (const [id, x, y, hp, max, lvl, name, cls, look, face, moving, dead, form, gear] of m.players) put(id, { p: 1, x, y, hp, max, lvl, name, cls, look, face, moving, dead, form, gear });
    for (const [id, x, y, hp, kind, face, slow] of m.mobs) put(id, { x, y, hp, max: MOBS[kind].hp, kind, face, slow });
    for (const id of ents.keys()) if (!seen.has(id)) ents.delete(id);
  }
  if (m.t === 'ev') event(m);
}
function event(m) {
  const o = ents.get(m.id), now = performance.now() / 1000;
  if (m.e === 'hit') {
    const by = ents.get(m.by);
    if (by) { by.swing = 1; if (o) by.aim = { o, at: now }; if (stage && o && m.k !== 'skill' && ['ranger', 'mage', 'imp'].includes(m.k)) stage.shoot(by, o, m.k); else if (m.k !== 'skill' && ['ranger', 'mage', 'imp'].includes(m.k) && o) fx.push({ k: 'shot', x: by.x, y: by.y - .7, to: o, c: { ranger: '#fff4e2', mage: '#ffb35c', imp: '#ff6a3a' }[m.k], at: now, d: .18 }); }
    if (o) { floats.push({ x: o.x + (Math.random() - .5) * .5, y: o.y - (o.kind === 'dragon' ? 2.6 : 1.3), m: m.n + (m.crit ? '!' : ''), c: o.p ? '#ff8f80' : m.crit ? '#ffe05a' : '#fff', big: m.crit, at: now }); o.flash = now; stage?.fx('hit', { x: o.x, y: o.y, h: o.kind === 'dragon' ? 1.5 : .7, crit: m.crit, c: o.p ? '#ff9a80' : 0 }); }
  }
  if (m.e === 'die') stage ? stage.fx('die', m) : fx.push({ k: 'puff', x: m.x, y: m.y, at: now, d: .6, r: m.kind === 'dragon' ? 3 : .8 });
  if (m.e === 'fx') {
    if (stage) { stage.fx(m.k, m); const by = ents.get(m.by); if (by) { by.swing = 1; by.aim = { o: m, at: now }; } if (m.k === 'breath') for (const e of ents.values()) if (e.kind === 'dragon') e.breath = now + .7; }
    if (!stage || ON_GROUND.has(m.k)) fx.push({ d: .55, ...m, at: now, to: o });
    if (m.k === 'step') { if (o) { o.x = m.x; o.y = m.y; o.dash = 1.2; } if (m.id === me?.id) pos = { x: m.x, y: m.y }; }
  }
  if (m.e === 'warn') { fx.push({ ...m, shape: m.k, k: 'warn', at: now, by: o }); if (o) { o.wind = now + m.d; o.aim = { o: { x: m.x + Math.cos(m.a) * 9, y: m.y + Math.sin(m.a) * 9 }, at: now + m.d - .5 }; } if (Math.hypot(m.x - pos?.x, m.y - pos?.y) < m.len + 1 && me.lvl < 6) note(coarse() ? 'Dotted line: press Step to dodge' : 'Dotted line: Shift to dodge'); }
  if (m.e === 'story') storyEvent(m);
  if (m.e === 'xp' && pos) floats.push({ x: pos.x, y: pos.y - 1.8, m: `+${m.n} XP`, c: '#c4ec86', at: now });
  if (m.e === 'lvl') { if (o) stage ? stage.fx('level', o) : fx.push({ k: 'level', x: o.x, y: o.y, to: o, at: now, d: 1.4 }); if (m.id === me?.id) note(`Level ${m.lvl}! 2 points to place`, 'r3'); }
  if (m.e === 'note') note(m.m, m.k);
  if (m.e === 'sys') logLine(m.m);
  if (m.e === 'chat') { logLine(m.m, m.from); says.set(m.id, { m: m.m, at: now }); }
}
const ON_GROUND = new Set(['brace', 'pin', 'ward', 'cleave']); // still drawn as flat shapes over the 3D view
const note = (m, k = '') => { const p = make('p', { textContent: m, className: k }); $('#notes').append(p); while ($('#notes').children.length > 3) $('#notes').firstChild.remove(); setTimeout(() => p.remove(), 3600); };
function logLine(m, from) { const p = make('p', from ? {} : { className: 'sys' }); if (from) p.append(make('b', { textContent: from + ': ' })); p.append(m); $('#log').append(p); while ($('#log').children.length > 8) $('#log').firstChild.remove(); }

// ---- input ----
const keys = new Set(); let walkTo = null, chase = false, held = null, sent = '0,0';
const typing = () => /INPUT/.test(document.activeElement?.tagName) || ($('#panel').open && !docked);
const DIR = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  if (!playing || typing()) return;
  if (DIR[e.code]) { keys.add(e.code); walkTo = null; chase = false; e.preventDefault(); return; }
  if (e.repeat) return;
  const f = { Space: attack, Digit1: () => useSkill(0), Digit2: () => useSkill(1), KeyQ: () => send({ t: 'potion' }), Digit3: () => send({ t: 'react' }), ShiftLeft: () => send({ t: 'step' }), ShiftRight: () => send({ t: 'step' }), KeyJ: () => open('journal'), Tab: nextTarget, KeyB: () => open('bag'), KeyC: () => open('hero'), KeyE: talk, Enter: toggleChat }[e.code];
  if (f) { e.preventDefault(); f(); }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); held = null; endStick(); });
const mobs = () => [...ents.values()].filter(e => e.kind);
const far = e => Math.hypot(e.x - pos.x, e.y - pos.y);
const nearest = () => mobs().filter(e => far(e) < 11).sort((a, b) => far(a) - far(b));
function target(e) { chase = true; walkTo = null; me.foe = e.id; send({ t: 'target', id: e.id }); }
function attack() { if (!pos) return; const e = ents.get(me.foe) || nearest()[0]; e ? target(e) : note('Nothing to fight nearby.'); }
function nextTarget() { if (!pos) return; const l = nearest(); if (l.length) { target(l[(l.findIndex(e => e.id === me.foe) + 1) % l.length]); chase = false; } }
const useSkill = n => send({ t: 'skill', n });
const view = $('#view'), g = view.getContext('2d');
let S = 56, dpr = 1, cam = { x: 60, y: 62 };
const focus = { x: .5, y: .5 }; // where on the screen the hero stands, as a fraction
const stage = createStage($('#stage'), world, { quality: (location.search.match(/quality=(high|low|least)/) || [])[1] }); // null when the device has no 3D: the drawn view takes over
if (stage) window.__stage = stage; else $('#stage').remove();
const toWorld = e => stage ? stage.pick(e.clientX, e.clientY) : ({ x: cam.x + (e.clientX - innerWidth * focus.x) / S, y: cam.y + (e.clientY - innerHeight * focus.y) / S });
const toScreen = (x, y, h = 0) => stage ? stage.project(x, y, h) : [(x - cam.x) * S + innerWidth * focus.x, (y - h - cam.y) * S + innerHeight * focus.y];

// ---- large touch screens: unfolded iPhone Duo, other foldables, tablets ----
// spread: '' (phone or desktop), 'wide' (fold runs top to bottom) or 'tall' (fold runs side to side).
// fold: true while the device reports being partly folded. Browsers without the fold APIs stay false,
// so the spread layouts keep every control off the centre line anyway.
let spread = '', fold = false, docked = false;
const mq = q => matchMedia(q).matches, coarse = () => mq('(pointer: coarse)');
function layout() {
  const w = innerWidth, h = innerHeight, was = spread;
  const segX = mq('(horizontal-viewport-segments: 2)'), segY = mq('(vertical-viewport-segments: 2)');
  spread = coarse() && w >= 600 && h >= 480 ? segX ? 'wide' : segY ? 'tall' : w >= h ? 'wide' : 'tall' : '';
  fold = !!spread && (segX || segY || mq('(device-posture: folded)'));
  document.body.dataset.spread = spread; document.body.toggleAttribute('data-fold', fold);
  if (was !== spread) { endStick(); if ($('#panel').open) { $('#panel').close(); showPanel(); } }
}
for (const q of ['(device-posture: folded)', '(horizontal-viewport-segments: 2)', '(vertical-viewport-segments: 2)']) matchMedia(q).addEventListener?.('change', () => size());
function aim(dt) {
  const half = docked || fold, x = spread === 'wide' && half ? .26 : .5, y = spread === 'tall' && half ? .3 : .5, k = Math.min(1, dt * 10);
  focus.x += (x - focus.x) * k; focus.y += (y - focus.y) * k;
}
// Left thumb: drag to steer, tap to walk to that spot.
let stick = null;
const inStickZone = e => spread && e.pointerType !== 'mouse' && !docked && e.clientX < innerWidth * .4 && e.clientY > innerHeight * .5;
function moveStick(e) {
  let x = e.clientX - stick.x, y = e.clientY - stick.y; const l = Math.hypot(x, y);
  if (!stick.on && l < 10) return;
  if (!stick.on) { stick.on = true; walkTo = null; chase = false; const s = $('#stick'); s.hidden = false; s.style.left = stick.x + 'px'; s.style.top = stick.y + 'px'; }
  if (l > 46) { x *= 46 / l; y *= 46 / l; }
  stick.dx = l > 8 ? x : 0; stick.dy = l > 8 ? y : 0;
  $('#stick i').style.transform = `translate(${x}px,${y}px)`;
}
function endStick() { stick = null; $('#stick').hidden = true; }
view.addEventListener('pointerdown', e => {
  if (!playing || !pos) return;
  document.activeElement?.blur(); const w = toWorld(e);
  const off = (o, h) => { const [x, y] = toScreen(o.x, o.y, h); return Math.hypot(x - e.clientX, y - e.clientY) / S; };
  const hit = mobs().map(m => [m, off(m, m.kind === 'dragon' ? 1.4 : .45)]).filter(([m, d]) => d < (m.kind === 'dragon' ? 2 : .85)).sort((a, b) => a[1] - b[1])[0];
  if (hit) return target(hit[0]);
  const npc = NPCS.find(n => off(n, .7) < .9);
  if (npc && far(npc) < 3.4) { const s = spotNear(3.4); return s?.at === npc.id ? useSpot(s) : open(npc.id); }
  if (!stick && inStickZone(e)) stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, w };
  else if (!held) { chase = false; held = e; walkTo = w; }
  try { view.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
});
view.addEventListener('pointermove', e => { if (stick?.id === e.pointerId) moveStick(e); else if (held?.pointerId === e.pointerId) held = e; });
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => {
  if (held?.pointerId === e.pointerId) held = null;
  if (stick?.id === e.pointerId) { if (!stick.on && t === 'pointerup') { chase = false; walkTo = stick.w; } endStick(); }
});

function steer() {
  let x = 0, y = 0;
  for (const k of keys) { x += DIR[k][0]; y += DIR[k][1]; }
  if (stick?.on) { x = stick.dx; y = stick.dy; }
  if (!x && !y && !stick?.on) {
    if (held) walkTo = toWorld(held);
    const foe = chase && ents.get(me.foe);
    if (foe) { const r = CLASSES[me.cls].range + (foe.kind === 'dragon' ? 1 : -.25); if (far(foe) > r) { x = foe.x - pos.x; y = foe.y - pos.y; } }
    else if (walkTo) { x = walkTo.x - pos.x; y = walkTo.y - pos.y; if (Math.hypot(x, y) < .15) { x = y = 0; walkTo = null; } }
  }
  const l = Math.hypot(x, y); if (l) { x = Math.round(x / l * 20) / 20; y = Math.round(y / l * 20) / 20; }
  if (me.dead) x = y = 0;
  if (`${x},${y}` !== sent) { sent = `${x},${y}`; send({ t: 'move', x, y }); }
  return [x, y];
}

// ---- drawing ----
function size() {
  layout();
  dpr = Math.min(2, devicePixelRatio || 1); view.width = innerWidth * dpr; view.height = innerHeight * dpr;
  const across = spread ? 11.5 : 9.5; // a bigger screen shows more of the island, not just bigger tiles
  S = Math.max(38, Math.min(72, Math.min(innerWidth, innerHeight) / across)) * (stage ? 1.12 : 1);
  stage?.size(innerWidth, innerHeight, S);
}
addEventListener('resize', size); size();
// Keep the chat box above the on-screen keyboard.
const vv = window.visualViewport;
const lift = () => document.body.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
vv?.addEventListener('resize', lift); vv?.addEventListener('scroll', lift);
const map = mapImage(world), mg = $('#map').getContext('2d');
const demo = { cls: 'mage', x: 47.6, y: 58.6, face: -1, look: { pet: 'fox', cloak: 'heather' } }, demo2 = { cls: 'warrior', x: 38.6, y: 58.9, face: 1, look: {} };
let last = performance.now(), stuck = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000), t = ms / 1000; last = ms;
  aim(dt);
  const self = playing && me && ents.get(me.id);
  if (self) {
    pos ||= { x: self.tx, y: self.ty };
    const [x, y] = steer(), l = Math.hypot(x, y);
    if (l) { const v = SPEED * (me.swift - (ms - meAt) / 1000 > 0 ? 1.6 : 1) * dt / l; const ok = step(world, pos, x * v, y * v); stuck = ok ? 0 : stuck + dt; if (stuck > .4) { walkTo = null; stuck = 0; } }
    const err = Math.hypot(self.tx - pos.x, self.ty - pos.y), pull = err > 3 ? 1 : l ? Math.min(1, dt * 2.5) : Math.min(1, dt * 7);
    pos.x += (self.tx - pos.x) * pull; pos.y += (self.ty - pos.y) * pull;
    self.moving = !!l; if (x) self.face = Math.sign(x); self.fast = me.swift - (ms - meAt) / 1000 > 0; self.x = pos.x; self.y = pos.y;
    cam.x += (pos.x - cam.x) * Math.min(1, dt * 9); cam.y += (pos.y - (stage ? 0 : .5) - cam.y) * Math.min(1, dt * 9);
    if (Math.hypot(pos.x - cam.x, pos.y - cam.y) > 12) cam = { ...pos };
  } else if (!playing) { // lakeshore, behind the title
    const [cx, cy, ax, bx, y] = spread === 'wide' ? [52, 58, 46, 49.6, 60.7] : spread === 'tall' ? [46.5, 62, 44.6, 48.4, 60.6] : [43, 58, 38.6, 47.6, 58.8];
    cam.x = cx + Math.sin(t * .1) * .4; cam.y = cy; demo2.x = ax; demo.x = bx; demo.y = demo2.y = y; }
  for (const e of ents.values()) {
    e.swing = Math.max(0, e.swing - dt * 5); e.dash = Math.max(0, (e.dash || 0) - dt * 4);
    if (e === self) continue;
    const dx = e.tx - e.x, dy = e.ty - e.y; e.x += dx * Math.min(1, dt * 11); e.y += dy * Math.min(1, dt * 11);
    if (e.kind) e.moving = Math.hypot(dx, dy) > .04;
  }
  if (stage) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, view.width, view.height);
    if (!playing || !me) return; // the title painting covers everything
    stage.frame({ t, dt, cam, focus, ents, me, pos, dark: darkness(), story: storyView(t) });
    const ellipse = (x, y, r, c, w) => ground(x, y, () => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); });
    if (walkTo && !held) ellipse(walkTo.x, walkTo.y, .25 + Math.sin(t * 6) * .04, '#fff9', .05);
    const foe = ents.get(me.foe); if (foe) ellipse(foe.x, foe.y, foe.kind === 'dragon' ? 2.1 : .62, '#ff7a5c', .07);
    effects(t); if (pos) { labels(t); minimap(); cooldowns(ms); }
    return;
  }
  const W = innerWidth / S / 2, H = innerHeight / S / 2;
  const x0 = cam.x - W * 2 * focus.x, x1 = x0 + W * 2, y0 = cam.y - H * 2 * focus.y, y1 = y0 + H * 2, k = S * dpr;
  g.setTransform(k, 0, 0, k, Math.round(-x0 * k), Math.round(-y0 * k));
  drawGround(g, world, x0, y0, x1, y1, t);
  if (walkTo && !held) { g.strokeStyle = '#fff9'; g.lineWidth = .06; g.beginPath(); g.ellipse(walkTo.x, walkTo.y, .25 + Math.sin(t * 6) * .04, .12, 0, 0, 7); g.stroke(); }
  const foe = playing && me && ents.get(me.foe);
  if (foe) { g.strokeStyle = '#ff5a8c'; g.lineWidth = .08; const r = foe.kind === 'dragon' ? 2 : .6; g.beginPath(); g.ellipse(foe.x, foe.y, r, r * .42, 0, 0, 7); g.stroke(); }
  const list = [];
  for (const p of world.props) if (p.x > x0 - 3 && p.x < x1 + 3 && p.y > y0 - 1 && p.y < y1 + 4) list.push([p.y + (p.k === 'house' ? 0 : FLAT.has(p.k) ? -9 : .2), () => {
    const hide = pos && playing && p.k !== 'rock' && pos.y < p.y && pos.y > p.y - (p.k === 'house' ? 3.6 : 2) && Math.abs(pos.x - p.x) < (p.k === 'house' ? 2.2 : .8);
    if (hide) g.globalAlpha = .5; drawProp(g, p); g.globalAlpha = 1; }]);
  for (const n of NPCS) list.push([n.y, () => drawHero(g, { cls: n.id, x: n.x, y: n.y, face: n.x < 60 ? 1 : -1 }, t)]);
  if (!playing) for (const d of [demo, demo2]) list.push([d.y, () => drawHero(g, d, t)]);
  for (const e of ents.values()) list.push([e.y, () => e.p ? drawHero(g, e, t) : drawMob(g, e, t)]);
  if (playing && me) personal(list, t);
  list.sort((a, b) => a[0] - b[0]); for (const [, f] of list) f();
  daylight(x0, y0, x1, y1);
  effects(t);
  if (playing && me && pos) { labels(t); minimap(); cooldowns(ms); }
}
// Draw flat on the ground near a point (x, y), using map coordinates.
function ground(x, y, f) {
  if (!stage) return f(); const [a, b] = toScreen(x, y), [c, d] = toScreen(x + .5, y), [e, h] = toScreen(x, y + .5), i = (c - a) * 2 * dpr, j = (d - b) * 2 * dpr, k = (e - a) * 2 * dpr, l = (h - b) * 2 * dpr;
  g.setTransform(i, j, k, l, a * dpr - i * x - k * y, b * dpr - j * x - l * y); f();
}
// Draw upright, facing the viewer, at height h above a point. The point becomes 0, 0.
function upright(x, y, h, f) { const [a, b] = toScreen(x, y, h), k = S * dpr; g.save(); g.setTransform(k, 0, 0, k, a * dpr, b * dpr); f(); g.restore(); }
function storyView() {
  const s = me.story, f = s.flags, at = stepOf(s)?.id, D = SITES.ditch, P = SITES.pipe;
  return { bridge: s.ch < 2 || (s.ch === 2 && s.step === 0 && far(SITES.race) > 14) ? null : bridge(f), rope: s.ch === 2 && s.step === 3, linn: linnHere() ? LINN : null, hurt: f.rope === 'seed', trail: s.ch === 1 && s.step >= 2 && f.slime === 'trail', mark: f.pipe === 'mark',
    steam: [[60.5, 60.5, .8, at === 'back' ? 9 : 4], [D.x, D.y, .1, 5], [P.x + .6, P.y, .4, 4]] };
}
const FLAT = new Set(['ditch', 'chalk', 'ring']);
const bridge = f => f.rope || 'open';
// Things only this player sees, because they come from this player's choices.
function personal(list, t) {
  const s = me.story, f = s.flags, at = stepOf(s)?.id, B = SITES.race;
  list.push([B.y - 2.2, () => drawBridge(g, B.x - .1, B.y - 2.4, s.ch < 2 || (s.ch === 2 && s.step === 0 && far(B) > 14) ? null : bridge(f), t)]);
  if (s.ch === 2 && s.step === 3) list.push([B.y - 2.1, () => { g.strokeStyle = '#d9b978'; g.lineWidth = .07; g.beginPath(); g.moveTo(SITES.ring.x, SITES.ring.y - .2); g.quadraticCurveTo(B.x + 1.5, B.y - 1.6, B.x - .7, B.y - 2.4); g.stroke(); }]);
  if (linnHere()) list.push([LINN.y, () => drawHero(g, { cls: 'linn', hurt: f.rope === 'seed', ...LINN, face: far(LINN) < 8 && pos.x < LINN.x ? -1 : 1 }, t)]);
  if (s.ch === 1 && s.step >= 2 && f.slime === 'trail') list.push([-1, () => { const A = SITES.chalk, P = SITES.pipe; for (let i = 0; i <= 14; i++) { const k = i / 14; drop(g, A.x + (P.x - .4 - A.x) * k + Math.sin(i * 1.7) * .25, A.y + (P.y - A.y) * k, 1 + (i % 3) * .3); } }]);
  if (f.pipe === 'mark') list.push([SITES.pipe.y + .3, () => { g.strokeStyle = '#fbf6e6'; g.lineWidth = .08; g.beginPath(); g.ellipse(SITES.pipe.x + .15, SITES.pipe.y - .3, .4, .45, 0, 0, 7); g.stroke(); }]);
  // Steam from the well and the ditch.
  for (const [x, y, n] of [[60.5, 59.9, at === 'back' ? 9 : 4], [SITES.ditch.x, SITES.ditch.y, 5], [SITES.pipe.x + .5, SITES.pipe.y - .3, 4]]) if (far({ x, y }) < 16) list.push([y + .6, () => { for (let i = 0; i < n; i++) { const k = (t * .25 + i / n) % 1; g.fillStyle = `rgba(240,246,240,${.4 * (1 - k)})`; g.beginPath(); g.arc(x + Math.sin(i * 2.1 + t * .6) * .35, y - k * 1.6, .16 + k * .3, 0, 7); g.fill(); } }]);
}
// A 60-minute island day: 25 of daylight, 10 of dusk, 20 of night, 5 of dawn. Everyone shares the same clock.
function darkness() { const m = Date.now() / 60000 % 60; return m < 25 ? 0 : m < 35 ? (m - 25) / 10 : m < 55 ? 1 : (60 - m) / 5; }
function daylight(x0, y0, x1, y1) {
  const n = darkness(); if (!n) return;
  g.fillStyle = `rgba(${Math.round(120 - 105 * n)},${Math.round(60 - 28 * n)},${Math.round(40 + 22 * n)},${(.16 + .3 * n) * Math.min(1, n * 5)})`; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.globalCompositeOperation = 'lighter';
  for (const p of world.props) if (p.x > x0 - 3 && p.x < x1 + 3 && p.y > y0 - 3 && p.y < y1 + 4) { if (p.k === 'lamp') glow(g, p.x, p.y - 1.1, 3.2, .38 * n); if (p.k === 'house') glow(g, p.x, p.y - .7, 2.6, .22 * n); if (p.k === 'vent') glow(g, p.x, p.y, 1.6, .3 * n); }
  if (pos && playing) glow(g, pos.x, pos.y - .5, 3, .16 * n);
  g.globalCompositeOperation = 'source-over';
}
const text = (m, x, y, c, s = .3) => { g.font = `800 ${s}px "Nunito Sans","Trebuchet MS",sans-serif`; g.textAlign = 'center'; g.lineWidth = s * .28; g.lineJoin = 'round'; g.strokeStyle = '#0b2528'; g.strokeText(m, x, y); g.fillStyle = c; g.fillText(m, x, y); };
function effects(t) {
  const ring = (x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * .6, 0, 0, 7); g.stroke(); };
  const ball = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (t - f.at) / f.d; if (k >= 1) { fx.splice(i, 1); continue; } if (k < 0) continue;
    const o = 1 - k; g.globalAlpha = o; if (stage) ground((f.to || f).x, (f.to || f).y, () => {});
    if (f.k === 'shot') { g.globalAlpha = 1; const X = f.x + (f.to.x - f.x) * k, Y = f.y + (f.to.y - .5 - f.y) * k; ball(X, Y, .12, f.c); ball(X - (f.to.x - f.x) * .06, Y - (f.to.y - f.y) * .06, .07, f.c); }
    if (f.k === 'warn') { // dotted edge: a dodge. It fills up as the hit gets close.
      if (f.by && !ents.has(f.by.id)) { g.globalAlpha = 1; fx.splice(i, 1); continue; }
      g.globalAlpha = 1; g.save(); g.translate(f.x, f.y); g.rotate(f.a);
      const shape = l => { g.beginPath(); if (f.shape === 'lane') g.rect(0, -.7, l, 1.4); else { g.moveTo(0, 0); g.arc(0, 0, l, -.6, .6); g.closePath(); } };
      g.fillStyle = '#ff5a3c33'; shape(f.len); g.fill(); g.fillStyle = '#ff5a3c55'; shape(f.len * k); g.fill();
      g.strokeStyle = '#fff1c0'; g.lineWidth = .09; g.setLineDash([.12, .22]); shape(f.len); g.stroke(); g.restore();
    }
    if (f.k === 'breath') { g.save(); g.translate(f.x, f.y); g.rotate(f.a); for (const [c, l] of [['#ff6a3acc', 1], ['#ffd27acc', .7]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, f.len * l * Math.sqrt(k), -.55, .55); g.fill(); } g.restore(); }
    if (f.k === 'splash') for (let j = 0; j < 7; j++) ball(f.x + Math.cos(j * .9) * k * .8, f.y - Math.sin(k * 3) * .8 + k * .4, .09, '#c6ece4');
    if (f.k === 'step') for (let j = 0; j < 5; j++) ball(f.x + Math.cos(j * 1.3) * k * .7, f.y + Math.sin(j * 1.3) * k * .3, .16 * o, '#efe6cf');
    if (f.k === 'brace') { g.globalAlpha = 1; const h = f.to || f; g.strokeStyle = '#f3dfa8'; g.lineWidth = .14; g.beginPath(); g.arc(h.x, h.y - .4, 1, f.a - .9, f.a + .9); g.stroke(); }
    if (f.k === 'pin' && f.to) { g.globalAlpha = 1; for (const s of [-1, 1]) { g.strokeStyle = '#f3dfa8'; g.lineWidth = .06; g.beginPath(); g.moveTo(f.to.x + s * .6, f.to.y - 1); g.lineTo(f.to.x + s * .15, f.to.y); g.stroke(); } ring(f.to.x, f.to.y, .7, '#f3dfa8', .05); }
    if (f.k === 'ward') { g.globalAlpha = Math.min(1, o * 3); ball(f.x, f.y, 0, '#0000'); g.fillStyle = '#bfeaff22'; g.beginPath(); g.ellipse(f.x, f.y, 3, 1.8, 0, 0, 7); g.fill(); ring(f.x, f.y, 3, '#d6f3ff', .08); }
    if (f.k === 'fireball') { ball(f.x, f.y - .2, 2 * Math.sqrt(k), '#ff6a3a88'); ball(f.x, f.y - .2, 1.3 * Math.sqrt(k), '#ffd27aaa'); ring(f.x, f.y, 2.2 * k, '#fff1c0', .1); }
    if (f.k === 'volley') for (let j = 0; j < 9; j++) { const a = j * 2.4, X = f.x + Math.cos(a) * j * .2, Y = f.y + Math.sin(a) * j * .13; g.strokeStyle = '#fff4e2'; g.lineWidth = .06; g.beginPath(); g.moveTo(X - .3 * o, Y - 3 * o - .5); g.lineTo(X, Y - 3 * o); g.stroke(); }
    if (f.k === 'cleave') { g.strokeStyle = '#fff'; g.lineWidth = .3 * o; g.beginPath(); g.ellipse(f.x, f.y - .3, 2.3, 1.5, 0, k * 6, k * 6 + 3.4); g.stroke(); }
    if (f.k === 'frost') { ball(f.x, f.y, 3.4 * k, '#bfeaff44'); ring(f.x, f.y, 3.6 * k, '#e6f8ff', .16); }
    if (f.k === 'heal' || f.k === 'swift') for (let j = 0; j < 8; j++) ball(f.x + Math.cos(j * 2.4) * .5, f.y - k * 1.6 - (j % 3) * .2, .08, f.k === 'heal' ? '#a6f08c' : '#fff');
    if (f.k === 'puff') for (let j = 0; j < 8; j++) ball(f.x + Math.cos(j * .8) * f.r * k, f.y - .3 + Math.sin(j * .8) * f.r * k * .6, f.r * .25 * o, '#e9efe6');
    if (f.k === 'level') { ring(f.to.x, f.to.y, 1.5 * k, '#ffe05a', .14); for (let j = 0; j < 12; j++) ball(f.to.x + Math.cos(j * 2.4) * .7, f.to.y - k * 3 - (j % 4) * .2, .08, '#ffe05a'); }
    g.globalAlpha = 1;
  }
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i], k = (t - f.at) / 1; if (k >= 1) { floats.splice(i, 1); continue; } g.globalAlpha = Math.min(1, 2.5 * (1 - k)); if (stage) upright(f.x, f.y + (f.h ?? 1.3), (f.h ?? 1.3) + .5 + k * .9, () => text(f.m, 0, 0, f.c, f.big ? .52 : .38)); else text(f.m, f.x, f.y - k * .9, f.c, f.big ? .52 : .38); g.globalAlpha = 1; }
}
function labels(t) {
  const tag = (x, y, h, m, c, z) => upright(x, y, h, () => text(m, 0, 0, c, z)), up = stage ? .5 : 0, bob = Math.sin(t * 4) * .06;
  for (const n of NPCS) {
    tag(n.x, n.y, 1.65 + up, n.name, '#ffe39a');
    const st = stepOf(me.story), hunt = n.id === 'elder' && me.hunts && !st && (!me.quest.on || me.quest.n >= questAt(me.quest.i).n);
    if (hunt) tag(n.x, n.y, 2.05 + up + bob, me.quest.on ? '?' : '!', '#ffe05a', .8);
  }
  for (const s of spots()) if (far(SITES[s.at]) < 14) tag(SITES[s.at].x, SITES[s.at].y, (s.at === 'well' ? 2.8 : 2) + up + bob, '!', '#ffe05a', .8);
  if (linnHere()) tag(LINN.x, LINN.y, 1.65 + up, 'Linn', '#ffe39a');
  for (const e of ents.values()) {
    const top = (e.kind === 'dragon' ? 4.4 : e.p ? (e.cls === 'mage' ? 2.05 : 1.65) : 1.2) + up;
    upright(e.x, e.y, top, () => {
      if (e.p) text(`${e.name}  ${e.lvl}`, 0, 0, e.id === me.id ? '#fff' : '#a8e6ff');
      else { const d = MOBS[e.kind].lvl - me.lvl; if (e.id === me.foe || far(e) < 6) text(`${MOBS[e.kind].name}  ${MOBS[e.kind].lvl}`, 0, 0, d > 3 ? '#ff8f80' : d < -3 ? '#c3cec1' : '#fff', .26); }
      if (e.hp < e.max && !e.dead) { const w = e.kind === 'dragon' ? 3 : 1; g.fillStyle = '#0b2528'; g.fillRect(-w / 2 - .03, .08, w + .06, .15); g.fillStyle = e.p ? '#8fbf4a' : '#d9463f'; g.fillRect(-w / 2, .11, w * e.hp / e.max, .09); }
      const s = says.get(e.id); if (s && t - s.at < 5) text(s.m.length > 42 ? s.m.slice(0, 40) + '…' : s.m, 0, -.45, '#fff');
    });
  }
}
const LINN = { x: 33.4, y: 46 };
const linnHere = () => me.story.ch > 2;
// Story spots still open in the current step.
const spots = () => { const s = me.story, st = stepOf(s); return st?.spots?.filter(o => !st.all || !s.seen.includes(o.at)) || []; };
const spotNear = r => spots().filter(o => far(SITES[o.at]) < r).sort((a, b) => far(SITES[a.at]) - far(SITES[b.at]))[0];
function questSpot() {
  const st = stepOf(me.story);
  if (st?.mob) return ents.get('s' + me.id) ? SITES.chalk : SITES.ditch;
  if (st) return SITES[spots().sort((a, b) => far(SITES[a.at]) - far(SITES[b.at]))[0].at];
  if (!me.quest.on || me.quest.n >= questAt(me.quest.i).n) return NPCS[0];
  return { slime: { x: 60, y: 44 }, boar: { x: 30, y: 48 }, wolf: { x: 62, y: 26 }, bones: { x: 95, y: 57 }, imp: { x: 56, y: 86 }, dragon: LAIR }[questAt(me.quest.i).mob];
}
function minimap() {
  if (!pos) return;
  mg.imageSmoothingEnabled = false; mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#1f7480'; mg.fillRect(0, 0, 240, 240);
  const z = 4.6; mg.setTransform(z, 0, 0, z, 120 - pos.x * z, 120 - pos.y * z); mg.drawImage(map, 0, 0);
  const d = (x, y, r, c) => { mg.fillStyle = '#0b2528'; mg.beginPath(); mg.arc(x, y, r + .5, 0, 7); mg.fill(); mg.fillStyle = c; mg.beginPath(); mg.arc(x, y, r, 0, 7); mg.fill(); };
  for (const e of ents.values()) if (e.id !== me.id) d(e.x, e.y, e.kind === 'dragon' ? 2 : .8, e.p ? '#a8e6ff' : '#ff6a5c');
  const q = questSpot(), a = Math.atan2(q.y - pos.y, q.x - pos.x), l = Math.min(23, Math.hypot(q.y - pos.y, q.x - pos.x)); d(pos.x + Math.cos(a) * l, pos.y + Math.sin(a) * l, 1.6, '#ffe05a');
  d(pos.x, pos.y, 1.3, '#fff');
}

// ---- interface ----
const setText = (e, v) => { if (e.textContent !== v) e.textContent = v; };
const bar = (s, v, max, label) => { $(s + ' i').style.transform = `scaleX(${Math.max(0, Math.min(1, v / max))})`; setText($(s + ' span'), label ?? `${v} / ${max}`); };
function hud() {
  setText($('#who'), `${me.name}, level ${me.lvl}`);
  bar('#vitals .hp', me.hp, me.maxhp, me.shield ? `${me.hp} / ${me.maxhp} +${me.shield}` : undefined); bar('#vitals .mp', me.mp, me.maxmp); bar('#vitals .xp', me.xp, me.need, me.lvl >= 20 ? 'Top level' : `${me.xp} / ${me.need} XP`);
  const q = questAt(me.quest.i), done = me.quest.n >= q.n, st = stepOf(me.story);
  setText($('#track'), st ? st.goal + (st.count ? `: ${me.story.n} of ${st.count}` : st.all ? `: ${me.story.seen.length} of ${st.spots.length}` : '') : !me.quest.on ? 'Act I is done. Maren has hunts for you' : done ? 'Done! Return to Elder Maren' : `${q.title}: ${me.quest.n} of ${q.n} ${MOBS[q.mob].plural}`);
  $('#fallen').hidden = !me.dead; if (me.dead) { chase = false; walkTo = null; }
  const pts = $('[data-open=hero]'); pts.classList.toggle('ready', me.points > 0); setText(pts, me.points > 0 ? `Hero +${me.points}` : 'Hero');
  if ($('#panel').open) render();
}
function buildActions() {
  const c = CLASSES[me.cls], act = (n, k, f) => { const b = make('button', { type: 'button' }, n, make('small', { textContent: k }), make('i')); 
    // Act on touch-down: iOS does not send clicks for a second finger while the first is steering.
    b.onpointerdown = e => { if (e.button === 0) { e.preventDefault(); f(); } };
    b.onclick = e => { if (e.detail === 0) f(); }; return b; };
  $('#actions').replaceChildren(act('Attack', 'Space', attack), act(c.skills[0].name, '1', () => useSkill(0)), act(c.skills[1].name, '2', () => useSkill(1)), act('Potion', 'Q', () => send({ t: 'potion' })),
    act('Step', 'Shift', () => send({ t: 'step' })), act(c.react.name, '3', () => send({ t: 'react' })));
}
let talkTo = null;
function cooldowns(ms) {
  if (!pos) return;
  const b = $('#actions').children, c = CLASSES[me.cls].skills, el = (ms - meAt) / 1000;
  b[5].disabled = me.lvl < REACT_LEVEL;
  [c[0].cd, c[1].cd, 8, STEP.cd, CLASSES[me.cls].react.cd].forEach((cd, i) => { b[i + 1].lastChild.style.transform = `scaleY(${Math.max(0, (me.cds[i] - el) / cd)})`; });
  const touch = coarse(); const lock = me.lvl < REACT_LEVEL && `Level ${REACT_LEVEL}`;
  ['Space', '1', '2', `Q, ${me.pot} left`, 'Shift', lock || '3'].forEach((k, i) => setText(b[i].children[0], touch ? i === 3 ? `${me.pot} left` : i === 5 && lock || '' : k));
  setText($('#zone'), ZONES[Math.hypot(pos.x - LAIR.x, pos.y - LAIR.y) < 9 ? 'ash' : zoneAt(pos.x, pos.y)] + (solo ? '' : `, ${online} online`));
  const foe = ents.get(me.foe); $('#foe').hidden = !foe;
  if (foe) { setText($('#foe strong'), `${MOBS[foe.kind].name}, level ${MOBS[foe.kind].lvl}`); bar('#foe', foe.hp, foe.max); }
  const spot = spotNear(2.4), npc = !spot && (NPCS.find(n => far(n) < 2.6) || (linnHere() && far(LINN) < 2.4 && { id: 'linn' }));
  talkTo = spot || npc || null; $('#talk').hidden = !talkTo || ($('#panel').open && !docked);
  if (spot) setText($('#talk'), stepOf(me.story).count ? `${spot.label} (${me.story.n} of ${stepOf(me.story).count})` : spot.label);
  else if (npc) setText($('#talk'), { elder: 'Talk to Elder Maren', trader: 'Trade with Osk', linn: 'Talk to Linn' }[npc.id]);
}
function talk() { if (talkTo) talkTo.at ? useSpot(talkTo) : open(talkTo.id); }
function useSpot(s) {
  const st = stepOf(me.story);
  if (st.count) return send({ t: 'story', step: st.id, spot: s.at });
  scene = { step: st, spot: s, ch: CHAPTERS[me.story.ch], heard: [], out: null }; open('scene');
}
$('#talk').onclick = talk;
$('#track').onclick = () => { walkTo = null; if (stepOf(me.story)) return open('journal'); note(me.quest.on && me.quest.n < questAt(me.quest.i).n ? questAt(me.quest.i).text : 'Follow the yellow dot on your map.'); };
function toggleChat() { const f = $('#say'); f.classList.toggle('on'); if (f.classList.contains('on')) $('#saybox').focus(); }
$('#chatbtn').onclick = toggleChat;
$('#say').onsubmit = e => { e.preventDefault(); const m = $('#saybox').value.trim(); if (m) send({ t: 'chat', m }); $('#saybox').value = ''; $('#say').classList.remove('on'); $('#saybox').blur(); };
$('#saybox').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { $('#say').classList.remove('on'); e.target.blur(); } };
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => open(b.dataset.open);

const ICON = {
  weapon: 'M20 2l2 2-11 13-3-3zM7 15l3 3-2 1-2 3-3-3 3-2z', armor: 'M8 2l4 3 4-3 6 4-3 5-2-1v12H7V10l-2 1-3-5z', charm: 'M12 9a6 6 0 110 13 6 6 0 010-13zM5 1h3l4 6 4-6h3l-6 9h-2z',
  potion: 'M9 1h6v3h-1v5a7 7 0 11-4 0V4H9z', cloak: 'M9 2h6l6 20-9-2-9 2z', aura: 'M12 1c1 6 7 8 7 14a7 7 0 01-14 0c0-3 2-4 3-7 1 2 2 2 2 4 2-3 1-7 2-11z', pet: 'M4 2l5 4h6l5-4v11c0 5-4 9-8 9s-8-4-8-9zM8 11v2h2v-2zm6 0v2h2v-2z' };
const RC = ['#d5ddd2', '#a6dc7c', '#7cc8ff', '#ffcf5a'];
function icon(k, c) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICON[k]); p.setAttribute('fill', c); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s; }
const btn = (label, msg, go, off) => { const b = make('button', { textContent: label, className: go ? 'go' : '', disabled: !!off }); b.onclick = () => send(msg); return b; };
const row = (ic, name, cls, sub, ...b) => make('div', { className: 'row' }, ic, make('div', {}, make('b', { textContent: name, className: cls }), make('small', { textContent: sub })), make('div', {}, ...b));
const para = (m, c = '') => make('p', { textContent: m, className: c });
const EFFECT = { weapon: n => `+${n} damage`, armor: n => `+${n} defence`, charm: n => `+${n * 3} health` };
const itemRow = (it, ...b) => { const cur = me.eq[it.slot], d = it.pow - (cur?.pow || 0); return row(icon(it.slot, RC[it.rar]), it.name, 'r' + it.rar, `${EFFECT[it.slot](it.pow)}${cur === it ? '' : d > 0 ? ', better' : d < 0 ? ', weaker' : ', same'}`, ...b); };
// The bite puzzle: w is a wide tooth, n a narrow one. Drawn the same way for the crust and the tokens.
function teeth(pattern, col, bg) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); let x = 6, d = '';
  for (const c of pattern) { const w = c === 'w' ? 26 : 12; d += `M${x} 0h${w}v14a${w / 2} 10 0 0 1-${w} 0z`; x += w + 5; }
  s.setAttribute('viewBox', '0 0 132 34'); s.setAttribute('class', 'teeth'); s.style.background = bg;
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('fill', col); s.append(p); return s;
}
let scene = null;
function storyEvent(m) {
  if (!scene || scene.step.id !== m.step) { // finished out in the world, not in a conversation
    if (m.step === 'lower') note('Thirteen. Then the water moves.');
    if (m.step === 'slime') note(m.choice === 'jar' ? 'A sample jar rolls out. There is a pipe number on it.' : 'It panics on the dry chalk and bolts, leaving a wet trail.');
    return;
  }
  const c = scene.spot.choices.find(c => c.id === m.choice);
  scene.out = { says: c.says, done: CHAPTERS.find(x => x.id === m.done) }; drawn = '';
  if (!c.says && !m.done) $('#panel').close(); else render();
}
const picture = (src, alt) => make('img', { src: `img/${src}.jpg`, alt, className: 'plate' });
function sceneBody() {
  const { spot, out, heard, ch } = scene, kids = [], f = me.story.flags, go = (l, fn, cls = 'go') => { const b = make('button', { textContent: l, className: cls }); b.onclick = fn; return b; };
  if (ch.n === 1 && spot.at !== 'elder' && !spot.art) kids.push(picture('square', 'The market square and its steaming well'));
  kids.push(para(out?.says || textOf(spot, f), 'speech'));
  if (out) {
    if (out.done) kids.push(make('div', { className: 'reward' }, make('b', { textContent: `Chapter ${out.done.n} complete` }), para(`${out.done.xp} XP, ${out.done.gold} gold and ${/^[AEIOU]/.test(out.done.gift) ? 'an' : 'a'} ${out.done.gift.toLowerCase()}.`),
      ...(out.done.n === 3 ? [para(`${CLASSES[me.cls].react.name} is unlocked. Use it with ${coarse() ? 'its new button' : 'the 3 key'}.`)] : [])));
    kids.push(go('Continue', () => $('#panel').close())); return kids;
  }
  if (spot.art === 'loaf') kids.push(make('div', { className: 'crust' }, make('b', { textContent: 'The bite in the crust' }), teeth('wwnwn', '#f6f0df', '#a8682f')));
  for (const h of heard) kids.push(para(h, 'answer'));
  for (const c of spot.choices) {
    if (c.reply && heard.includes(c.reply)) continue;
    const b = go(c.label, () => { const back = c.reply || c.wrong; if (back) { scene.heard = c.wrong ? [back] : [...heard, back]; drawn = ''; render(); } else send({ t: 'story', step: scene.step.id, spot: spot.at, choice: c.id }); }, c.reply ? '' : 'go');
    if (c.teeth) { b.prepend(teeth(c.teeth, '#5b4118', '#d9b65f')); b.className = 'token'; }
    kids.push(b);
  }
  if (spot.at === 'trader' || (spot.at === 'elder' && me.hunts)) kids.push(go(spot.at === 'trader' ? 'Trade instead' : 'Ask about hunts', () => { scene = null; open(spot.at); }, ''));
  return kids;
}
const LOOK = { linen: { osk: 'You gave the linen to Osk.', maren: 'You gave the linen to Maren.' }, slime: { trail: 'You led the slime over the chalk.', jar: 'You fought the slime for its sample jar.' }, pipe: { mark: 'You marked the pipe for repair.', plug: 'You took the plug to the mill.' }, rope: { linn: 'You hauled up Linn, and the seed was lost.', seed: 'You saved the seed, and Linn broke her wrist.' } };
const PANELS = {
  scene: () => [scene.spot.who, sceneBody(), true],
  linn: () => ['Linn', [para(REMARKS.linn(me.story.flags), 'speech')], true],
  journal: () => { const s = me.story, f = s.flags, mine = { loaf: ['linen'], rain: ['slime', 'pipe'], rope: ['rope'] };
    return ['Journal', [para('The Drowned Bell, Act I', 'act'), ...CHAPTERS.map((c, i) => { const st = i === s.ch && stepOf(s);
      return make('section', { className: i > s.ch ? 'chapter later' : 'chapter' }, make('i', { textContent: c.n }), make('div', {}, make('h3', { textContent: i > s.ch ? 'Not yet told' : c.title }), make('small', { textContent: `${c.place}, ${c.xp} XP${i < s.ch ? ', finished' : ''}` }),
        ...mine[c.id].filter(k => f[k]).map(k => para(LOOK[k][f[k]])), ...(st ? [make('b', { textContent: st.goal })] : []))); }),
      para(s.ch > 2 ? 'Chapter 4 is still being written. Maren has hunts for you in the meantime.' : 'Follow the yellow dot on the map to the next step.', 'fine')], true]; },
  hero: () => { portrait?.set(me.cls, me.form, me.look, gearOf(me)); setTimeout(() => portrait?.start()); const pct = n => Math.round(n * 100) + '%';
    return ['Hero', [...(portrait ? [portrait.canvas] : []), para(`${me.name}, level ${me.lvl} ${CLASSES[me.cls].name.toLowerCase()}`, 'who'),
      make('dl', { className: 'stats' }, ...[['Health', me.maxhp], ['Mana', me.maxmp], ['Damage', me.dmg], ['Defence', me.def], ['Critical', pct(me.crit)], ['Skill power', pct(me.power)]].map(([k, v]) => make('div', {}, make('dt', { textContent: k }), make('dd', { textContent: v })))),
      para(me.points ? `You have ${me.points} ${me.points === 1 ? 'point' : 'points'} to place.` : me.lvl < 20 ? 'You get 2 points to place at every level.' : 'All points placed.', me.points ? 'points' : 'fine'),
      ...Object.entries(ATTR).map(([k, a]) => { const n = me.attr[k] || 0, b = btn('+', { t: 'raise', k }, me.points > 0, !me.points || n >= ATTR_MAX); b.setAttribute('aria-label', `Raise ${a.name}`); b.classList.add('plus'); return make('div', { className: 'row attr' }, make('strong', { textContent: n }), make('div', {}, make('b', { textContent: a.name }), make('small', { textContent: `${a.blurb}. ${a.each} each` })), make('div', {}, b)); }),
      ...(spent(me) ? [far(NPCS.find(n => n.id === 'elder')) < 3 ? btn(`Reset level points, ${respecCost(me)} gold`, { t: 'respec' }, false, me.gold < respecCost(me)) : para('Stand beside Elder Maren in town to reset your points for gold.', 'fine')] : []),
      go('Change how you look', () => open('looks'))]]; },
  looks: () => ['Your look', [...(portrait ? [portrait.canvas] : []), ...looks(draft ||= { ...me.form }, me.cls, () => portrait?.set(me.cls, draft, me.look, gearOf(me))), go('Save this look', () => { send({ t: 'restyle', form: draft }); draft = null; open('hero'); }, 'go')]],
  bag: () => ['Bag', [
    make('p', { className: 'sum' }, ...[`${me.gold} gold`, `${me.dmg} damage`, `${me.def} defence`, `${me.bag.length} of 20 full`].map(m => make('span', { textContent: m }))),
    ...['weapon', 'armor', 'charm'].map(s => me.eq[s] ? itemRow(me.eq[s], make('span', { textContent: 'Worn', className: 'fine' })) : row(icon(s, '#4b7773'), `No ${s}`, '', 'Defeat monsters to find one')),
    ...me.bag.map(it => itemRow(it, btn('Wear', { t: 'equip', id: it.id }, true))),
    ...(me.chest.length ? [make('b', { textContent: 'Your chest' }), para('Finds land here when your bag is full. Nothing is ever lost.', 'fine'), ...me.chest.map(it => itemRow(it, btn('Take', { t: 'unchest', id: it.id }, false, me.bag.length >= 20)))] : [])]],
  trader: () => ['Osk the trader', [para(REMARKS.trader(me.story.flags), 'speech'), para(`You have ${me.gold} gold.`),
    row(icon('potion', '#ff7a8c'), 'Healing potion', '', `Restores 45% health. You have ${me.pot}.`, btn(`Buy, ${POTION_PRICE} gold`, { t: 'buyPotion' }, true, me.gold < POTION_PRICE)),
    ...me.bag.map(it => itemRow(it, btn(`Sell, ${sellPrice(it)}`, { t: 'sell', id: it.id })))]],
  elder: () => { if (!me.hunts) return ['Elder Maren', [para(REMARKS.elder(me.story.flags), 'speech')], true]; const q = questAt(me.quest.i), done = me.quest.n >= q.n; return ['Elder Maren', [para(REMARKS.elder(me.story.flags), 'speech'), make('b', { textContent: q.title }), para(done && me.quest.on ? 'You did it. The town sleeps easier tonight.' : q.text),
    para(`Defeat ${q.n} ${MOBS[q.mob].plural}${me.quest.on ? ` (${me.quest.n} so far)` : ''}. Reward: ${q.xp} XP and ${q.gold} gold.`, 'fine'),
    ...(!me.quest.on ? [btn('Accept quest', { t: 'quest' }, true)] : done ? [btn('Collect reward', { t: 'quest' }, true)] : [])]]; },
  wardrobe: () => ['Wardrobe', [picture('loom', 'A heron cloak and a fox beside a loom'), para(`You have ${me.embers} embers.`), para(solo ? 'Looks only: nothing here makes you stronger. These are free test embers, and no real money is involved.' : 'Looks only: nothing here makes you stronger.', 'fine'),
    ...Object.entries(COSMETICS).map(([id, c]) => { const own = me.owned.includes(id), on = me.look[c.slot] === id; return row(icon(c.slot, c.color), c.name, '', own ? on ? 'Wearing now' : 'Owned' : c.earned || `${c.price} embers`, c.earned && !own ? make('span', { className: 'fine', textContent: 'Earn it' }) : btn(own ? on ? 'Take off' : 'Wear' : 'Get', { t: 'cosmetic', id }, !own, !own && me.embers < c.price)); })]],
  help: () => ['How to play', [para('Tap or click the ground to walk, or hold to keep moving. On a tablet or unfolded phone you can also drag your left thumb to steer. On a keyboard use WASD or the arrow keys.'), para('Tap a monster, or press Attack, to walk up and fight it. Attacks repeat by themselves; skills and potions are up to you.'), para('The yellow dot on the map is your next quest. Monsters named in red are much stronger than you.'), para('A dotted shape on the ground means a heavy hit is coming. Step moves you out of it. At level 4 you also unlock a class reaction.'), para('Every level gives you 2 points to place in the Hero panel. Stand beside Elder Maren and open Hero to reset them for gold.'), para('Town is safe and heals you quickly. If you fall, you wake there and lose nothing.'), para('Keys: Space attack, 1 and 2 skills, Q potion, Shift sidestep, 3 class reaction, Tab next target, E talk, J journal, C hero, B bag, Enter chat.', 'fine')]],
};
const go = (l, f, cls = '') => { const b = make('button', { type: 'button', textContent: l, className: cls }); b.onclick = f; return b; };
// ---- looks: shared by the creator and the Hero panel ----
let draft = null;
const HATS = { warrior: 'Helm', ranger: 'Hood', mage: 'Hat' };
function looks(f, cls, changed) {
  const chips = { build: ['Slim', 'Medium', 'Broad'], hair: ['None', 'Short', 'Swept', 'Long', 'Bun', 'Curls', 'Braid'], beard: ['None', 'Short', 'Full', 'Braided'], hat: ['Off', 'On'], real: ['Detailed', 'Custom'] }, colours = { skin: SKIN, tint: TINT, dye: DYES };
  const rows = [...(cls === 'warrior' && portrait ? [['real', 'Style']] : []), ['build', 'Build'], ['skin', 'Skin'], ['hair', 'Hair'], ['tint', 'Hair colour'], ['beard', 'Beard'], ['dye', 'Clothes'], ['hat', HATS[cls]]].map(([k, name]) => {
    const list = make('div', { className: colours[k] ? 'swatches' : 'chips' }); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', name);
    const mark = () => [...list.children].forEach((b, i) => b.setAttribute('aria-checked', f[k] === (k === 'real' ? 1 - i : i)));
    (colours[k] || chips[k]).forEach((v, i) => { const b = make('button', { type: 'button' }); b.setAttribute('role', 'radio'); if (colours[k]) { b.style.setProperty('--c', v || { warrior: '#8f3a2c', ranger: '#5d7038', mage: '#33567f' }[cls]); b.setAttribute('aria-label', `${name} ${i + 1}`); } else b.textContent = v;
      b.onclick = () => { f[k] = k === 'real' ? 1 - i : i; if (k === 'real') fit(); if ((k === 'hair' || k === 'tint') && f.hat) { f.hat = 0; list.closest('.looks,#body')?.querySelectorAll('[data-k=hat] button').forEach((x, j) => x.setAttribute('aria-checked', !j)); } mark(); changed(); }; list.append(b); });
    mark(); const r = make('div', { className: 'look' }, make('b', { textContent: name }), list); r.dataset.k = k; return r;
  });
  // The detailed warrior has a sculpted face and body, so only some choices apply.
  const fit = () => rows.forEach(r => { r.hidden = cls === 'warrior' && !!portrait && !!f.real && ['build', 'hair', 'tint', 'beard'].includes(r.dataset.k); }); fit(); return rows;
}
let shown = null, drawn = '';
function open(k) { if (!me) return; if (k !== 'looks') draft = null; shown = k; drawn = ''; keys.clear(); walkTo = null; if (!$('#panel').open) showPanel(); render(); }
// On a spread screen the panel takes one side of the fold and the game stays live on the other.
function showPanel() { docked = !!spread; document.body.toggleAttribute('data-docked', docked); endStick(); docked ? $('#panel').show() : $('#panel').showModal(); }
$('#panel').addEventListener('close', () => { if ($('#panel').open) return; docked = false; document.body.removeAttribute('data-docked'); });
addEventListener('keydown', e => { if (e.key === 'Escape' && docked) $('#panel').close(); });
function render() {
  const sig = JSON.stringify([shown, me.gold, me.pot, me.bag, me.chest, me.eq, me.quest, me.story, me.hunts, me.lvl, me.embers, me.owned, me.look, me.dmg, me.maxhp, me.maxmp, me.def, me.attr, me.points, me.form, me.gold, far(NPCS.find(n => n.id === 'elder')) < 3]);
  if (sig === drawn) return; drawn = sig;
  if (shown === 'looks' && $('#body .look')) return; // do not disturb a look being tried on
  const y = $('#panel').scrollTop, same = $('#panel').dataset.shown === shown; $('#panel').dataset.shown = shown;
  const [h, kids, paper] = PANELS[shown](); $('#panel').classList.toggle('paper', !!paper); $('#panel h2').textContent = h; $('#body').replaceChildren(...kids); $('#panel').scrollTop = same ? y : 0;
}
$('#shut').onclick = () => $('#panel').close();
$('#panel').onclick = e => { if (!docked && e.target === $('#panel')) $('#panel').close(); };

// ---- title screen ----
let cls = 'warrior', form = cleanForm({ real: 1 }); // new warriors start with the detailed model
const portrait = createPortrait();
const cards = Object.entries(CLASSES).map(([id, c]) => {
  const cv = make('canvas', { width: 168, height: 168 }), x = cv.getContext('2d'); if (portrait) portrait.card(id, form, x, 168); else { x.scale(76, 76); drawHero(x, { cls: id, x: 1.08, y: 2, face: 1 }, 0); }
  const b = make('button', { type: 'button' }, cv, make('b', { textContent: c.name }), make('small', { textContent: c.blurb })); b.setAttribute('role', 'radio');
  b.onclick = () => { cls = id; pick(); }; b.dataset.id = id; return b;
});
const pick = () => cards.forEach(b => b.setAttribute('aria-checked', b.dataset.id === cls));
// Second step: how the hero looks.
function maker(on) {
  $('#title').classList.toggle('making', on); $('#maker').hidden = !on; $('#brand').hidden = $('#join').hidden = on; if (!on) return;
  $('#makename').textContent = $('#name').value.trim(); const show = () => portrait?.set(cls, form);
  const fill = () => { $('#looks').replaceChildren(...looks(form, cls, show)); show(); }; fill();
  if (portrait) { $('#mirror').append(portrait.canvas); portrait.start(); portrait.act(); }
  $('#dice').onclick = () => { for (const [k, [n]] of Object.entries(FORM)) if (k !== 'real') form[k] = Math.floor(Math.random() * n); fill(); portrait?.act(); }; $('#title').scrollTop = 0; $('#play').focus({ preventScroll: true });
}
$('#back').onclick = () => maker(false);
$('#classes').append(...cards); pick();
if (portrait) loadDetail().then(ok => { if (!ok || playing || !$('#maker').hidden) return; const x = cards[0].querySelector('canvas').getContext('2d'); x.clearRect(0, 0, 168, 168); portrait.card('warrior', form, x, 168); });
const saved = () => { const v = store.get(KEY); if (!v) return null; if (!solo) return { token: v }; try { return { profile: JSON.parse(v) }; } catch { return null; } };
function showResume() { const s = saved(), b = $('#resume'); b.hidden = !s; b.disabled = false; if (s) b.textContent = s.profile ? `Continue as ${s.profile.name}, level ${s.profile.lvl}` : 'Continue with your saved hero'; b.className = s ? 'go' : 'quiet'; $('#next').className = s ? '' : 'go'; }
const start = join => { $('#joinmsg').textContent = $('#makemsg').textContent = ''; $('#play').disabled = $('#resume').disabled = true; connect(join).catch(() => { $('#joinmsg').textContent = 'Could not start the game. Reload to try again.'; $('#play').disabled = false; }); };
$('#join').onsubmit = e => {
  e.preventDefault(); const name = $('#name').value.trim().replace(/ +/g, ' ');
  if (!/^[A-Za-z][A-Za-z ]{1,14}$/.test(name)) { $('#joinmsg').textContent = 'Names are 2 to 15 letters.'; $('#name').focus(); return; }
  $('#joinmsg').textContent = ''; maker(true);
};
$('#play').onclick = () => start({ name: $('#name').value.trim().replace(/ +/g, ' '), cls, form });
$('#resume').onclick = () => { const s = saved(); if (s) start(s); };
showResume();
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ name: $('#name').value, cls, form, profile: playing && solo ? profile : null }));
hot?.ready?.(d => { if (!d) return; if (d.name) $('#name').value = d.name; if (CLASSES[d.cls]) { cls = d.cls; pick(); } form = cleanForm(d.form); if (d.profile && solo) start({ profile: d.profile }); });
requestAnimationFrame(frame);
