// Installs a server of a given type/version into a folder, and works out how to launch it.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { download } = require('./http');
const versions = require('./versions');

const TYPE_NAMES = { vanilla: 'Vanilla', paper: 'Paper', fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge' };

/** Split a command line into tokens, keeping "quoted strings" together. */
function tokenize(s) {
  // Shell-style split: spaces separate args unless inside quotes; quotes are removed (-Dx="a b" -> -Dx=a b).
  const out = [];
  let cur = '';
  let quote = null;
  let has = false;
  for (const ch of String(s || '')) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (has || cur) out.push(cur);
      cur = '';
      has = false;
    } else {
      cur += ch;
    }
  }
  if (has || cur) out.push(cur);
  return out;
}

/**
 * Modern Forge/NeoForge installers write run.bat / run.sh instead of a single jar.
 * Read the last "java ..." line and keep everything except the user_jvm_args file and %*.
 */
function launchArgsFromRunScript(dir) {
  for (const name of ['run.bat', 'run.sh']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^"?java(\.exe)?"?\s/i.test(l) && !/--onlyCheckJava/.test(l));
    const line = lines[lines.length - 1];
    if (!line) continue;
    const cmd = line.split(/\s(\|\||&&)\s/)[0];
    let args = tokenize(cmd).slice(1).filter((t) => !/user_jvm_args\.txt$/i.test(t) && t !== '%*' && t !== '"$@"' && t !== '$@' && t !== 'nogui');
    if (name === 'run.sh') {
      args = args.map((t) => {
        const win = t.replace('unix_args.txt', 'win_args.txt');
        return process.platform === 'win32' && fs.existsSync(path.join(dir, win.replace(/^@/, ''))) ? win : t;
      });
    }
    if (args.length) return args;
  }
  return null;
}

function listJars(dir) {
  try {
    return fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.jar'));
  } catch {
    return [];
  }
}

function legacyForgeJar(dir) {
  const jars = listJars(dir).filter((f) => /^(forge|neoforge)-.*\.jar$/i.test(f) && !/installer/i.test(f));
  return jars.find((f) => !/universal/i.test(f)) || jars[0] || null;
}

function runInstaller(javaPath, jar, dir, log) {
  return new Promise((resolve, reject) => {
    const p = spawn(javaPath, ['-jar', jar, '--installServer'], { cwd: dir, windowsHide: true });
    const onData = (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => log(l));
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    p.on('error', reject);
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`The installer exited with code ${code}. Check the log above.`))));
  });
}

/**
 * @param spec {type, mcVersion, loaderVersion, dir, javaPath}
 * @param log  (line) => void
 * @param progress ({text, got, total}) => void
 */
