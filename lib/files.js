// File & config editor: browse the server folder, edit text files (configs, properties, JSON…),
// upload, download, rename, make folders and delete (to the Recycle Bin). Everything is confined
// to the server folder: paths are resolved and checked, symlinks included, before any access.
const fs = require('fs');
const path = require('path');

const MAX_EDIT = 2 * 1024 * 1024;
const TEXT_EXT = /\.(txt|json|json5|jsonc|toml|ya?ml|properties|cfg|conf|ini|snbt|mcmeta|mcfunction|js|zs|log|md|csv|xml|html?|css|lang|sh|bat|cmd|ps1|env|secret|list|nbt\.txt)$/i;
const NEVER_TEXT = /\.(jar|zip|gz|mca|dat|dat_old|png|jpe?g|gif|webp|ogg|mp3|wav|exe|dll|so|class|mrpack|nbt|db|sqlite)$/i;

class FileError extends Error {}

/** Resolve a path relative to the server folder; refuse anything that lands outside it. */
function resolveIn(root, rel = '') {
  const base = fs.realpathSync(root);
  const clean = String(rel || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (clean.split('/').some((p) => p === '..')) throw new FileError('That path leaves the server folder');
  const full = path.resolve(base, clean);
  const inside = (p) => p === base || p.startsWith(base + path.sep);
  if (!inside(full)) throw new FileError('That path leaves the server folder');
  // A symlink or junction inside the folder could point anywhere: check where it really goes.
  let real = full;
  try {
    real = fs.realpathSync(full);
  } catch {
    // Doesn't exist yet (new file): its parent must be inside.
    try {
      real = path.join(fs.realpathSync(path.dirname(full)), path.basename(full));
    } catch { /* parent missing too: caught by the caller */ }
  }
  if (!inside(real)) throw new FileError('That path leaves the server folder');
  return { base, full, rel: path.relative(base, full).split(path.sep).join('/') };
}

function validName(name) {
  const n = String(name || '').trim();
  if (!n || n === '.' || n === '..' || /[\\/:*?"<>|\x00-\x1f]/.test(n) || n.length > 200) throw new FileError('That name has characters Windows doesn’t allow in file names');
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) throw new FileError('Windows reserves that name');
  return n;
}

function looksBinary(buf) {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

function editable(name, size) {
  if (NEVER_TEXT.test(name)) return false;
  return size <= MAX_EDIT && (TEXT_EXT.test(name) || !path.extname(name));
}

function list(root, rel = '') {
  const { full, rel: r } = resolveIn(root, rel);
  let st;
  try {
    st = fs.statSync(full);
  } catch {
    throw new FileError('That folder doesn’t exist any more');
  }
  if (!st.isDirectory()) throw new FileError('That’s a file, not a folder');
  const entries = [];
  for (const e of fs.readdirSync(full, { withFileTypes: true })) {
    let s;
    try {
      s = fs.statSync(path.join(full, e.name));
    } catch {
      continue; // broken link
    }
    const dir = s.isDirectory();
    entries.push({ name: e.name, type: dir ? 'dir' : 'file', size: dir ? null : s.size, mtime: s.mtimeMs, editable: !dir && editable(e.name, s.size) });
  }
  entries.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : a.type === 'dir' ? -1 : 1));
  return { path: r, entries };
}

function read(root, rel) {
  const { full, rel: r } = resolveIn(root, rel);
  let st;
  try {
    st = fs.statSync(full);
  } catch {
    throw new FileError('That file doesn’t exist any more');
  }
  if (st.isDirectory()) throw new FileError('That’s a folder');
  if (st.size > MAX_EDIT) throw new FileError(`That file is ${(st.size / 1048576).toFixed(1)} MB, too big to edit here. Download it instead.`);
  if (NEVER_TEXT.test(full)) throw new FileError('That isn’t a text file. Download it instead.');
  const buf = fs.readFileSync(full);
  if (looksBinary(buf)) throw new FileError('That isn’t a text file. Download it instead.');
  const bom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  const text = buf.subarray(bom ? 3 : 0).toString('utf8');
  return { path: r, text, mtime: st.mtimeMs, size: st.size, crlf: /\r\n/.test(text), bom };
}

/**
 * Save a text file. Refuses if it changed on disk since it was opened (expectedMtime), so an edit
 * never silently overwrites what the server or someone else wrote meanwhile.
 */
function write(root, rel, text, { expectedMtime = null, create = false, bom = false, crlf = false } = {}) {
  const { full, rel: r } = resolveIn(root, rel);
  validName(path.basename(full));
  if (typeof text !== 'string') throw new FileError('Nothing to save');
  if (Buffer.byteLength(text) > MAX_EDIT) throw new FileError('That’s too much text to save here');
  const exists = fs.existsSync(full);
  if (!exists && !create) throw new FileError('That file doesn’t exist any more');
  if (exists && create) throw new FileError('There’s already a file with that name');
  if (exists && expectedMtime && Math.abs(fs.statSync(full).mtimeMs - expectedMtime) > 1) {
    throw new FileError('This file changed since you opened it (maybe the server rewrote it). Reload it, then make your change again.');
  }
  if (crlf) text = text.replace(/\r?\n/g, '\r\n'); // keep Windows line endings if the file had them
  const tmp = `${full}.spawnpoint-tmp`;
  fs.writeFileSync(tmp, bom ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')]) : text, 'utf8');
  fs.renameSync(tmp, full);
  return { path: r, mtime: fs.statSync(full).mtimeMs, size: fs.statSync(full).size };
}

function mkdir(root, rel, name) {
  const { full } = resolveIn(root, path.posix.join(String(rel || ''), validName(name)));
  if (fs.existsSync(full)) throw new FileError('There’s already something with that name');
  fs.mkdirSync(full);
}

function rename(root, rel, newName) {
  const { full, base } = resolveIn(root, rel);
  if (full === base) throw new FileError('Can’t rename the server folder itself');
  const dest = path.join(path.dirname(full), validName(newName));
  resolveIn(root, path.relative(base, dest));
  if (fs.existsSync(dest) && dest.toLowerCase() !== full.toLowerCase()) throw new FileError('There’s already something with that name');
  fs.renameSync(full, dest);
}

/** Delete via the Recycle Bin (trash: shell.trashItem from Electron), so it can be got back. */
async function remove(root, rel, trash) {
  const { full, base } = resolveIn(root, rel);
  if (full === base) throw new FileError('Can’t delete the server folder itself');
  await trash(full);
}

/** Put an uploaded file (already on disk) into a folder. */
function place(root, rel, name, srcFile, { overwrite = false } = {}) {
  const { full: dir } = resolveIn(root, rel);
  if (!fs.statSync(dir).isDirectory()) throw new FileError('That’s not a folder');
  const dest = path.join(dir, validName(name));
  resolveIn(root, path.relative(fs.realpathSync(root), dest));
  if (fs.existsSync(dest) && !overwrite) throw new FileError(`There’s already a file called ${name}`);
  try {
    fs.renameSync(srcFile, dest);
  } catch {
    fs.copyFileSync(srcFile, dest); // different drive
    fs.rmSync(srcFile, { force: true });
  }
  return path.relative(fs.realpathSync(root), dest).split(path.sep).join('/');
}

module.exports = { list, read, write, mkdir, rename, remove, place, resolveIn, FileError, MAX_EDIT, editable };
