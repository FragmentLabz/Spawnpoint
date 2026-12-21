// "Mod pack for friends": a Modrinth modpack (.mrpack) with exactly the mods this server runs, so
// friends import one file into the Modrinth App or Prism Launcher and can join straight away.
//
// Mods Modrinth knows are listed by download link (tiny file). Server-only mods (Chunky, backups,
// admin tools…) are left out. Mods Modrinth doesn't know (e.g. CurseForge-only) are copied in.
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const mods = require('./mods');
const jarinfo = require('./jarinfo');

const LOADER_KEY = { fabric: 'fabric-loader', forge: 'forge', neoforge: 'neoforge' };
const supports = (type) => !!LOADER_KEY[type];

/** Loader version from the libraries folder, for imported servers where we don't know it. */
function loaderFromLibraries(serverDir, type, mcVersion) {
  const where = { fabric: 'libraries/net/fabricmc/fabric-loader', forge: 'libraries/net/minecraftforge/forge', neoforge: 'libraries/net/neoforged/neoforge' }[type];
  try {
    const list = fs.readdirSync(path.join(serverDir, where)).filter((n) => /^\d/.test(n));
    list.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    const v = list[0];
    if (!v) return null;
    return type === 'forge' && mcVersion && v.startsWith(mcVersion + '-') ? v.slice(mcVersion.length + 1) : v;
  } catch {
    return null;
  }
}

/** What would go in the pack, without building it. */
async function plan({ serverDir, type }) {
  if (!supports(type)) return { supported: false, items: [] };
  const dir = path.join(serverDir, mods.folderFor(type));
  const files = (await mods.scanFolder(dir)).filter((f) => f.enabled);
  let versions = {};
  let projects = {};
  let offline = null;
  if (files.length) {
    try {
      versions = (await mods.api('/version_files', { method: 'POST', body: { hashes: files.map((f) => f.sha1), algorithm: 'sha1' } })) || {};
      const ids = [...new Set(Object.values(versions).map((v) => v.project_id))];
      if (ids.length) projects = Object.fromEntries(((await mods.api('/projects', { query: { ids } })) || []).map((p) => [p.id, p]));
    } catch (e) {
      offline = e.message;
    }
  }
  const items = await Promise.all(files.map(async (f) => {
    const v = versions[f.sha1];
    const p = v && projects[v.project_id];
    const vf = v && (v.files.find((x) => x.hashes?.sha1 === f.sha1) || v.files.find((x) => x.primary) || v.files[0]);
    const title = p?.title || (await jarinfo.read(path.join(dir, f.file))).name || mods.prettyName(f.file);
    const base = { file: f.file, size: f.size, title, iconUrl: p?.icon_url || null };
    if (!v || !vf) return { ...base, status: 'bundled' }; // not on Modrinth: copy the jar in
    if (p?.client_side === 'unsupported') return { ...base, status: 'serverOnly' };
    return {
      ...base,
      status: 'linked',
      optional: p?.client_side === 'optional',
      entry: {
        path: `mods/${vf.filename}`,
        hashes: { sha1: vf.hashes.sha1, sha512: vf.hashes.sha512 },
        // Always required: launchers can let people untick "optional" files, and then they can't join.
        env: { client: 'required', server: 'required' },
        downloads: [vf.url],
        fileSize: vf.size,
      },
    };
  }));
  items.sort((a, b) => a.title.localeCompare(b.title));
  return {
    supported: true,
    offline,
    items,
    counts: {
      linked: items.filter((i) => i.status === 'linked').length,
      bundled: items.filter((i) => i.status === 'bundled').length,
      serverOnly: items.filter((i) => i.status === 'serverOnly').length,
    },
  };
}

/**
 * Build the .mrpack. Returns { file, name, size, counts, items }.
 * @param o.loaderVersion the loader version the server runs (looked up if missing)
 */
async function build({ serverDir, type, mcVersion, loaderVersion, name, outDir, resolveLoader }) {
  if (!supports(type)) throw new Error(type === 'paper' ? "Paper plugins only run on the server, so friends don't need anything: they just join." : "This server doesn't use mods, so friends don't need anything: they just join.");
  const p = await plan({ serverDir, type });
  if (p.offline) throw new Error(`Couldn't reach Modrinth to look up the mods: ${p.offline}`);
  if (!p.items.length) throw new Error("There are no mods turned on, so friends don't need anything: they just join.");
  let lv = loaderVersion || loaderFromLibraries(serverDir, type, mcVersion);
  if (!lv && resolveLoader) lv = await resolveLoader();
  if (!lv) throw new Error(`Couldn't tell which ${type} version the server uses. Pick one under Settings → Launcher → Change version or type.`);
  if (type === 'forge' && mcVersion && lv.startsWith(mcVersion + '-')) lv = lv.slice(mcVersion.length + 1);

  const packName = String(name || 'Server mods').trim().slice(0, 60) || 'Server mods';
  const now = new Date();
  const index = {
    formatVersion: 1,
    game: 'minecraft',
    versionId: `${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()}`,
    name: packName,
    summary: `The mods for ${packName}, made by Spawnpoint. Import this, then join the server.`,
    files: p.items.filter((i) => i.status === 'linked').map((i) => i.entry),
    dependencies: { minecraft: mcVersion, [LOADER_KEY[type]]: lv },
  };
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) if (/\.mrpack(\.tmp)?$/i.test(f)) fs.rmSync(path.join(outDir, f), { force: true });
  const safe = packName.replace(/[^\w .-]+/g, '').replace(/\s+/g, ' ').trim() || 'Server mods';
  const file = path.join(outDir, `${safe}.mrpack`);
  const tmp = file + '.tmp';
  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmp);
    const zip = archiver('zip', { zlib: { level: 6 } });
    out.on('close', resolve);
    out.on('error', reject);
    zip.on('error', reject);
    zip.pipe(out);
    zip.append(JSON.stringify(index, null, 2), { name: 'modrinth.index.json' });
    const dir = path.join(serverDir, mods.folderFor(type));
    for (const i of p.items.filter((x) => x.status === 'bundled')) zip.file(path.join(dir, i.file), { name: `overrides/mods/${i.file}` });
    zip.finalize();
  });
  fs.renameSync(tmp, file);
  return { file, name: path.basename(file), size: fs.statSync(file).size, counts: p.counts, items: p.items.map(({ entry, ...rest }) => rest), loaderVersion: lv };
}

/** How friends use it, for the app and for Discord. */
function instructions({ address, name } = {}) {
  return [
    '1. Install the **Modrinth App** (modrinth.com/app) or **Prism Launcher** (prismlauncher.org).',
    `2. Import ${name ? `**${name}**` : 'the .mrpack file'}: in the Modrinth App, click **+** then **From file**; in Prism, **Add Instance → Import**.`,
    `3. Play it, then join${address ? ` **${address}**` : ' the server'}.`,
  ].join('\n');
}

module.exports = { plan, build, supports, instructions, loaderFromLibraries };
