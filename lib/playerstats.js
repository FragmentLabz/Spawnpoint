// Player stats: who plays, how much, and when.
//  - Minecraft's own stats files (world/stats/<uuid>.json) give lifetime playtime, deaths, kills,
//    blocks mined and distance, including everything from before Spawnpoint was used.
//  - Spawnpoint keeps its own session log (join/leave times) for "last seen" and activity by day.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const props = require('./properties');

const DAY = 86400000;
const KEEP_SESSIONS = 200; // per player
const KEEP_DAYS = 120;

class SessionLog {
  /** @param dir folder for the log files (one per server folder) */
  constructor(dir) {
    this.dir = dir;
    this.serverDir = null;
    this.file = null;
    this.data = { players: {} };
    this.online = new Map(); // lower name -> start ms
    this.saveTimer = null;
  }

  /** Switch to the log for this server folder (call when the server folder changes). */
  use(serverDir) {
    if (!serverDir || serverDir === this.serverDir) return;
    this.closeAll();
    this.serverDir = serverDir;
    this.file = path.join(this.dir, `${crypto.createHash('sha1').update(path.resolve(serverDir).toLowerCase()).digest('hex').slice(0, 12)}.json`);
    try {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (!this.data.players) this.data = { players: {} };
    } catch {
      this.data = { players: {} };
    }
    // Sessions left open by a crash of Spawnpoint itself end at their last heartbeat.
    for (const p of Object.values(this.data.players)) {
      if (p.open) {
        this.addSession(p, p.open, Math.max(p.open, p.lastSeen || p.open));
        delete p.open;
      }
    }
    this.save();
  }

  rec(name) {
    const key = name.toLowerCase();
    return (this.data.players[key] ||= { name, firstSeen: Date.now(), lastSeen: 0, playMs: 0, sessions: [] });
  }

  addSession(p, start, end) {
    if (end - start < 1000) return;
    p.playMs = (p.playMs || 0) + (end - start);
    p.sessions = [...(p.sessions || []), [start, end]].filter((s) => s[1] > Date.now() - KEEP_DAYS * DAY).slice(-KEEP_SESSIONS);
    p.lastSeen = Math.max(p.lastSeen || 0, end);
  }

  /** Call with the current online players whenever the server's player list changes. */
  update(names, now = Date.now()) {
    if (!this.file) return;
    const current = new Set(names.map((n) => n.toLowerCase()));
    for (const n of names) {
      const key = n.toLowerCase();
      if (!this.online.has(key)) {
        this.online.set(key, now);
        const p = this.rec(n);
        p.name = n; // keep the newest capitalisation
        p.open = now;
        p.lastSeen = now;
        p.joins = (p.joins || 0) + 1;
      }
    }
    for (const [key, start] of [...this.online]) {
      if (!current.has(key)) {
        this.online.delete(key);
        const p = this.data.players[key];
        if (p) {
          this.addSession(p, start, now);
          delete p.open;
        }
      }
    }
    this.saveSoon();
  }

  /** Everyone leaves (server stopped or crashed). */
  closeAll(now = Date.now()) {
    if (!this.online.size) return;
    this.update([], now);
    this.save();
  }

  /** Every minute while people are on, so a power cut loses at most a minute. */
  heartbeat(now = Date.now()) {
    if (!this.online.size) return;
    for (const key of this.online.keys()) {
      const p = this.data.players[key];
      if (p) p.lastSeen = now;
    }
    this.saveSoon();
  }

  saveSoon() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 2000);
  }

  save() {
    clearTimeout(this.saveTimer);
    if (!this.file) return;
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data));
      fs.renameSync(this.file + '.tmp', this.file);
    } catch { /* best effort */ }
  }
}

// ---------------------------------------------------------------- Minecraft's stats files

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

const strip = (k) => String(k).replace(/^minecraft:/, '');
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const top = (o) => {
  let best = null;
  for (const [k, v] of Object.entries(o || {})) if (!best || v > best.n) best = { id: strip(k), n: v };
  return best;
};

