// Server pack import: the "Server Pack" / "Server Files" zips that CurseForge, FTB and ATM packs offer.
// These already contain the mods and configs, so no API key is needed. We work out which loader and
// Minecraft version they need, copy everything in, and install the loader with our normal installer.
const fs = require('fs');
const os = require('os');
const path = require('path');
const extract = require('extract-zip');
const installer = require('./installer');
const { neoToMc } = require('./versions');

const SKIP = new Set(['eula.txt', '__macosx', 'logs', 'crash-reports', 'usercache.json', '.ds_store', 'thumbs.db']);

function listDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !SKIP.has(e.name.toLowerCase()));
  } catch {
    return [];
  }
}

/** Some zips wrap everything in one folder ("ATM9-Server-1.0/..."). Use that folder as the root. */
function findRoot(dir) {
  let root = dir;
  for (let i = 0; i < 2; i++) {
    const entries = listDir(root);
    const files = entries.filter((e) => e.isFile());
    const dirs = entries.filter((e) => e.isDirectory());
    const looksLikeServer = dirs.some((d) => /^(mods|config|libraries|defaultconfigs|kubejs)$/i.test(d.name)) || files.some((f) => /\.(jar|bat|sh)$/i.test(f.name));
    if (!looksLikeServer && dirs.length === 1 && files.length === 0) root = path.join(root, dirs[0].name);
    else break;
  }
  return root;
}

function readText(file) {
  try {
    const st = fs.statSync(file);
    return st.size < 512 * 1024 ? fs.readFileSync(file, 'utf8') : '';
  } catch {
    return '';
  }
}

/**
 * Work out loader + versions from (in order): an already-installed Forge/NeoForge (run.bat + libraries),
 * installer jars, start scripts / variables.txt, a Fabric launcher jar name.
 */
