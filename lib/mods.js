// Mod and plugin manager backed by Modrinth (https://docs.modrinth.com).
// Finds what's installed by file hash, searches, installs with dependencies,
// updates, and imports Modrinth modpacks (.mrpack).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const extract = require('extract-zip');
const { download } = require('./http');
const jarinfo = require('./jarinfo');

const API = 'https://api.modrinth.com/v2';
const UA = 'FragmentLabz/Spawnpoint (github.com/FragmentLabz/Spawnpoint)';

const LOADERS = {
  fabric: ['fabric'],
  forge: ['forge'],
  neoforge: ['neoforge'],
  paper: ['paper', 'spigot', 'bukkit', 'purpur', 'folia'],
};
const PACK_LOADER_KEYS = { 'fabric-loader': 'fabric', forge: 'forge', neoforge: 'neoforge', 'quilt-loader': 'quilt' };

function folderFor(type) {
  return type === 'paper' ? 'plugins' : 'mods';
}
function supports(type) {
  return !!LOADERS[type];
}

async function api(pathname, { method = 'GET', body, query } = {}) {
  const url = new URL(API + pathname);
  for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null) url.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { 'User-Agent': UA, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Modrinth took too long to answer' : `Couldn't reach Modrinth: ${e.message}`);
  } finally {
    clearTimeout(t);
  }
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error('Modrinth is rate-limiting requests. Wait a minute and try again.');
  if (!res.ok) throw new Error(`Modrinth answered ${res.status}`);
  return res.json();
}

function sha1File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha1');
    fs.createReadStream(file).on('data', (d) => h.update(d)).on('error', reject).on('end', () => resolve(h.digest('hex')));
  });
}

const hashCache = new Map(); // `${path}|${size}|${mtime}` -> sha1

async function scanFolder(dir) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const files = [];
  for (const name of names) {
    if (!/\.jar(\.disabled)?$/i.test(name)) continue;
    const full = path.join(dir, name);
    let st;
    try {
      st = fs.statSync(full);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    const key = `${full}|${st.size}|${st.mtimeMs}`;
    let sha1 = hashCache.get(key);
    if (!sha1) {
      sha1 = await sha1File(full);
      hashCache.set(key, sha1);
    }
    files.push({ file: name, enabled: !/\.disabled$/i.test(name), size: st.size, sha1 });
  }
  return files;
}

/** Installed mods/plugins with Modrinth details where the file is recognised. */
async function listInstalled(serverDir, type) {
  const dir = path.join(serverDir, folderFor(type));
  const files = await scanFolder(dir);
  if (!files.length) return { folder: folderFor(type), items: [] };
  let versions = {};
  let projects = {};
  try {
    versions = (await api('/version_files', { method: 'POST', body: { hashes: files.map((f) => f.sha1), algorithm: 'sha1' } })) || {};
    const ids = [...new Set(Object.values(versions).map((v) => v.project_id))];
    if (ids.length) {
      const list = (await api('/projects', { query: { ids } })) || [];
      projects = Object.fromEntries(list.map((p) => [p.id, p]));
    }
  } catch (e) {
    return { folder: folderFor(type), items: files.map((f) => ({ ...f, title: prettyName(f.file) })), offline: e.message };
  }
  const items = await Promise.all(files.map(async (f) => {
    const v = versions[f.sha1];
    const p = v && projects[v.project_id];
    return {
      ...f,
      // Not on Modrinth: use the name inside the jar rather than guessing from the file name.
      title: p?.title || (await jarinfo.read(path.join(dir, f.file))).name || prettyName(f.file),
      projectId: v?.project_id || null,
      slug: p?.slug || null,
      iconUrl: p?.icon_url || null,
      versionId: v?.id || null,
      versionNumber: v?.version_number || null,
      gameVersions: v?.game_versions || [],
      clientOnly: p ? p.server_side === 'unsupported' : false,
    };
  }));
  items.sort((a, b) => a.title.localeCompare(b.title));
  return { folder: folderFor(type), items };
}

function prettyName(file) {
  return file.replace(/\.jar(\.disabled)?$/i, '').replace(/[-_+]?(mc)?\d[\w.+-]*$/i, '').replace(/[-_]/g, ' ').trim() || file;
}

/** Which installed files have a newer version for this Minecraft version and loader. */
async function checkUpdates(serverDir, type, mcVersion) {
  const { items } = await listInstalled(serverDir, type);
  const known = items.filter((i) => i.versionId);
  if (!known.length || !mcVersion) return [];
  const latest = (await api('/version_files/update', {
    method: 'POST',
    body: { hashes: known.map((i) => i.sha1), algorithm: 'sha1', loaders: LOADERS[type], game_versions: [mcVersion] },
  })) || {};
  return known
    .filter((i) => latest[i.sha1] && latest[i.sha1].id !== i.versionId)
    .map((i) => ({ file: i.file, title: i.title, projectId: i.projectId, from: i.versionNumber, to: latest[i.sha1].version_number, versionId: latest[i.sha1].id }));
}

/**
 * Upgrade check: which installed mods/plugins have a version for another Minecraft version.
 * Each item gets status 'ready' (with the version to install), 'missing' (not yet) or 'unknown' (not on Modrinth).
 */
async function checkUpgrade(serverDir, type, target) {
  const { items, offline } = await listInstalled(serverDir, type);
  if (offline) throw new Error(`Couldn't reach Modrinth: ${offline}`);
  const known = items.filter((i) => i.versionId);
  const latest = known.length
    ? (await api('/version_files/update', {
        method: 'POST',
        body: { hashes: known.map((i) => i.sha1), algorithm: 'sha1', loaders: LOADERS[type], game_versions: [target] },
      })) || {}
    : {};
  return items.map((i) => {
    const v = i.versionId ? latest[i.sha1] : null;
    return {
      file: i.file, title: i.title, iconUrl: i.iconUrl, enabled: i.enabled, projectId: i.projectId, from: i.versionNumber,
      status: !i.versionId ? 'unknown' : v ? 'ready' : 'missing',
      to: v?.version_number || null,
      versionId: v?.id || null,
      same: !!v && v.id === i.versionId,
    };
  }).sort((a, b) => ({ missing: 0, unknown: 1, ready: 2 }[a.status] - { missing: 0, unknown: 1, ready: 2 }[b.status]) || a.title.localeCompare(b.title));
}

