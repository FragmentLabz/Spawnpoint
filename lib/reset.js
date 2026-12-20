// Resetting a server, in two sizes:
//  - world: back up the world, delete it, and let the next start make a fresh one (mods and settings stay).
//  - all:   back up the world, move every server file into an "old-servers" folder next to this one,
//           and leave an empty folder for the setup wizard (optionally keeping settings and player lists).
// Nothing is deleted outright except the world, and only after its backup zip is written.
const fs = require('fs');
const path = require('path');
const backups = require('./backups');
const props = require('./properties');

// Kept on a full reset when "keep settings" is ticked: how the server is set up and who can join.
const KEEP_FILES = ['server.properties', 'whitelist.json', 'ops.json', 'banned-players.json', 'banned-ips.json', 'eula.txt'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

/** True if `child` is somewhere inside `parent` (not equal to it). */
function isInside(child, parent) {
  if (!child || !parent) return false;
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/** The top-level entry of `parent` that contains `child`, e.g. "backups" for <server>/backups/x. */
function topEntry(child, parent) {
  return path.relative(path.resolve(parent), path.resolve(child)).split(/[\\/]/)[0];
}

/** Rename, retrying briefly when Windows (antivirus, Explorer, indexer) holds a file for a moment. */
async function move(from, to) {
  for (let i = 0; ; i++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (e) {
      if (e.code === 'EXDEV') {
        fs.cpSync(from, to, { recursive: true, preserveTimestamps: true });
        fs.rmSync(from, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
        return;
      }
      if (['EPERM', 'EBUSY', 'EACCES'].includes(e.code) && i < 5) {
        await sleep(300 * (i + 1));
        continue;
      }
      throw e;
    }
  }
}

function assertStopped(server) {
  if (server && server.state !== 'stopped') throw new Error('Stop the server before resetting it');
}

async function backupWorld({ serverDir, backupDir, log, onProgress }) {
  if (!backups.worldDirs(serverDir).length) return null;
  log('Reset: backing up the current world first…');
  return backups.create({ serverDir, backupDir, kind: 'pre-reset', log, onProgress });
}

/**
 * Delete the world so the next start generates a new one. Mods, configs and player lists stay.
 * @returns {{ backup: {name,size}|null, removed: string[] }}
 */
async function resetWorld({ serverDir, backupDir, server, clearSeed = false, log = () => {}, onProgress }) {
  assertStopped(server);
  const dirs = backups.worldDirs(serverDir);
  const backup = await backupWorld({ serverDir, backupDir, log, onProgress });
  for (const d of dirs) fs.rmSync(path.join(serverDir, d), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  if (clearSeed) props.write(serverDir, { 'level-seed': '' });
  log(dirs.length
    ? `Reset: removed ${dirs.join(', ')}. A new world is created the next time the server starts.`
    : 'Reset: there was no world yet. A new one is created the next time the server starts.');
  return { backup, removed: dirs };
}

/** Where a full reset puts the old files: <parent>/old-servers/<folder>-<date>. */
function oldServerDir(serverDir, d = new Date()) {
  const dir = path.resolve(serverDir);
  const parent = path.dirname(dir);
  // A drive root (D:\) has no parent, so keep the old files inside it instead.
  const root = parent === dir ? path.join(dir, 'old-servers') : path.join(parent, 'old-servers');
  return path.join(root, `${path.basename(dir) || 'server'}-${stamp(d)}`);
}

/**
 * Move every file out of the server folder so it can be set up from scratch.
 * The backups folder stays where it is if it lives inside the server folder.
 * @returns {{ backup, movedTo: string|null, moved: number, kept: string[] }}
 */
async function resetAll({ serverDir, backupDir, server, keepSettings = true, log = () => {}, onProgress }) {
  assertStopped(server);
  const dir = path.resolve(serverDir);
  if (!fs.existsSync(dir)) return { backup: null, movedTo: null, moved: 0, kept: [] };
  const backup = await backupWorld({ serverDir: dir, backupDir, log, onProgress });

  const dest = oldServerDir(dir);
  const skip = new Set();
  if (backupDir && isInside(backupDir, dir)) skip.add(topEntry(backupDir, dir));
  if (isInside(dest, dir)) skip.add(topEntry(dest, dir));
  const entries = fs.readdirSync(dir).filter((n) => !skip.has(n));
  if (!entries.length) {
    log('Reset: the server folder is already empty.');
    return { backup, movedTo: null, moved: 0, kept: [] };
  }

  fs.mkdirSync(dest, { recursive: true });
  log(`Reset: moving ${entries.length} files and folders to ${dest}…`);
  const moved = [];
  for (const n of entries) {
    try {
      await move(path.join(dir, n), path.join(dest, n));
      moved.push(n);
    } catch (e) {
      // Put back what already moved, so the server isn't left half-reset.
      const stuck = [];
      for (const m of moved.reverse()) {
        try {
          await move(path.join(dest, m), path.join(dir, m));
        } catch {
          stuck.push(m);
        }
      }
      if (!stuck.length) fs.rmSync(dest, { recursive: true, force: true });
      throw new Error(`Couldn't move ${n} (${e.code || e.message}). Is it open in another program? `
        + (stuck.length ? `Some files are still in ${dest}: ${stuck.join(', ')}.` : 'Nothing was changed.'));
    }
  }

  const kept = [];
  if (keepSettings) {
    for (const f of KEEP_FILES) {
      if (!fs.existsSync(path.join(dest, f))) continue;
      fs.copyFileSync(path.join(dest, f), path.join(dir, f));
      kept.push(f);
    }
  }
  log(`Reset: done. The old files are in ${dest}${kept.length ? `; kept ${kept.join(', ')}` : ''}.`);
  return { backup, movedTo: dest, moved: moved.length, kept };
}

module.exports = { resetWorld, resetAll, oldServerDir, isInside, KEEP_FILES };
