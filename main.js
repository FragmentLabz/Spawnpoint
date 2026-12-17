// Test hook: lets automated UI tests replace network calls. Unused in normal runs.
if (process.env.SPAWNPOINT_MOCK_FETCH) require(process.env.SPAWNPOINT_MOCK_FETCH);

const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const { Config } = require('./lib/config');
const { ServerManager } = require('./lib/server');
const versions = require('./lib/versions');
const java = require('./lib/java');
const installer = require('./lib/installer');
const props = require('./lib/properties');
const players = require('./lib/players');
const backups = require('./lib/backups');
const { PortForwarder, isPrivateIp } = require('./lib/upnp');
const { lanAddresses } = require('./lib/netinfo');
const { getText, UA } = require('./lib/http');
const { autoUpdater } = require('electron-updater');

if (!app.requestSingleInstanceLock()) app.quit();

const config = new Config(app.getPath('userData'));
const server = new ServerManager();
const javaRoot = path.join(app.getPath('userData'), 'java');
let win = null;
let quitting = false;
let busy = null; // name of a long task in progress (install / backup / restore)

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

server.on('line', (l) => send('server:line', l));
server.on('state', (s) => send('server:state', s));

// ---------- port forwarding (UPnP) ----------
const forwarder = new PortForwarder({
  // Test hook for automated UI tests (points discovery at a fake router). Unused in normal runs.
  discoverOpts: process.env.SPAWNPOINT_UPNP_TEST
    ? { localAddresses: ['127.0.0.1'], target: { address: '127.0.0.1', port: Number(process.env.SPAWNPOINT_UPNP_TEST) } }
    : {},
  onStatus: (st) => {
    send('net:portStatus', st);
    if (st.state === 'open') server.info(`Port ${st.port} is forwarded on your router${st.router ? ` (${st.router})` : ''}.`);
    if (st.state === 'failed') server.info(`Couldn't forward port ${st.port}: ${st.error}`);
  },
});

function serverPortNumber() {
  try {
    return Number(props.read(config.get().serverDir).values['server-port']) || 25565;
  } catch {
    return 25565;
  }
}

let prevState = 'stopped';
server.on('state', (st) => {
  const was = prevState;
  prevState = st.state;
  if (!config.get().portForward.enabled) return;
  if (was === 'stopped' && st.state === 'starting') forwarder.open(serverPortNumber());
  // Keep the port open through an automatic restart; close it once the server is really down.
  // Deferred a tick, because the crash handler schedules its restart just after announcing "stopped".
  if (st.state === 'stopped') {
    setTimeout(() => {
      if (server.state === 'stopped' && !server.restartTimer) forwarder.close();
    }, 0);
  }
});


function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#0d0f13',
    title: 'Spawnpoint',
    icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0d0f13', symbolColor: '#c3c9d6', height: 38 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  win.on('close', async (e) => {
    if (quitting || server.state === 'stopped') return;
    e.preventDefault();
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Stop server and quit', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
      title: 'Server is running',
      message: 'Your Minecraft server is still running.',
      detail: 'Spawnpoint will save the world and stop the server safely before closing.',
    });
    if (response !== 0) return;
    quitting = true;
    send('app:quitting');
    await server.stop();
    await Promise.race([forwarder.close(), new Promise((r) => setTimeout(r, 5000))]);
    app.quit();
  });
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
app.whenReady().then(() => {
  createWindow();
  setupUpdates();
});
app.on('window-all-closed', () => app.quit());

// ---------- helpers ----------

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      return { ok: false, error: err?.message || String(err) };
    }
  });
}

function requireDir() {
  const dir = config.get().serverDir;
  if (!dir) throw new Error('Set up a server first');
  return dir;
}

async function withBusy(name, fn) {
  if (busy) throw new Error(`Please wait for the current ${busy} to finish`);
  busy = name;
  send('task:busy', busy);
  try {
    return await fn();
  } finally {
    busy = null;
    send('task:busy', null);
    send('task:progress', null);
  }
}

async function localIPs() {
  // Trust, in order: the address the user picked, the one the router answered UPnP on, then a best guess.
  const preferred = [config.get().lanAddress, forwarder.gw?.localAddress, forwarder.status?.internalClient].filter(Boolean);
  return lanAddresses({ preferred });
}

// ---------- app / config ----------