async function install(spec, log = () => {}, progress = () => {}) {
  const { type, mcVersion, dir, javaPath } = spec;
  let loaderVersion = spec.loaderVersion || null;
  fs.mkdirSync(dir, { recursive: true });
  const dl = async (url, file, label) => {
    log(`Downloading ${label}…`);
    log(`  ${url}`);
    await download(url, path.join(dir, file), (got, total) => progress({ text: `Downloading ${label}`, got, total }));
    log(`Saved ${file}`);
  };

  let launchArgs;
  switch (type) {
    case 'vanilla': {
      const j = await versions.mojangVersionJson(mcVersion);
      const url = j.downloads?.server?.url;
      if (!url) throw new Error(`Mojang doesn't provide a server for ${mcVersion}`);
      await dl(url, 'server.jar', `Minecraft ${mcVersion} server`);
      launchArgs = ['-jar', 'server.jar'];
      break;
    }
    case 'paper': {
      const { url, build } = await versions.paperDownload(mcVersion);
      loaderVersion = build;
      await dl(url, 'paper.jar', `Paper ${mcVersion} build ${build}`);
      launchArgs = ['-jar', 'paper.jar'];
      break;
    }
    case 'fabric': {
      const url = await versions.fabricServerUrl(mcVersion, loaderVersion);
      await dl(url, 'fabric-server-launch.jar', `Fabric loader ${loaderVersion} for ${mcVersion}`);
      fs.mkdirSync(path.join(dir, 'mods'), { recursive: true });
      log('Fabric downloads the Minecraft server files itself the first time it starts.');
      launchArgs = ['-jar', 'fabric-server-launch.jar'];
      break;
    }
    case 'forge':
    case 'neoforge': {
      if (!javaPath) throw new Error('Java is needed to run the installer');
      const isNeo = type === 'neoforge';
      const url = isNeo ? versions.neoInstallerUrl(loaderVersion) : versions.forgeInstallerUrl(loaderVersion);
      const jar = `${type}-installer.jar`;
      // Remove old run scripts so we don't read a previous version's.
      for (const f of ['run.bat', 'run.sh']) fs.rmSync(path.join(dir, f), { force: true });
      await dl(url, jar, `${TYPE_NAMES[type]} ${loaderVersion} installer`);
      progress({ text: `Running the ${TYPE_NAMES[type]} installer (this can take a few minutes)…` });
      log(`Running the ${TYPE_NAMES[type]} installer…`);
      await runInstaller(javaPath, jar, dir, (l) => log('  ' + l));
      for (const f of [jar, `${jar}.log`, 'installer.log']) fs.rmSync(path.join(dir, f), { force: true });
      launchArgs = launchArgsFromRunScript(dir);
      if (!launchArgs) {
        const legacy = legacyForgeJar(dir);
        if (!legacy) throw new Error("The installer finished but I couldn't find how to start the server");
        launchArgs = ['-jar', legacy];
      }
      fs.mkdirSync(path.join(dir, 'mods'), { recursive: true });
      if (!isNeo && loaderVersion.startsWith(mcVersion + '-')) loaderVersion = loaderVersion.slice(mcVersion.length + 1);
      break;
    }
    default:
      throw new Error('Unknown server type ' + type);
  }
  log('Install complete.');
  return { type, mcVersion, loaderVersion, launchArgs, installedAt: Date.now() };
}

/** Look at an existing server folder and guess what's in it. */
function inspectFolder(dir) {
  const jars = listJars(dir);
  const runArgs = launchArgsFromRunScript(dir);
  let type = 'vanilla';
  let launchArgs = null;
  if (runArgs) {
    type = runArgs.join(' ').includes('neoforged') ? 'neoforge' : 'forge';
    launchArgs = runArgs;
  }
  const find = (re) => jars.find((j) => re.test(j));
  if (!launchArgs) {
    let jar;
    if ((jar = find(/^fabric-server.*\.jar$/i))) type = 'fabric';
    else if ((jar = find(/^(paper|purpur|pufferfish|folia).*\.jar$/i))) type = 'paper';
    else if ((jar = legacyForgeJar(dir))) type = jar.toLowerCase().startsWith('neoforge') ? 'neoforge' : 'forge';
    else jar = find(/^server\.jar$/i) || find(/^minecraft_server.*\.jar$/i) || jars[0];
    if (jar) launchArgs = ['-jar', jar];
  }
  // Try to read the Minecraft version from a vanilla-style jar name or version_history.json (Paper).
  let mcVersion = null;
  const mcJar = jars.map((j) => /minecraft_server\.(.+)\.jar$/i.exec(j)).find(Boolean);
  if (mcJar) mcVersion = mcJar[1];
  try {
    const vh = JSON.parse(fs.readFileSync(path.join(dir, 'version_history.json'), 'utf8'));
    const m = /MC: ([\d.]+)/.exec(vh.currentVersion || '');
    if (m) mcVersion = m[1];
  } catch { /* not paper */ }
  if (!mcVersion && runArgs) {
    const m = /forge\/([\d.]+)-/.exec(runArgs.join(' '));
    if (m) mcVersion = m[1];
    const n = /neoforge\/([\d.]+)\//.exec(runArgs.join(' '));
    if (n) mcVersion = versions.neoToMc(n[1]);
  }
  return {
    type,
    mcVersion,
    jars,
    launchArgs,
    hasWorld: fs.existsSync(path.join(dir, 'world')),
    hasProperties: fs.existsSync(path.join(dir, 'server.properties')),
  };
}

module.exports = { install, inspectFolder, launchArgsFromRunScript, runInstaller, legacyForgeJar, TYPE_NAMES, tokenize };