/** Find a Modrinth project for a mod ID from a crash message ("fabric-api", "architectury"). */
// Mod IDs whose Modrinth page has a different name.
const ID_TO_SLUG = {
  fabric: 'fabric-api', yet_another_config_lib_v3: 'yacl', yet_another_config_lib: 'yacl', architectury: 'architectury-api',
  cloth_config: 'cloth-config', owo: 'owo-lib', fabric_language_kotlin: 'fabric-language-kotlin', kotlinforforge: 'kotlin-for-forge',
  forgeconfigapiport: 'forge-config-api-port', puzzleslib: 'puzzles-lib', cardinal_components: 'cardinal-components-api',
  playeranimator: 'playeranimator', resourcefullib: 'resourceful-lib', resourcefulconfig: 'resourceful-config', supermartijn642corelib: 'supermartijn642s-core-lib',
};

async function findProject(modId, type, mcVersion) {
  for (const slug of [...new Set([ID_TO_SLUG[modId], modId, modId.replace(/_/g, '-')].filter(Boolean))]) {
    const direct = await api(`/project/${encodeURIComponent(slug)}`).catch(() => null);
    if (direct && ['mod', 'plugin'].includes(direct.project_type)) return { projectId: direct.id, title: direct.title };
  }
  const r = await search({ query: modId.replace(/[-_]/g, ' '), type, mcVersion });
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const hit = r.hits.find((h) => norm(h.slug) === norm(modId) || norm(h.title) === norm(modId)) || r.hits.find((h) => norm(h.slug).startsWith(norm(modId)));
  return hit ? { projectId: hit.projectId, title: hit.title } : null;
}