handle('app:info', async () => ({
  version: app.getVersion(),
  platform: process.platform,
  totalMemMB: Math.floor(os.totalmem() / 1048576),
  freeMemMB: Math.floor(os.freemem() / 1048576),
  // Home folder, not Documents: OneDrive often syncs Documents, which locks and can corrupt world files.
  defaultServerDir: path.join(app.getPath('home'), 'Spawnpoint', 'server'),
  localIPs: await localIPs(),
  busy,
}));
handle('config:get', () => config.get());
handle('config:set', (patch) => {
  const before = config.get();
  const after = config.set(patch);
  if (server.cfg && before !== after) server.cfg = { ...server.cfg, autoRestart: after.autoRestart };
  return after;
});
handle('net:lan', () => localIPs());
handle('net:setLan', async (address) => {
  config.set({ lanAddress: address || null });
  return localIPs();
});
handle('net:publicIp', async () => (await getText('https://api.ipify.org')).trim());
handle('net:portStatus', () => ({ ...forwarder.status, enabled: config.get().portForward.enabled }));
handle('net:portForward', async (enabled) => {
  config.set({ portForward: { enabled } });
  if (!enabled) await forwarder.close();
  else if (server.state !== 'stopped') await forwarder.open(serverPortNumber());
  return { ...forwarder.status, enabled };
});
handle('net:portRetry', async () => {
  forwarder.gw = null; // look for the router again
  return forwarder.open(serverPortNumber());
});
// Ask an outside service to ping the server on our public IP: the real test of "can friends join?"
handle('net:checkPort', async () => {
  if (server.state !== 'running') throw new Error('Start the server first, then check');
  const port = serverPortNumber();
  const ip = (await getText('https://api.ipify.org')).trim();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(`https://api.mcstatus.io/v2/status/java/${ip}:${port}`, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'The checking service took too long to answer. Try again in a minute.' : `Couldn't reach the checking service: ${e.message}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`The checking service answered ${res.status}. Try again in a minute.`);
  const j = await res.json();
  const routerIp = forwarder.status.externalIp || null;
  return {
    reachable: !!j.online,
    ip,
    port,
    cached: res.headers.get('x-cache-hit') === 'true',
    cacheSecs: Number(res.headers.get('x-cache-time-remaining')) || 0,
    routerIp,
    cgnat: routerIp ? isPrivateIp(routerIp) : false,
    doubleNat: !!routerIp && !isPrivateIp(routerIp) && routerIp !== ip,
    forwarding: forwarder.status.state,
  };
});

handle('dialog:folder', async (opts = {}) => {
  const r = await dialog.showOpenDialog(win, { title: opts.title || 'Choose a folder', defaultPath: opts.defaultPath, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
handle('dialog:java', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose java.exe',
    properties: ['openFile'],
    filters: process.platform === 'win32' ? [{ name: 'Java', extensions: ['exe'] }] : [],
  });
  if (r.canceled) return null;
  const info = await java.probe(r.filePaths[0]);
  if (!info) throw new Error("That file doesn't look like a working Java");
  return info;
});
handle('shell:open', (rel = '') => {
  const dir = requireDir();
  const target = path.join(dir, rel);
  fs.mkdirSync(target, { recursive: true });
  return shell.openPath(target);
});
handle('shell:openPath', (p) => shell.openPath(p));
handle('shell:external', (url) => /^https?:\/\//.test(url) && shell.openExternal(url));

// ---------- versions / java / install ----------

handle('versions:list', (type, opts) => versions.list(type, opts));
handle('versions:loaders', (type, mc) => versions.loaders(type, mc));
handle('versions:java', (mc) => versions.requiredJava(mc));

handle('java:detect', () => java.detect(javaRoot));
handle('java:install', (major) =>
  withBusy('Java download', () => java.installTemurin(major, javaRoot, (p) => send('task:progress', p))));

handle('install:inspect', (dir) => installer.inspectFolder(dir));

handle('install:run', (spec) =>
  withBusy('install', async () => {
    if (server.state !== 'stopped') throw new Error('Stop the server before installing');
    if (!spec.dir || !path.isAbsolute(spec.dir)) throw new Error('Choose a full folder path, like C:\\Users\\you\\Spawnpoint\\server');
    spec = { ...spec, dir: path.resolve(spec.dir) };
    const log = (line) => send('install:log', line);
    const result = await installer.install(spec, log, (p) => send('task:progress', p));
    config.set({ serverDir: spec.dir, installed: result, javaPath: spec.javaPath || config.get().javaPath });
    return config.get();
  }));

handle('install:import', ({ dir, type, mcVersion, launchArgs, javaPath }) => {
  if (!launchArgs || !launchArgs.length) throw new Error('Choose which jar starts the server');
  return config.set({
    serverDir: dir,
    javaPath: javaPath || config.get().javaPath,
    installed: { type, mcVersion: mcVersion || null, loaderVersion: null, launchArgs, installedAt: Date.now(), imported: true },
    eulaAccepted: config.get().eulaAccepted || fs.existsSync(path.join(dir, 'eula.txt')) && /eula\s*=\s*true/i.test(fs.readFileSync(path.join(dir, 'eula.txt'), 'utf8')),
  });
});

// ---------- server ----------

handle('server:status', () => ({ ...server.status(), lines: server.lines }));
handle('server:start', () => {
  if (busy) throw new Error(`Please wait for the current ${busy} to finish`);
  server.start(config.get());
  return server.status();
});
handle('server:stop', async () => {
  await server.stop();
  return server.status();
});
handle('server:restart', async () => {
  await server.restart(config.get());
  return server.status();
});
handle('server:kill', () => server.kill());
handle('server:send', (cmd) => server.send(cmd));
handle('server:clearLog', () => {
  server.lines = [];
});

// ---------- properties / players ----------

handle('props:get', () => props.read(requireDir()));
handle('props:set', (patch) => props.write(requireDir(), patch));
handle('players:lists', () => players.lists(requireDir()));
handle('players:act', (a) => players.act(requireDir(), server, a));

// ---------- backups ----------

function backupDir() {
  const d = config.backupDir();
  if (!d) throw new Error('Set up a server first');
  return d;
}

async function runBackup(kind) {
  return withBusy('backup', async () => {
    const r = await backups.create({
      serverDir: requireDir(),
      backupDir: backupDir(),
      server,
      kind,
      onProgress: (got, total) => send('task:progress', { text: 'Backing up world', got, total }),
      log: (t) => server.info(t),
    });
    config.set({ lastBackupAt: Date.now() });
    if (kind === 'auto') backups.prune(backupDir(), config.get().backups.keep);
    send('backups:changed');
    return r;
  });
}

handle('backups:list', () => ({ dir: backupDir(), items: backups.list(backupDir()), lastBackupAt: config.get().lastBackupAt }));
handle('backups:create', () => runBackup('manual'));
handle('backups:restore', (name) =>
  withBusy('restore', async () => {
    await backups.restore({ serverDir: requireDir(), backupDir: backupDir(), name, server, log: (t) => server.info(t) });
    send('backups:changed');
  }));
handle('backups:delete', (name) => {
  backups.remove(backupDir(), name);
  send('backups:changed');
});
handle('backups:openFolder', () => {
  fs.mkdirSync(backupDir(), { recursive: true });
  return shell.openPath(backupDir());
});

// Automatic backups: only while the server is running (nothing changes when it's off).
setInterval(() => {
  const c = config.get();
  if (!c.backups.auto || server.state !== 'running' || busy) return;
  const due = (c.lastBackupAt || 0) + c.backups.intervalHours * 3600 * 1000;
  const runningFor = Date.now() - (server.startedAt || Date.now());
  if (Date.now() >= due && runningFor > 2 * 60 * 1000) {
    runBackup('auto').catch((e) => server.info(`Automatic backup failed: ${e.message}`));
  }
}, 60 * 1000);


// ---------- auto-updates (GitHub Releases: FragmentLabz/Spawnpoint) ----------
// Downloads new versions in the background. Installing asks first (the "Update ready" button);
// if the person never clicks it, the update installs the next time the app closes.
let updateStatus = { state: app.isPackaged ? 'idle' : 'dev', version: app.getVersion() };

function setUpdate(patch) {
  updateStatus = { ...updateStatus, ...patch, version: app.getVersion() };
  send('update:status', updateStatus);
}

function setupUpdates() {
  if (!app.isPackaged) return; // nothing to update when running from source
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => setUpdate({ state: 'checking', error: null }));
  autoUpdater.on('update-not-available', () => setUpdate({ state: 'latest', checkedAt: Date.now() }));
  autoUpdater.on('update-available', (info) => setUpdate({ state: 'downloading', newVersion: info.version, percent: 0 }));
  autoUpdater.on('download-progress', (p) => setUpdate({ state: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (info) => setUpdate({ state: 'ready', newVersion: info.version, notes: info.releaseNotes || null }));
  autoUpdater.on('error', (err) => setUpdate({ state: 'error', error: friendlyUpdateError(err), checkedAt: Date.now() }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 4 * 60 * 60 * 1000);
}

function friendlyUpdateError(err) {
  const m = String(err?.message || err);
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|net::ERR/i.test(m)) return "Couldn't reach GitHub to check for updates. Check your internet connection.";
  if (/404/.test(m)) return 'No releases found yet.';
  return m.split('\n')[0].slice(0, 200);
}

handle('update:status', () => updateStatus);
handle('update:check', async () => {
  if (!app.isPackaged) throw new Error('Updates only work in the installed app');
  await autoUpdater.checkForUpdates();
  return updateStatus;
});
handle('update:install', async () => {
  if (updateStatus.state !== 'ready') throw new Error('No update is ready yet');
  quitting = true;
  send('app:quitting');
  // Shut the Minecraft server down properly first, so the world is saved and the port is closed.
  if (server.state !== 'stopped' || server.restartTimer) await server.stop();
  await Promise.race([forwarder.close(), new Promise((r) => setTimeout(r, 5000))]);
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
});
