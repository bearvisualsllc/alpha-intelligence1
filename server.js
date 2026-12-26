import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Game, newProfile } from './public/shared/game.js';
import { CLASSES } from './public/shared/rules.js';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const sha = s => createHash('sha256').update(s).digest('hex');

export async function startServer({ port = 8080, db = 'data/game.db', testEmbers = 0, perIp = 8, maxPlayers = 200 } = {}) {
  if (db !== ':memory:') await mkdir(path.dirname(db), { recursive: true });
  const sql = new DatabaseSync(db);
  sql.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, name TEXT UNIQUE COLLATE NOCASE NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ledger (ref TEXT PRIMARY KEY, player INTEGER NOT NULL, embers INTEGER NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS journey (player INTEGER NOT NULL, step TEXT NOT NULL, choice TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
  const q = {
    byToken: sql.prepare('SELECT id, data FROM players WHERE token = ?'),
    byId: sql.prepare('SELECT id, data FROM players WHERE id = ?'),
    add: sql.prepare('INSERT INTO players (token, name, data) VALUES (?, ?, ?)'),
    save: sql.prepare('UPDATE players SET data = ? WHERE id = ?'),
    pay: sql.prepare('INSERT OR IGNORE INTO ledger (ref, player, embers) VALUES (?, ?, ?)'),
  };
  // One row per finished story step, by player number only. This is what the first playtest needs to count.
  const journey = sql.prepare('INSERT INTO journey (player, step, choice) VALUES (?, ?, ?)');
  const save = ({ dbId, ...data }) => q.save.run(JSON.stringify(data), dbId);
  const game = new Game({ save, log: (prof, step, choice) => journey.run(prof.dbId, step, choice) });
  const online = new Map(); // dbId -> { ws, player }

  // Call this from a verified payment webhook. `ref` is the payment id, so a repeated webhook pays once.
  function credit(dbId, embers, ref) {
    if (!Number.isInteger(embers) || embers <= 0) throw new Error('bad amount');
    const row = q.byId.get(dbId);
    if (!row) throw new Error('no such player');
    sql.exec('BEGIN');
    try {
      const fresh = q.pay.run(ref, dbId, embers).changes > 0;
      const live = online.get(dbId)?.player;
      if (fresh && live) { game.persist(live); save({ ...live.prof, embers: live.embers + embers }); }
      else if (fresh) { const data = JSON.parse(row.data); save({ ...data, dbId, embers: data.embers + embers }); }
      sql.exec('COMMIT');
      if (fresh && live) { live.embers += embers; live.dirty = true; }
      return fresh;
    } catch (e) { sql.exec('ROLLBACK'); throw e; }
  }

  const server = http.createServer(async (req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (url === '/health') return res.end(JSON.stringify({ ok: true, players: game.players.size }));
    if (url === '/config.js') return res.writeHead(200, { 'content-type': TYPES['.js'] }).end("export const MODE = 'online';\n");
    try {
      const file = path.join(ROOT, path.normalize(decodeURIComponent(url === '/' ? '/index.html' : url)));
      if (!file.startsWith(ROOT) || !TYPES[path.extname(file)]) throw 0;
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
  const ips = new Map();
  wss.on('connection', (ws, req) => {
    const ip = req.socket.remoteAddress, count = (ips.get(ip) || 0) + 1;
    ips.set(ip, count);
    let dbId, player, budget = 60, last = Date.now();
    const send = o => {
      if (ws.readyState !== 1) return;
      if (ws.bufferedAmount > 1e6) return ws.terminate(); // hopelessly behind
      ws.send(JSON.stringify(o));
    };
    const refuse = m => send({ t: 'refused', m });
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      const n = ips.get(ip) - 1; n ? ips.set(ip, n) : ips.delete(ip);
      if (player) { game.leave(player.id); if (online.get(dbId)?.ws === ws) online.delete(dbId); }
    });
    if (count > perIp) { refuse('Too many connections from your network.'); return ws.close(); }

    ws.on('message', raw => {
      const now = Date.now();
      budget = Math.min(60, budget + (now - last) * .04) - 1; last = now;
      if (budget < 0) return ws.close(1008, 'Too many messages');
      let msg; try { msg = JSON.parse(raw); } catch { return; }
      if (player) return game.handle(player.id, msg);
      if (msg?.t !== 'join') return;
      if (game.players.size >= maxPlayers) return refuse('The island is full. Try again soon.');

      let row = typeof msg.token === 'string' ? q.byToken.get(sha(msg.token)) : null, token;
      if (!row) {
        if (msg.token) return send({ t: 'refused', m: 'That character was not found. Make a new one.', forget: true });
        const name = String(msg.name ?? '').trim().replace(/ +/g, ' ');
        if (!/^[A-Za-z][A-Za-z ]{1,14}$/.test(name)) return refuse('Names are 2 to 15 letters.');
        if (typeof msg.cls !== 'string' || !Object.hasOwn(CLASSES, msg.cls)) return refuse('Pick a class.');
        token = randomBytes(24).toString('base64url');
        try { q.add.run(sha(token), name, JSON.stringify(newProfile(name, msg.cls, testEmbers, msg.form))); }
        catch { return refuse('That name is taken.'); }
        row = q.byToken.get(sha(token));
      }
      dbId = row.id;
      const old = online.get(dbId);
      if (old) { // same character opened elsewhere: the newest window wins
        game.leave(old.player.id); old.kick(); row = q.byId.get(dbId);
      }
      player = game.join({ ...JSON.parse(row.data), dbId }, send);
      online.set(dbId, { ws, player, kick() { player = null; refuse('You joined from another window.'); ws.close(); } });
      send({ t: 'welcome', id: player.id, token });
    });
  });

  let then = performance.now();
  const loop = setInterval(() => { const t = performance.now(); game.tick(Math.min(.2, (t - then) / 1000)); then = t; }, 66);
  const ping = setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) ws.terminate(); else { ws.isAlive = false; ws.ping(); } } }, 30000);
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, ok); });

  return { port: server.address().port, game, credit, async close() {
    clearInterval(loop); clearInterval(ping);
    for (const p of [...game.players.values()]) game.leave(p.id);
    for (const ws of wss.clients) ws.terminate();
    wss.close(); await new Promise(r => server.close(r)); sql.close();
  } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer({ port: +process.env.PORT || 8080, db: process.env.DB || 'data/game.db', testEmbers: +process.env.TEST_EMBERS || 0 });
  console.log(`Hollowmere is running at http://localhost:${s.port}`);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await s.close(); process.exit(0); });
}