async function search({ query = '', type, mcVersion, kind = 'mod', offset = 0, index = 'relevance' }) {
  const facets = [];
  if (kind === 'modpack') {
    facets.push(['project_type:modpack']);
    facets.push(['server_side:required', 'server_side:optional']);
    if (LOADERS[type] && type !== 'paper') facets.push(LOADERS[type].map((l) => `categories:${l}`));
  } else {
    if (!supports(type)) return { hits: [], total: 0 };
    facets.push([type === 'paper' ? 'project_type:plugin' : 'project_type:mod']);
    facets.push(LOADERS[type].map((l) => `categories:${l}`));
    if (mcVersion) facets.push([`versions:${mcVersion}`]);
    if (type !== 'paper') facets.push(['server_side:required', 'server_side:optional']);
  }
  const r = await api('/search', { query: { query, facets, index, limit: '20', offset: String(offset) } });
  // Modrinth's server_side filter isn't always exact, so drop client-only results here too.
  const hits = (r?.hits || []).filter((h) => type === 'paper' && kind !== 'modpack' ? true : h.server_side !== 'unsupported');
  return {
    total: r?.total_hits || 0,
    hits: hits.map((h) => ({
      projectId: h.project_id,
      slug: h.slug,
      title: h.title,
      description: h.description,
      author: h.author,
      downloads: h.downloads,
      iconUrl: h.icon_url || null,
      clientSide: h.client_side,
      serverSide: h.server_side,
      versions: h.versions || [],
      categories: h.categories || [],
    })),
  };
}

/** Newest version of a project that fits this server (prefers releases over betas). */
async function pickVersion(projectId, type, mcVersion) {
  const list = (await api(`/project/${projectId}/version`, {
    query: { loaders: LOADERS[type], ...(mcVersion ? { game_versions: [mcVersion] } : {}) },
  })) || [];
  return list.find((v) => v.version_type === 'release') || list.find((v) => v.version_type === 'beta') || list[0] || null;
}

function safeJoin(root, rel) {
  const target = path.resolve(root, rel);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error(`Refusing to write outside the server folder: ${rel}`);
  return target;
}

async function downloadVerified(url, dest, hashes, onProgress) {
  const tmp = dest + '.download';
  await download(url, tmp, onProgress);
  if (hashes?.sha1 || hashes?.sha512) {
    const algo = hashes.sha512 ? 'sha512' : 'sha1';
    const h = crypto.createHash(algo).update(fs.readFileSync(tmp)).digest('hex');
    if (h !== hashes[algo]) {
      fs.rmSync(tmp, { force: true });
      throw new Error(`Download of ${path.basename(dest)} was corrupted (hash mismatch). Try again.`);
    }
  }
  fs.renameSync(tmp, dest);
}

/**
 * Install a project (and its required dependencies) into the mods/plugins folder.
 * Replaces an older file of the same project. Returns [{title, file, version}] that were installed.
 */
async function install({ serverDir, type, mcVersion, projectId, versionId, onProgress = () => {}, log = () => {} }) {
  if (!supports(type)) throw new Error("This server type can't use mods or plugins");
  const dir = path.join(serverDir, folderFor(type));
  fs.mkdirSync(dir, { recursive: true });
  const { items } = await listInstalled(serverDir, type);
  const installedByProject = new Map(items.filter((i) => i.projectId).map((i) => [i.projectId, i]));
  const done = [];
  const seen = new Set();

  const installOne = async (pid, vid, isDep) => {
    if (seen.has(pid)) return;
    seen.add(pid);
    const existing = installedByProject.get(pid);
    if (isDep && existing) return; // dependency already there
    const version = vid ? await api(`/version/${vid}`) : await pickVersion(pid, type, mcVersion);
    if (!version) {
      const p = await api(`/project/${pid}`).catch(() => null);
      throw new Error(`${p?.title || 'This project'} has no version for ${type === 'paper' ? 'Paper' : type} ${mcVersion || ''}`.trim());
    }
    const file = version.files.find((f) => f.primary) || version.files[0];
    if (!file) throw new Error(`${version.name} has no downloadable file`);
    const project = await api(`/project/${pid}`).catch(() => null);
    const title = project?.title || version.name;
    if (project && project.server_side === 'unsupported') log(`Note: ${title} is a client-only mod and does nothing on a server.`);
    log(`Downloading ${title} ${version.version_number}…`);
    await downloadVerified(file.url, safeJoin(dir, file.filename), file.hashes, (got, total) => onProgress({ text: `Downloading ${title}`, got, total }));
    if (existing && existing.file !== file.filename) fs.rmSync(path.join(dir, existing.file), { force: true });
    done.push({ title, file: file.filename, version: version.version_number, dependency: isDep });
    for (const d of version.dependencies || []) {
      if (d.dependency_type !== 'required' || !d.project_id) continue;
      await installOne(d.project_id, d.version_id || null, true);
    }
  };
  await installOne(projectId, versionId || null, false);
  return done;
}