function detect(root) {
  const names = listDir(root).map((e) => e.name);
  const info = { type: null, mcVersion: null, loaderVersion: null, source: null, installerJar: null, alreadyInstalled: false };

  // CurseForge *client* pack (manifest.json lists mods by ID; they can't be downloaded without an API key)
  const manifestTxt = readText(path.join(root, 'manifest.json'));
  if (manifestTxt && !fs.existsSync(path.join(root, 'mods'))) {
    try {
      const m = JSON.parse(manifestTxt);
      if (m.manifestType === 'minecraftModpack' || m.minecraft) {
        const ml = (m.minecraft?.modLoaders || []).find((l) => l.primary) || m.minecraft?.modLoaders?.[0];
        const [lt, lv] = String(ml?.id || '').split(/-(.+)/);
        return { ...info, clientPack: true, name: m.name, mcVersion: m.minecraft?.version, type: lt || null, loaderVersion: lv || null, modCount: (m.files || []).length };
      }
    } catch { /* not a manifest */ }
  }

  // 1. Already installed Forge/NeoForge
  const runArgs = installer.launchArgsFromRunScript(root);
  if (runArgs && fs.existsSync(path.join(root, 'libraries'))) {
    const j = runArgs.join(' ');
    let m;
    if ((m = /neoforged\/neoforge\/([\w.-]+)\//.exec(j))) Object.assign(info, { type: 'neoforge', loaderVersion: m[1], mcVersion: neoToMc(m[1]) });
    else if ((m = /minecraftforge\/forge\/([\d.]+)-([\w.-]+)\//.exec(j))) Object.assign(info, { type: 'forge', mcVersion: m[1], loaderVersion: m[2] });
    if (info.type) return { ...info, source: 'installed', alreadyInstalled: true };
  }

  // 2. Installer jars shipped in the pack
  for (const n of names) {
    let m;
    if ((m = /^neoforge-([\d.]+(?:-beta)?)-installer\.jar$/i.exec(n))) return { ...info, type: 'neoforge', loaderVersion: m[1], mcVersion: neoToMc(m[1]), installerJar: n, source: 'installer' };
    if ((m = /^forge-(1\.[\d.]+)-([\d.]+)(?:-[\d.]+)?-installer\.jar$/i.exec(n))) return { ...info, type: 'forge', mcVersion: m[1], loaderVersion: m[2], installerJar: n, source: 'installer' };
  }

  // 3. Start scripts and variables.txt (ServerPackCreator, ATM, FTB)
  const text = names.filter((n) => /(^variables\.txt$|\.(bat|cmd|sh|ps1|properties|cfg)$)/i.test(n)).map((n) => readText(path.join(root, n))).join('\n');
  const v = (key) => {
    const m = new RegExp(`(?:^|\\s|set\\s+)(?:\\$env:)?"?${key}"?\\s*=\\s*["']?([\\w.+-]+)`, 'im').exec(text);
    return m ? m[1] : null;
  };
  let m;
  const mc = v('MINECRAFT_VERSION') || v('MC_VERSION') || v('MCVER') || v('GAME_VERSION');
  const modloader = (v('MODLOADER') || '').toLowerCase();
  const modloaderVer = v('MODLOADER_VERSION');
  if (modloader && modloaderVer && mc && ['forge', 'neoforge', 'fabric'].includes(modloader)) {
    return { ...info, type: modloader, mcVersion: mc, loaderVersion: modloaderVer, source: 'variables' };
  }
  const neo = v('NEOFORGE_VERSION') || ((m = /neoforge\/([\d.]+(?:-beta)?)\/neoforge-/i.exec(text)) && m[1]);
  if (neo) return { ...info, type: 'neoforge', loaderVersion: neo, mcVersion: mc || neoToMc(neo), source: 'scripts' };
  if ((m = /forge-(1\.[\d.]+)-([\d.]+)-installer\.jar/i.exec(text))) return { ...info, type: 'forge', mcVersion: m[1], loaderVersion: m[2], source: 'scripts' };
  const forge = v('FORGE_VERSION');
  if (forge && mc) return { ...info, type: 'forge', mcVersion: mc, loaderVersion: forge.replace(new RegExp(`^${mc.replace(/\./g, '\\.')}-`), ''), source: 'scripts' };
  const fabric = v('FABRIC_VERSION') || v('FABRIC_LOADER_VERSION') || (/fabric/i.test(text) && v('LOADER_VERSION'));
  if (fabric && mc) return { ...info, type: 'fabric', mcVersion: mc, loaderVersion: fabric, source: 'scripts' };

  // 4. Fabric launcher jar name: fabric-server-mc.1.20.1-loader.0.15.7-launcher.1.0.0.jar
  for (const n of names) {
    if ((m = /^fabric-server-mc\.([\d.]+)-loader\.([\d.]+)/i.exec(n))) return { ...info, type: 'fabric', mcVersion: m[1], loaderVersion: m[2], source: 'launcher' };
  }
  return info;
}

/** Unzip a server pack and report what it is. Call installServerPack with the result. */
async function readServerPack(zipPath) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-serverpack-'));
  try {
    await extract(zipPath, { dir: tmp });
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw new Error(`Couldn't open that zip: ${e.message}`);
  }
  const root = findRoot(tmp);
  const d = detect(root);
  let modCount = d.modCount || 0;
  try {
    modCount = modCount || fs.readdirSync(path.join(root, 'mods')).filter((f) => /\.jar$/i.test(f)).length;
  } catch { /* no mods folder */ }
  const base = root !== tmp ? path.basename(root) : path.basename(zipPath).replace(/\.zip$/i, '');
  const name = d.name || base.replace(/[-_ ]*server[-_ ]*(pack|files)?/ig, ' ').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() || base;
  return { kind: 'serverpack', tmp, root, info: { ...d, name, modCount } };
}

function copyInto(src, dest, { skip = () => false } = {}) {
  let n = 0;
  for (const e of listDir(src)) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (skip(e.name, e)) continue;
    if (e.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      n += copyInto(s, d);
    } else if (e.isFile()) {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      fs.copyFileSync(s, d);
      n++;
    }
  }
  return n;
}

function stamp() {
  const t = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}_${p(t.getHours())}-${p(t.getMinutes())}`;
}

/**
 * Copy a server pack into the server folder and set up its loader.
 * @returns installed descriptor for config.installed
 */
async function installServerPack({ pack, serverDir, javaPath, replaceMods = true, log = () => {}, onProgress = () => {} }) {
  const { root, info } = pack;
  let restoreMods = null;
  try {
    if (!info.type) throw new Error("Couldn't tell which mod loader this pack uses. Set it up with Settings → Launcher → Change version or type, then copy the pack's mods in.");
    fs.mkdirSync(serverDir, { recursive: true });

    // Move the current mods aside so two packs don't mix.
    const modsDir = path.join(serverDir, 'mods');
    if (replaceMods && fs.existsSync(modsDir) && fs.readdirSync(modsDir).length) {
      const base = path.join(serverDir, `mods-before-${stamp()}`);
      let aside = base;
      for (let n = 2; fs.existsSync(aside); n++) aside = `${base}-${n}`;
      fs.renameSync(modsDir, aside);
      restoreMods = () => { fs.rmSync(modsDir, { recursive: true, force: true }); fs.renameSync(aside, modsDir); };
      log(`Moved your previous mods to ${path.basename(aside)}.`);
    }

    const hasWorld = fs.existsSync(path.join(serverDir, 'world'));
    const hasProps = fs.existsSync(path.join(serverDir, 'server.properties'));
    const copied = copyInto(root, serverDir, {
      skip: (name) => {
        const n = name.toLowerCase();
        if (info.installerJar && name === info.installerJar) return true; // run from the temp folder
        if (n === 'server.properties' && hasProps) return true; // keep your port, MOTD, etc.
        if (n === 'world' && hasWorld) return true; // never overwrite your world
        return false;
      },
    });
    log(`Copied ${copied} files from ${info.name}${info.modCount ? ` (${info.modCount} mods)` : ''}.`);

    let result;
    if (info.alreadyInstalled) {
      const launchArgs = installer.launchArgsFromRunScript(serverDir);
      if (!launchArgs) throw new Error("The pack's start script couldn't be read");
      result = { type: info.type, mcVersion: info.mcVersion, loaderVersion: info.loaderVersion, launchArgs, installedAt: Date.now() };
      log(`${info.type === 'neoforge' ? 'NeoForge' : 'Forge'} was already installed in the pack.`);
    } else if (info.installerJar) {
      if (!javaPath) throw new Error('Java is needed to run the installer');
      const jar = path.join(serverDir, info.installerJar);
      fs.copyFileSync(path.join(root, info.installerJar), jar);
      onProgress({ text: `Running the ${info.type === 'neoforge' ? 'NeoForge' : 'Forge'} installer…` });
      for (const f of ['run.bat', 'run.sh']) fs.rmSync(path.join(serverDir, f), { force: true });
      await installer.runInstaller(javaPath, info.installerJar, serverDir, (l) => log('  ' + l));
      for (const f of [info.installerJar, `${info.installerJar}.log`, 'installer.log']) fs.rmSync(path.join(serverDir, f), { force: true });
      let launchArgs = installer.launchArgsFromRunScript(serverDir);
      if (!launchArgs) {
        const legacy = installer.legacyForgeJar(serverDir);
        if (!legacy) throw new Error("The installer finished but I couldn't find how to start the server");
        launchArgs = ['-jar', legacy];
      }
      result = { type: info.type, mcVersion: info.mcVersion, loaderVersion: info.loaderVersion, launchArgs, installedAt: Date.now() };
    } else {
      const loaderVersion = info.type === 'forge' && !String(info.loaderVersion).startsWith(info.mcVersion + '-') ? `${info.mcVersion}-${info.loaderVersion}` : info.loaderVersion;
      result = await installer.install({ type: info.type, mcVersion: info.mcVersion, loaderVersion, dir: serverDir, javaPath }, log, onProgress);
    }
    result.pack = { name: info.name, source: 'serverpack', at: Date.now() };
    return result;
  } catch (e) {
    // Put the old mods back, so a failed install doesn't leave this pack's mods on the old loader.
    try {
      if (info.installerJar) fs.rmSync(path.join(serverDir, info.installerJar), { force: true });
      if (restoreMods) { restoreMods(); log('The install failed, so your previous mods were put back.'); }
    } catch { /* they're still in the mods-before folder */ }
    throw e;
  } finally {
    fs.rmSync(pack.tmp, { recursive: true, force: true });
  }
}

module.exports = { readServerPack, installServerPack, detect, findRoot };
