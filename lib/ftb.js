// FTB packs. FTB doesn't publish server zips: each pack has a small official installer that fetches the
// files from FTB's servers. We list packs from FTB's public API, run that installer (hidden) in a temp
// folder to get the files, then hand over to serverpack.js, which sets up the loader and keeps your world.
// Nothing in the server folder is touched until every file has downloaded.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const http = require('./http');

const API = 'https://api.feed-the-beast.com/v1/modpacks/public/modpack';
const LOADERS = ['forge', 'neoforge', 'fabric'];
const cache = new Map();
const running = new Set();
process.on('exit', () => running.forEach((p) => p.kill()));

async function cached(key, fn, ttl = 10 * 60 * 1000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

const getPack = (id) => cached(`pack:${Number(id)}`, async () => {
  const p = await http.getJson(`${API}/${Number(id)}`);
  if (p.status === 'error' || !p.id) throw new Error(p.message || "FTB doesn't have that pack");
  return p;
});

/** Newest full release (highest ID), falling back to the newest beta/alpha. */
function newestVersion(pack) {
  const list = (pack.versions || []).filter((v) => !v.private).sort((a, b) => b.id - a.id);
  return list.find((v) => String(v.type).toLowerCase() === 'release') || list[0] || null;
}

function targets(version) {
  const t = version?.targets || [];
  const loader = t.find((x) => x.type === 'modloader');
  return {
    mcVersion: t.find((x) => x.type === 'game' && x.name === 'minecraft')?.version || null,
    loader: loader ? String(loader.name).toLowerCase() : null,
    loaderVersion: loader?.version || null,
  };
}

function toHit(p) {
  const art = (p.art || []).find((a) => a.type === 'square') || (p.art || [])[0];
  const v = newestVersion(p);
  return {
    id: p.id,
    title: p.name,
    description: p.synopsis || '',
    author: (p.authors || []).map((a) => a.name).filter(Boolean).join(', ') || 'FTB',
    iconUrl: /^https:/.test(art?.url || '') ? art.url : null,
    label: v ? `${v.name} · Minecraft ${targets(v).mcVersion || '?'}` : (p.tags || []).map((t) => t.name).find((n) => /^\d+\.\d+/.test(n)) || '',
  };
}

/** Search FTB's packs, or with no query, their newest packs with the most played first. */
async function search(query = '') {
  const q = String(query).trim();
  if (q) {
    const r = await http.getJson(`${API}/search/20/detailed/?term=${encodeURIComponent(q)}&platform=modpacksch`);
    return { hits: (r.packs || []).filter((p) => !p.private && (!p.provider || p.provider === 'ftb')).map(toHit) };
  }
  return cached('newest', async () => {
    const { packs = [] } = await http.getJson(`${API}/all`);
    const got = await Promise.allSettled(packs.slice(0, 12).map(getPack));
    const ok = got.filter((r) => r.status === 'fulfilled').map((r) => r.value).filter((p) => !p.private && LOADERS.includes(targets(newestVersion(p)).loader));
    if (!ok.length && packs.length) throw got.find((r) => r.status === 'rejected')?.reason || new Error("Couldn't load FTB's packs");
    return { hits: ok.sort((a, b) => (b.plays_14d || 0) - (a.plays_14d || 0)).map(toHit) };
  });
}

/** What would be installed. Downloads nothing but the pack's details. */
async function readPack(packId) {
  const p = await getPack(packId);
  const v = newestVersion(p);
  if (!v) throw new Error(`${p.name} has no versions to install`);
  // The file list is only for the mod count and progress bar, so carry on without it.
  const detail = await http.getJson(`${API}/${p.id}/${v.id}`, { timeoutMs: 45000 }).catch(() => null);
  const files = (detail?.files || []).filter((f) => !f.clientonly);
  const t = targets(v);
  return {
    kind: 'ftb',
    packId: p.id,
    versionId: v.id,
    fileCount: files.length,
    info: {
      name: p.name,
      version: v.name,
      type: t.loader,
      mcVersion: t.mcVersion,
      loaderVersion: t.loaderVersion,
      modCount: files.filter((f) => /(^|\/)mods\/?$/.test(String(f.path || '').replace(/^\.\//, '')) && /\.jar$/i.test(f.name)).length,
      recommendedMB: v.specs?.recommended || detail?.specs?.recommended || 0,
    },
  };
}

function countFiles(dir) {
  let n = 0;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  for (const e of entries) n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
  return n;
}

function runInstaller(exe, args, cwd, log) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(p);
    const tail = [];
    const onData = (d) => d.toString().split(/[\r\n]+/).forEach((raw) => {
      const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').trim();
      if (!line || /^[\s█▀▄░▒▓─-]+$/.test(line)) return;
      tail.push(line);
      if (tail.length > 40) tail.shift();
      if (/error|fatal|failed/i.test(line)) log(`  ${line}`);
    });
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    p.on('error', (e) => { running.delete(p); reject(new Error(`Couldn't run FTB's installer: ${e.message}`)); });
    p.on('close', (code) => {
      running.delete(p);
      if (code === 0) return resolve();
      const why = tail.filter((l) => /error|fatal|failed/i.test(l)).pop() || tail[tail.length - 1] || `it exited with code ${code}`;
      reject(new Error(`FTB's installer couldn't finish: ${why.slice(0, 220)}. Your server hasn't been changed.`));
    });
  });
}

/** Fetch the pack's server files into a temp folder. Returns a pack for serverpack.installServerPack. */
async function fetchFiles(pack, { log = () => {}, onProgress = () => {} } = {}) {
  const { packId, versionId, fileCount, info } = pack;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-ftb-'));
  let timer;
  try {
    const win = process.platform === 'win32';
    const exe = path.join(tmp, `serverinstall_${packId}_${versionId}${win ? '.exe' : ''}`);
    const root = path.join(tmp, 'server');
    log(`Getting ${info.name} ${info.version} from FTB…`);
    await http.download(`${API}/${packId}/${versionId}/server/${win ? 'windows' : 'linux'}`, exe,
      (got, total) => onProgress({ text: "Downloading FTB's installer", got, total }));
    if (!win) fs.chmodSync(exe, 0o755);
    const text = `Downloading ${info.name}`;
    onProgress({ text: `${text}…` });
    timer = setInterval(() => {
      const n = countFiles(root);
      onProgress(fileCount ? { text: `${text} (${Math.min(n, fileCount)}/${fileCount} files)`, got: Math.min(n, fileCount), total: fileCount } : { text: `${text} (${n} files)` });
    }, 1500);
    // Files only: Spawnpoint looks after Java and the mod loader itself.
    await runInstaller(exe, ['-provider', 'ftb', '-pack', String(packId), '-version', String(versionId), '-dir', root,
      '-auto', '-no-java', '-skip-modloader', '-no-colours', '-threads', '8'], tmp, log);
    const names = fs.existsSync(root) ? fs.readdirSync(root) : [];
    if (!names.length) throw new Error("FTB's installer finished but didn't download anything. Your server hasn't been changed.");
    const installerJar = names.find((n) => /^(neo)?forge-.*installer\.jar$/i.test(n)) || null;
    return { kind: 'serverpack', tmp, root, info: { ...info, installerJar, alreadyInstalled: false } };
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw e;
  } finally {
    clearInterval(timer);
  }
}

function readManifest(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, '.manifest.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** Updating the same pack: files (scripts, datapacks…) the new version dropped would break it, so remove them.
    (Not mods: that whole folder is moved aside during the install.) */
function removeDropped(serverDir, root) {
  const before = readManifest(serverDir);
  const after = readManifest(root);
  if (!before?.id || before.id !== after?.id) return 0;
  const rel = (f) => path.normalize(path.join(f.path || '', f.name || ''));
  const keep = new Set((after.files || []).map(rel));
  let n = 0;
  for (const f of before.files || []) {
    const r = rel(f);
    const target = path.resolve(serverDir, r);
    if (keep.has(r) || /^mods[\\/]/.test(r) || !target.startsWith(path.resolve(serverDir) + path.sep)) continue;
    try { fs.unlinkSync(target); n++; } catch { /* already gone */ }
  }
  return n;
}

module.exports = { search, readPack, fetchFiles, removeDropped, newestVersion, targets };