/** One entry per stats file: { uuid, name, playMs, deaths, mobKills, playerKills, mined, distanceM, jumps, ... } */
function worldStats(serverDir) {
  let level = 'world';
  try {
    level = props.read(serverDir).values['level-name'] || 'world';
  } catch { /* defaults */ }
  const dir = path.join(serverDir, level, 'stats');
  const names = new Map();
  for (const e of readJson(path.join(serverDir, 'usercache.json')) || []) if (e?.uuid && e?.name) names.set(e.uuid.toLowerCase(), e.name);
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => /^[0-9a-f-]{36}\.json$/i.test(f));
  } catch {
    return [];
  }
  return files.map((f) => {
    const uuid = f.slice(0, 36).toLowerCase();
    const j = readJson(path.join(dir, f));
    const st = (() => {
      try {
        return fs.statSync(path.join(dir, f)).mtimeMs;
      } catch {
        return 0;
      }
    })();
    const s = j?.stats || {};
    const c = s['minecraft:custom'] || {};
    const ticks = c['minecraft:play_time'] ?? c['minecraft:play_one_minute'] ?? 0;
    const cm = Object.entries(c).filter(([k]) => /_one_cm$/.test(k) && !/fall_one_cm/.test(k)).reduce((a, [, v]) => a + (Number(v) || 0), 0);
    return {
      uuid,
      name: names.get(uuid) || null,
      playMs: Math.round((ticks / 20) * 1000),
      deaths: c['minecraft:deaths'] || 0,
      mobKills: c['minecraft:mob_kills'] || 0,
      playerKills: c['minecraft:player_kills'] || 0,
      jumps: c['minecraft:jump'] || 0,
      distanceM: Math.round(cm / 100),
      mined: sum(s['minecraft:mined']),
      crafted: sum(s['minecraft:crafted']),
      placed: sum(s['minecraft:used']),
      topMined: top(s['minecraft:mined']),
      topKilled: top(s['minecraft:killed']),
      topKilledBy: top(s['minecraft:killed_by']),
      savedAt: st,
    };
  });
}

/**
 * Everyone who has played, newest first, combining both sources.
 * @param online names online right now
 */
function summary(serverDir, log, online = [], now = Date.now()) {
  const byName = new Map();
  const get = (name) => {
    const key = name.toLowerCase();
    if (!byName.has(key)) byName.set(key, { name, uuid: null, playMs: 0, lastSeen: 0, firstSeen: null, online: false, sessions: 0, days: [], stats: null });
    return byName.get(key);
  };
  const unnamed = [];
  for (const w of worldStats(serverDir)) {
    if (!w.name) {
      unnamed.push(w);
      continue;
    }
    const p = get(w.name);
    p.uuid = w.uuid;
    p.stats = w;
    p.playMs = w.playMs;
    p.lastSeen = Math.max(p.lastSeen, w.savedAt);
  }
  const onlineSet = new Set(online.map((n) => n.toLowerCase()));
  const since = now - 14 * DAY;
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  for (const r of Object.values(log?.data?.players || {})) {
    const p = get(r.name);
    const sessions = [...(r.sessions || [])];
    const openStart = log.online.get(r.name.toLowerCase());
    if (openStart) sessions.push([openStart, now]);
    const tracked = sessions.reduce((a, [s, e]) => a + (e - s), 0);
    // Stats files are only written on save, so for someone on right now our own count can be ahead.
    p.playMs = Math.max(p.playMs, r.playMs + (openStart ? now - openStart : 0), tracked);
    p.lastSeen = Math.max(p.lastSeen, r.lastSeen || 0, openStart ? now : 0);
    p.firstSeen = r.firstSeen || null;
    p.sessions = r.joins || (r.sessions || []).length;
    // Hours per day for the last 14 days (oldest first)
    const days = new Array(14).fill(0);
    for (const [s, e] of sessions) {
      if (e < since) continue;
      for (let i = 0; i < 14; i++) {
        const d0 = dayStart.getTime() - (13 - i) * DAY;
        const d1 = d0 + DAY;
        const overlap = Math.min(e, d1) - Math.max(s, d0);
        if (overlap > 0) days[i] += overlap;
      }
    }
    p.days = days;
    p.weekMs = days.slice(7).reduce((a, b) => a + b, 0);
  }
  for (const n of online) {
    const p = get(n);
    p.lastSeen = now;
  }
  for (const p of byName.values()) p.online = onlineSet.has(p.name.toLowerCase());
  const players = [...byName.values()].sort((a, b) => b.online - a.online || b.lastSeen - a.lastSeen);
  // Server-wide activity by day
  const days = new Array(14).fill(0);
  for (const p of players) p.days.forEach((v, i) => (days[i] += v));
  return {
    players,
    unnamed: unnamed.length,
    totals: {
      players: players.length,
      playMs: players.reduce((a, p) => a + p.playMs, 0),
      weekMs: players.reduce((a, p) => a + (p.weekMs || 0), 0),
      days,
      tracking: !!log?.file,
    },
  };
}

module.exports = { SessionLog, worldStats, summary };
