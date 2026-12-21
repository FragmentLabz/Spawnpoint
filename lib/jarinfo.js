// Reads a mod or plugin jar's own description (fabric.mod.json, mods.toml, plugin.yml…) without
// unpacking it, so crash messages that name a mod ID ("sodium") can be matched to a file.
const fs = require('fs');
const path = require('path');
const yauzl = require('yauzl');

const WANT = ['fabric.mod.json', 'quilt.mod.json', 'META-INF/mods.toml', 'META-INF/neoforge.mods.toml', 'plugin.yml', 'paper-plugin.yml'];
const cache = new Map(); // `${file}|${size}|${mtime}` -> info

function readEntries(file) {
  return new Promise((resolve) => {
    const found = {};
    yauzl.open(file, { lazyEntries: true, autoClose: true }, (err, zip) => {
      if (err) return resolve(found);
      zip.on('error', () => resolve(found));
      zip.on('end', () => resolve(found));
      zip.on('entry', (e) => {
        if (!WANT.includes(e.fileName) || e.uncompressedSize > 512 * 1024) return zip.readEntry();
        zip.openReadStream(e, (err2, stream) => {
          if (err2) return zip.readEntry();
          const chunks = [];
          stream.on('data', (c) => chunks.push(c));
          stream.on('end', () => {
            found[e.fileName] = Buffer.concat(chunks).toString('utf8');
            zip.readEntry();
          });
          stream.on('error', () => zip.readEntry());
        });
      });
      zip.readEntry();
    });
  });
}

/** Pull `key = "value"` pairs for each [[mods]] block out of a mods.toml (enough for ids and names). */
function tomlMods(text) {
  const out = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^\[\[mods\]\]/.test(line)) {
      cur = {};
      out.push(cur);
    } else if (/^\[/.test(line)) cur = null;
    else if (cur) {
      const m = /^(modId|displayName|version)\s*=\s*["']([^"']*)["']/.exec(line);
      if (m) cur[m[1]] = m[2];
    }
  }
  return out.filter((m) => m.modId);
}

/** { ids: ['sodium', ...], name, version, environment } — empty ids if the jar has no description. */
async function read(file) {
  let st;
  try {
    st = fs.statSync(file);
  } catch {
    return { ids: [], name: null };
  }
  const key = `${file}|${st.size}|${st.mtimeMs}`;
  if (cache.has(key)) return cache.get(key);
  const e = await readEntries(file);
  const info = { ids: [], name: null, version: null, environment: null };
  try {
    const j = e['fabric.mod.json'] ? JSON.parse(e['fabric.mod.json'].replace(/[\u0000-\u0019]+/g, ' ')) : null;
    if (j) {
      info.ids.push(j.id);
      for (const p of Array.isArray(j.provides) ? j.provides : []) info.ids.push(p);
      info.name = j.name || j.id;
      info.version = j.version || null;
      info.environment = j.environment || '*';
    }
  } catch { /* odd json */ }
  try {
    const q = e['quilt.mod.json'] ? JSON.parse(e['quilt.mod.json']) : null;
    if (q?.quilt_loader?.id) {
      info.ids.push(q.quilt_loader.id);
      info.name ||= q.quilt_loader.metadata?.name || q.quilt_loader.id;
    }
  } catch { /* odd json */ }
  for (const k of ['META-INF/mods.toml', 'META-INF/neoforge.mods.toml']) {
    if (!e[k]) continue;
    for (const m of tomlMods(e[k])) {
      info.ids.push(m.modId);
      info.name ||= m.displayName || m.modId;
      info.version ||= m.version || null;
    }
  }
  for (const k of ['plugin.yml', 'paper-plugin.yml']) {
    const m = e[k] && /^name:\s*["']?([^"'\r\n]+)/m.exec(e[k]);
    if (m) {
      info.ids.push(m[1].trim().toLowerCase());
      info.name ||= m[1].trim();
    }
  }
  info.ids = [...new Set(info.ids.filter(Boolean).map((s) => String(s).toLowerCase()))];
  cache.set(key, info);
  return info;
}

/** Map every mod ID in a folder to its file: { sodium: { file, name, enabled } }. */
async function indexFolder(dir) {
  const out = {};
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    if (!/\.jar(\.disabled)?$/i.test(n)) continue;
    const info = await read(path.join(dir, n));
    for (const id of info.ids) out[id] = { file: n, name: info.name || id, enabled: !/\.disabled$/i.test(n) };
  }
  return out;
}

module.exports = { read, indexFolder, tomlMods };
