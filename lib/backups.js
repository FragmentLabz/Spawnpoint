// World backups as .zip files. Safe to run while the server is up (uses save-off / save-all).
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const extract = require('extract-zip');
const props = require('./properties');

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

function worldDirs(serverDir) {
  const level = props.read(serverDir).values['level-name'] || 'world';
  return [level, `${level}_nether`, `${level}_the_end`].filter((n) => {
    try {
      return fs.statSync(path.join(serverDir, n)).isDirectory();
    } catch {
      return false;
    }
  });
}

function list(backupDir) {
  try {
    return fs.readdirSync(backupDir)
      .filter((f) => f.toLowerCase().endsWith('.zip'))
      .map((f) => {
        const s = fs.statSync(path.join(backupDir, f));
        const kind = /-auto\.zip$/.test(f) ? 'auto' : /-pre-restore\.zip$/.test(f) ? 'pre-restore' : /-pre-reset\.zip$/.test(f) ? 'pre-reset' : /-pre-upgrade\.zip$/.test(f) ? 'pre-upgrade' : 'manual';
        return { name: f, size: s.size, mtime: s.mtimeMs, kind };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch {
    return [];
  }
}

function zipWorlds(serverDir, dirs, dest, onProgress) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(dest + '.part');
    const zip = archiver('zip', { zlib: { level: 6 } });
    out.on('close', () => {
      fs.renameSync(dest + '.part', dest);
      resolve(zip.pointer());
    });
    zip.on('warning', (e) => {
      if (e.code !== 'ENOENT') reject(e);
    });
    zip.on('error', reject);
    zip.on('progress', (p) => onProgress && onProgress(p.fs.processedBytes, p.fs.totalBytes));
    zip.pipe(out);
    for (const d of dirs) {
      // session.lock is held open by a running server on Windows, and isn't needed.
      zip.glob(`${d}/**`, { cwd: serverDir, ignore: ['**/session.lock'], dot: true });
    }
    zip.finalize();
  });
}

/**
 * @param server ServerManager (used to pause saving while running)
 * @param kind 'manual' | 'auto' | 'pre-restore' | 'pre-reset'
 */
async function create({ serverDir, backupDir, server, kind = 'manual', onProgress, log = () => {} }) {
  const dirs = worldDirs(serverDir);
  if (!dirs.length) throw new Error('There is no world to back up yet. Start the server once first.');
  fs.mkdirSync(backupDir, { recursive: true });
  const name = `backup-${stamp()}${kind === 'manual' ? '' : '-' + kind}.zip`;
  const dest = path.join(backupDir, name);
  const live = server && server.state === 'running';
  if (live) {
    log('Backup: pausing world saving…');
    server.send('save-off', { silent: true });
    const saved = server.waitForLine(/Saved the game|Saved the world|All dimensions are saved|Saved all/i, 60000).catch(() => null);
    server.send('save-all flush', { silent: true });
    await saved;
  }
  try {
    log(`Backup: zipping ${dirs.join(', ')}…`);
    const size = await zipWorlds(serverDir, dirs, dest, onProgress);
    log(`Backup saved: ${name} (${(size / 1048576).toFixed(1)} MB)`);
    return { name, size };
  } catch (e) {
    fs.rmSync(dest + '.part', { force: true });
    throw e;
  } finally {
    if (live && server.state === 'running') server.send('save-on', { silent: true });
  }
}

/** Delete the oldest automatic backups so at most `keep` remain. */
function prune(backupDir, keep) {
  const autos = list(backupDir).filter((b) => b.kind === 'auto');
  for (const b of autos.slice(Math.max(1, keep))) fs.rmSync(path.join(backupDir, b.name), { force: true });
}

async function restore({ serverDir, backupDir, name, server, log = () => {} }) {
  if (server && server.state !== 'stopped') throw new Error('Stop the server before restoring a backup');
  const file = path.join(backupDir, path.basename(name));
  if (!fs.existsSync(file)) throw new Error('That backup no longer exists');
  if (worldDirs(serverDir).length) {
    log('Restore: backing up the current world first, just in case…');
    await create({ serverDir, backupDir, kind: 'pre-restore', log });
  }
  // Extract to a temp folder first so a broken zip can't wipe the world.
  const tmp = path.join(serverDir, `.spawnpoint-restore-${Date.now()}`);
  try {
    await extract(file, { dir: tmp });
    const restored = fs.readdirSync(tmp).filter((n) => fs.statSync(path.join(tmp, n)).isDirectory());
    if (!restored.length) throw new Error('That backup is empty');
    for (const n of worldDirs(serverDir)) fs.rmSync(path.join(serverDir, n), { recursive: true, force: true });
    for (const n of restored) {
      fs.rmSync(path.join(serverDir, n), { recursive: true, force: true });
      fs.renameSync(path.join(tmp, n), path.join(serverDir, n));
    }
    log(`Restored ${restored.join(', ')} from ${name}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function remove(backupDir, name) {
  fs.rmSync(path.join(backupDir, path.basename(name)), { force: true });
}

module.exports = { create, list, prune, restore, remove, worldDirs };
