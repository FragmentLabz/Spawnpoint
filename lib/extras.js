// Add-ons Spawnpoint sets up for you: Simple Voice Chat (proximity voice) and BlueMap (live web map).
// Both are ordinary mods/plugins from Modrinth; this file knows where their settings live and how
// to read and change the few settings Spawnpoint cares about (ports, BlueMap's download consent).
const fs = require('fs');
const path = require('path');

const VOICE = { slug: 'simple-voice-chat', id: 'voicechat', defaultPort: 24454 };
const MAP = { slug: 'bluemap', id: 'bluemap', defaultPort: 8100 };

const MODDED = ['fabric', 'forge', 'neoforge'];
const supports = (type) => MODDED.includes(type) || type === 'paper';

// ---------------------------------------------------------------- small config file helpers

/** key=value files (voicechat-server.properties). */
function readProps(file) {
  const out = {};
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([^#!=\s][^=]*?)\s*=\s*(.*)$/.exec(line);
      if (m) out[m[1]] = m[2].trim();
    }
  } catch { /* missing */ }
  return out;
}

function writeProps(file, patch) {
  let lines = [];
  try {
    lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  } catch { /* new file */ }
  const left = new Map(Object.entries(patch));
  lines = lines.map((line) => {
    const m = /^\s*([^#!=\s][^=]*?)\s*=/.exec(line);
    if (m && left.has(m[1])) {
      const v = left.get(m[1]);
      left.delete(m[1]);
      return `${m[1]}=${v}`;
    }
    return line;
  });
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [k, v] of left) lines.push(`${k}=${v}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

/** BlueMap's HOCON files: only simple `key: value` lines at the top level are touched. */
function readHocon(file, key) {
  try {
    const m = new RegExp(`^\\s*${key}\\s*[:=]\\s*("?)([^"\\r\\n#]*)\\1`, 'm').exec(fs.readFileSync(file, 'utf8'));
    return m ? m[2].trim() : null;
  } catch {
    return null;
  }
}

function writeHocon(file, key, value) {
  let text = fs.readFileSync(file, 'utf8');
  const re = new RegExp(`^(\\s*${key}\\s*[:=]\\s*).*$`, 'm');
  text = re.test(text) ? text.replace(re, `$1${value}`) : `${text.replace(/\s*$/, '')}\n${key}: ${value}\n`;
  fs.writeFileSync(file, text);
}

// ---------------------------------------------------------------- Simple Voice Chat

function voiceFile(serverDir, type) {
  return type === 'paper'
    ? path.join(serverDir, 'plugins', 'voicechat', 'voicechat-server.properties')
    : path.join(serverDir, 'config', 'voicechat', 'voicechat-server.properties');
}

/** @param modIndex jarinfo.indexFolder() of mods/ or plugins/ */
function voiceStatus(serverDir, type, modIndex = {}) {
  const jar = modIndex[VOICE.id] || null;
  const file = voiceFile(serverDir, type);
  const exists = fs.existsSync(file);
  const p = exists ? readProps(file) : {};
  let port = parseInt(p.port, 10);
  // -1 means "use the Minecraft port" in newer versions of the mod
  const sameAsGame = port === -1;
  if (!Number.isFinite(port) || port === 0) port = VOICE.defaultPort;
  return {
    installed: !!jar,
    enabled: !!jar?.enabled,
    file: jar?.file || null,
    configured: exists,
    port,
    sameAsGame,
    voiceHost: p.voice_host || '',
  };
}

function setVoice(serverDir, type, patch) {
  const out = {};
  if (patch.port !== undefined) out.port = String(patch.port);
  if (patch.voiceHost !== undefined) out.voice_host = String(patch.voiceHost || '');
  writeProps(voiceFile(serverDir, type), out);
}

// ---------------------------------------------------------------- BlueMap

function mapDir(serverDir, type) {
  return type === 'paper' ? path.join(serverDir, 'plugins', 'BlueMap') : path.join(serverDir, 'config', 'bluemap');
}

function mapStatus(serverDir, type, modIndex = {}) {
  const jar = modIndex[MAP.id] || null;
  const dir = mapDir(serverDir, type);
  const core = path.join(dir, 'core.conf');
  const web = path.join(dir, 'webserver.conf');
  const accepted = readHocon(core, 'accept-download');
  const port = parseInt(readHocon(web, 'port'), 10) || MAP.defaultPort;
  const webOn = readHocon(web, 'enabled');
  return {
    installed: !!jar,
    enabled: !!jar?.enabled,
    file: jar?.file || null,
    configured: fs.existsSync(core),
    accepted: accepted === 'true',
    webserver: webOn !== 'false',
    port,
  };
}

/** Say yes to BlueMap downloading Minecraft's textures (it can't draw the map without them). */
function acceptMapDownload(serverDir, type) {
  const core = path.join(mapDir(serverDir, type), 'core.conf');
  if (!fs.existsSync(core)) return false;
  if (readHocon(core, 'accept-download') === 'true') return false;
  writeHocon(core, 'accept-download', 'true');
  return true;
}

function setMapPort(serverDir, type, port) {
  const web = path.join(mapDir(serverDir, type), 'webserver.conf');
  if (!fs.existsSync(web)) throw new Error('Start the server once with the map installed first, so BlueMap creates its settings');
  writeHocon(web, 'port', String(port));
}

/** BlueMap's log line when it's waiting for the download to be accepted. */
// BlueMap 5: "You must accept the required file download in order for BlueMap to work!"
const MAP_NEEDS_ACCEPT = /accept the required file download|change the setting \(?accept-download\)?|accept-download: ?false/i;

module.exports = { VOICE, MAP, supports, voiceStatus, setVoice, voiceFile, mapStatus, acceptMapDownload, setMapPort, mapDir, readProps, writeProps, readHocon, writeHocon, MAP_NEEDS_ACCEPT };