async function updateAll({ serverDir, type, mcVersion, onProgress, log }) {
  const updates = await checkUpdates(serverDir, type, mcVersion);
  const done = [];
  for (const u of updates) {
    const r = await install({ serverDir, type, mcVersion, projectId: u.projectId, versionId: u.versionId, onProgress, log });
    done.push(...r.filter((x) => !x.dependency));
  }
  return done;
}

function setEnabled(serverDir, type, file, enabled) {
  const dir = path.join(serverDir, folderFor(type));
  const base = path.basename(file).replace(/\.disabled$/i, '');
  const from = path.join(dir, enabled ? base + '.disabled' : base);
  const to = path.join(dir, enabled ? base : base + '.disabled');
  if (!fs.existsSync(from)) throw new Error(`${base} isn't there any more`);
  fs.renameSync(from, to);
}

function remove(serverDir, type, file) {
  fs.rmSync(path.join(serverDir, folderFor(type), path.basename(file)), { force: true });
}

// ---------------- modpacks (.mrpack) ----------------

/** Read a .mrpack's manifest without installing it. */
async function readPack(mrpackPath) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-pack-'));
  try {
    await extract(mrpackPath, { dir: tmp });
    const index = JSON.parse(fs.readFileSync(path.join(tmp, 'modrinth.index.json'), 'utf8'));
    return { tmp, index, info: packInfo(index) };
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw new Error(/modrinth\.index\.json/.test(e.message) ? "That file isn't a Modrinth modpack (.mrpack)" : e.message);
  }
}

function packInfo(index) {
  const deps = index.dependencies || {};
  const loaderKey = Object.keys(deps).find((k) => PACK_LOADER_KEYS[k]);
  const files = (index.files || []).filter((f) => f.env?.server !== 'unsupported');
  return {
    name: index.name,
    version: index.versionId,
    summary: index.summary || '',
    mcVersion: deps.minecraft || null,
    loader: loaderKey ? PACK_LOADER_KEYS[loaderKey] : null,
    loaderVersion: loaderKey ? deps[loaderKey] : null,
    serverFiles: files.length,
    clientOnlyFiles: (index.files || []).length - files.length,
  };
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = safeJoin(dest, e.name);
    if (e.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      n += copyDir(s, d);
    } else {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      fs.copyFileSync(s, d);
      n++;
    }
  }
  return n;
}

/** Download a pack's server files and copy its overrides into the server folder. */
async function installPack({ serverDir, pack, onProgress = () => {}, log = () => {} }) {
  const { tmp, index } = pack;
  try {
    const files = (index.files || []).filter((f) => f.env?.server !== 'unsupported');
    let i = 0;
    for (const f of files) {
      i++;
      const dest = safeJoin(serverDir, f.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      onProgress({ text: `Downloading pack files (${i}/${files.length})`, got: i - 1, total: files.length });
      let lastErr;
      for (const url of f.downloads || []) {
        try {
          await downloadVerified(url, dest, f.hashes);
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
        }
      }
      if (lastErr) throw new Error(`Couldn't download ${path.basename(f.path)}: ${lastErr.message}`);
    }
    const copied = copyDir(path.join(tmp, 'overrides'), serverDir) + copyDir(path.join(tmp, 'server-overrides'), serverDir);
    log(`Installed ${files.length} files and ${copied} config/override files from ${index.name}.`);
    return { files: files.length, overrides: copied };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** Download a modpack from Modrinth (newest version, or one for a given Minecraft version). */
async function downloadModpack(projectId, onProgress) {
  const versions = (await api(`/project/${projectId}/version`)) || [];
  const v = versions.find((x) => x.version_type === 'release') || versions[0];
  if (!v) throw new Error('This modpack has no versions to download');
  const file = v.files.find((f) => f.primary) || v.files[0];
  const dest = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-mrpack-')), file.filename);
  await downloadVerified(file.url, dest, file.hashes, onProgress);
  return dest;
}

module.exports = {
  LOADERS, folderFor, supports, listInstalled, checkUpdates, checkUpgrade, findProject, search, pickVersion, install, updateAll,
  setEnabled, remove, readPack, packInfo, installPack, downloadModpack, prettyName, api, scanFolder,
};
