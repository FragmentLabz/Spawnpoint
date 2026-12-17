// Find installed Java runtimes and download Eclipse Temurin when needed.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const extract = require('extract-zip');
const { download } = require('./http');

const isWin = process.platform === 'win32';
const JAVA_EXE = isWin ? 'java.exe' : 'java';

function run(file, args, timeout = 8000) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, windowsHide: true }, (err, stdout, stderr) => {
      resolve({ err, out: `${stdout || ''}${stderr || ''}` });
    });
  });
}

function parseMajor(versionString) {
  const m = /^(\d+)(?:\.(\d+))?/.exec(versionString);
  if (!m) return null;
  const a = parseInt(m[1], 10);
  return a === 1 ? parseInt(m[2], 10) : a; // "1.8.0_402" -> 8
}

async function probe(javaPath) {
  const { out } = await run(javaPath, ['-version']);
  const m = /version "([^"]+)"/.exec(out);
  if (!m) return null;
  const vendorLine = out.split(/\r?\n/).find((l) => /Runtime Environment/.test(l)) || '';
  const vendor = /Temurin/i.test(vendorLine) ? 'Eclipse Temurin'
    : /Microsoft/i.test(vendorLine) ? 'Microsoft'
    : /Zulu/i.test(vendorLine) ? 'Azul Zulu'
    : /Corretto/i.test(vendorLine) ? 'Amazon Corretto'
    : /GraalVM/i.test(out) ? 'GraalVM'
    : /Oracle|Java\(TM\)/i.test(vendorLine) ? 'Oracle'
    : 'Java';
  return { path: javaPath, version: m[1], major: parseMajor(m[1]), vendor };
}

function subdirs(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, d.name));
  } catch {
    return [];
  }
}

function candidatePaths(ownJavaRoot) {
  const out = [];
  const add = (p) => p && out.push(p);
  // Runtimes Spawnpoint downloaded itself
  for (const d of subdirs(ownJavaRoot)) add(path.join(d, 'bin', JAVA_EXE));
  if (process.env.JAVA_HOME) add(path.join(process.env.JAVA_HOME, 'bin', JAVA_EXE));

  if (isWin) {
    const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramW6432,
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
    const vendors = ['Java', 'Eclipse Adoptium', 'Eclipse Foundation', 'AdoptOpenJDK', 'Microsoft', 'Zulu',
      'BellSoft', 'Amazon Corretto', 'Semeru', 'OpenJDK', 'GraalVM', 'Temurin'];
    for (const r of roots) for (const v of vendors) for (const d of subdirs(path.join(r, v))) add(path.join(d, 'bin', JAVA_EXE));

    // Java runtimes bundled with the official Minecraft Launcher
    const mcRuntimeRoots = [
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Packages', 'Microsoft.4297127D64EC6_8wekyb3d8bbwe', 'LocalCache', 'Local', 'runtime'),
      process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Minecraft Launcher', 'runtime'),
      process.env.APPDATA && path.join(process.env.APPDATA, '.minecraft', 'runtime'),
    ].filter(Boolean);
    for (const r of mcRuntimeRoots) {
      for (const comp of subdirs(r)) {
        for (const plat of subdirs(comp)) for (const inner of subdirs(plat)) add(path.join(inner, 'bin', JAVA_EXE));
      }
    }
  } else {
    for (const r of ['/usr/lib/jvm', '/Library/Java/JavaVirtualMachines']) {
      for (const d of subdirs(r)) {
        add(path.join(d, 'bin', JAVA_EXE));
        add(path.join(d, 'Contents', 'Home', 'bin', JAVA_EXE));
      }
    }
  }
  return out;
}

async function onPath() {
  const { out, err } = await run(isWin ? 'where' : 'which', isWin ? ['java'] : ['-a', 'java']);
  if (err) return [];
  return out.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && fs.existsSync(s));
}

async function detect(ownJavaRoot) {
  const all = [...candidatePaths(ownJavaRoot), ...(await onPath())].filter((p) => fs.existsSync(p));
  const seen = new Set();
  const unique = [];
  for (const p of all) {
    let key;
    try {
      key = fs.realpathSync(p).toLowerCase();
    } catch {
      key = p.toLowerCase();
    }
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(p);
    }
  }
  const results = (await Promise.all(unique.map(probe))).filter(Boolean);
  results.forEach((r) => (r.managed = r.path.startsWith(ownJavaRoot)));
  return results.sort((a, b) => b.major - a.major);
}

/** Pick the best runtime for a required major version (exact match, then the smallest newer one). */
function pick(runtimes, required) {
  if (!required) return runtimes[0] || null;
  const exact = runtimes.filter((r) => r.major === required);
  if (exact.length) return exact.find((r) => r.managed) || exact[0];
  // Old Minecraft (Java 8) and old Forge break on newer Java, so only go newer for 16+.
  if (required >= 16) {
    const newer = runtimes.filter((r) => r.major > required).sort((a, b) => a.major - b.major);
    if (newer.length) return newer[0];
  }
  return null;
}

async function installTemurin(major, ownJavaRoot, onProgress = () => {}) {
  const osName = isWin ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';
  const arch = { x64: 'x64', arm64: 'aarch64', ia32: 'x32' }[process.arch] || 'x64';
  const ext = isWin ? 'zip' : 'tar.gz';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-java-'));
  const archive = path.join(tmpDir, `temurin.${ext}`);
  let lastErr;
  for (const image of ['jre', 'jdk']) {
    try {
      const url = `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/${arch}/${image}/hotspot/normal/eclipse?project=jdk`;
      await download(url, archive, (got, total) => onProgress({ phase: 'download', got, total, text: `Downloading Java ${major} (${image.toUpperCase()})` }));
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw new Error(`Couldn't download Java ${major}: ${lastErr.message}`);

  onProgress({ phase: 'extract', text: `Unpacking Java ${major}…` });
  const unpackDir = path.join(tmpDir, 'unpacked');
  if (isWin) {
    await extract(archive, { dir: unpackDir });
  } else {
    fs.mkdirSync(unpackDir);
    const { err } = await run('tar', ['-xzf', archive, '-C', unpackDir], 120000);
    if (err) throw err;
  }
  const top = subdirs(unpackDir)[0];
  if (!top) throw new Error('The Java download was empty');
  const target = path.join(ownJavaRoot, `temurin-${major}`);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(ownJavaRoot, { recursive: true });
  try {
    fs.renameSync(top, target);
  } catch {
    fs.cpSync(top, target, { recursive: true });
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  const javaPath = path.join(target, 'bin', JAVA_EXE);
  const info = await probe(javaPath);
  if (!info) throw new Error('Java was downloaded but does not run');
  info.managed = true;
  return info;
}

module.exports = { detect, pick, probe, installTemurin };
