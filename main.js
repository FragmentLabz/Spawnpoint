// Test hook: lets automated UI tests replace network calls. Unused in normal runs.
if (process.env.SPAWNPOINT_MOCK_FETCH) require(process.env.SPAWNPOINT_MOCK_FETCH);

const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, nativeImage, safeStorage } = require('electron');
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
const reset = require('./lib/reset');
const { PortForwarder, isPrivateIp } = require('./lib/upnp');
const { lanAddresses } = require('./lib/netinfo');
const { getText, UA } = require('./lib/http');
const { autoUpdater } = require('electron-updater');
const firewall = require('./lib/firewall');
const mods = require('./lib/mods');
const serverpack = require('./lib/serverpack');
const ftb = require('./lib/ftb');
const { PerfMonitor } = require('./lib/perf');
const { Playit } = require('./lib/playit');
const { DiscordLink, tellrawFor } = require('./lib/discord');
const { RemoteServer, isRemoteCall, remoteContext, hashPassword, remoteUrls } = require('./lib/remote');
const crash = require('./lib/crash');
const jarinfo = require('./lib/jarinfo');
const friendspack = require('./lib/friendspack');
const { SessionLog, summary: playerSummary } = require('./lib/playerstats');
const { WakeListener } = require('./lib/sleeper');
const extras = require('./lib/extras');
const files = require('./lib/files');

if (!app.requestSingleInstanceLock()) app.quit();

const config = new Config(app.getPath('userData'));
const server = new ServerManager();
const javaRoot = path.join(app.getPath('userData'), 'java');
let win = null;
let tray = null;
let quitting = false;
const startHidden = process.argv.includes('--hidden'); // launched by "Start with Windows"
let busy = null; // name of a long task in progress (install / backup / restore)
let sleepState = 'off'; // 'off' | 'asleep' (stopped, Spawnpoint answering on the port) — see the 1.8 section
let remote = null; // remote-control web server (lib/remote.js), set up further down

/** Push an update to the app window and to any browser using remote control. */
function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  remote?.broadcast(channel, payload);
}

server.on('line', (l) => send('server:line', l));
server.on('state', (s) => send('server:state', s));

// ---------- port forwarding (UPnP) ----------
let lastFwState = 'off';
const forwarder = new PortForwarder({
  // Test hook for automated UI tests (points discovery at a fake router). Unused in normal runs.
  discoverOpts: process.env.SPAWNPOINT_UPNP_TEST
    ? { localAddresses: ['127.0.0.1'], target: { address: '127.0.0.1', port: Number(process.env.SPAWNPOINT_UPNP_TEST) } }
    : {},
  onStatus: (st) => {
    send('net:portStatus', st);
    // Only on changes: the status is also re-sent when extra ports (voice chat, map) are added.
    if (st.state === 'open' && lastFwState !== 'open') server.info(`Port ${st.port} is forwarded on your router${st.router ? ` (${st.router})` : ''}.`);
    if (st.state === 'failed' && lastFwState !== 'failed') server.info(`Couldn't forward port ${st.port}: ${st.error}`);
    lastFwState = st.state;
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
      if (server.state === 'stopped' && !server.restartTimer && sleepState === 'off') forwarder.close();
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
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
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
  win.once('ready-to-show', () => {
    if (!startHidden) win.show();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  win.on('close', async (e) => {
    if (quitting) return;
    e.preventDefault();
    if (config.get().background.closeToTray && tray) {
      win.hide();
      if (!config.get().trayHintShown) {
        config.set({ trayHintShown: true });
        tray.displayBalloon?.({ title: 'Spawnpoint is still running', content: 'Your server keeps running in the background. Right-click this icon to quit.', iconType: 'info' });
      }
      return;
    }
    if (server.state !== 'stopped' || server.restartTimer) {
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
    }
    quitApp();
  });
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Stop everything properly: server (world saved), router port, tunnel, Discord bot. */
async function shutdown() {
  quitting = true;
  send('app:quitting');
  if (server.state !== 'stopped' || server.restartTimer) await server.stop();
  await Promise.race([
    Promise.all([sleeper.stop(), forwarder.close(), playit.stop(), discord.disconnect(), remote.stop()]),
    new Promise((r) => setTimeout(r, 6000)),
  ]);
}

let quitStarted = false;
async function quitApp() {
  if (quitStarted) return;
  quitStarted = true;
  await shutdown();
  if (tray) tray.destroy();
  app.quit();
}

// ---------- tray ----------
function trayMenu() {
  const st = server.state;
  const running = st === 'running' || st === 'starting';
  return Menu.buildFromTemplate([
    { label: 'Open Spawnpoint', click: showWindow },
    { type: 'separator' },
    { label: running ? 'Stop server' : 'Start server', enabled: st !== 'stopping' && !!config.get().installed,
      click: () => (running ? server.stop() : startServerSafely().catch((e) => server.info(`Couldn't start: ${e.message}`))) },
    { label: 'Restart server', enabled: st === 'running', click: () => server.restart(config.get()).catch(() => {}) },
    { type: 'separator' },
    { label: 'Quit Spawnpoint', click: () => quitApp() },
  ]);
}

function updateTray() {
  if (!tray) return;
  const n = server.players.size;
  const label = { running: `Online · ${n} player${n === 1 ? '' : 's'}`, starting: 'Starting…', stopping: 'Stopping…', stopped: sleepState === 'asleep' ? 'Asleep (wakes when someone joins)' : 'Offline' }[server.state];
  tray.setToolTip(`Spawnpoint · ${label}`);
  tray.setContextMenu(trayMenu());
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'));
  tray = new Tray(icon.isEmpty() ? icon : icon.resize({ width: 16, height: 16 }));
  tray.on('click', showWindow);
  tray.on('double-click', showWindow);
  updateTray();
}

function applyLoginItem() {
  if (!app.isPackaged) return; // in development this would register electron.exe instead
  try {
    app.setLoginItemSettings({ openAtLogin: !!config.get().background.startWithWindows, args: ['--hidden'] });
  } catch { /* not supported here */ }
}

async function startServerSafely() {
  if (busy) throw new Error(`Please wait for the current ${busy} to finish`);
  if (server.state !== 'stopped') return;
  if (sleepState !== 'off') await endSleep({ keepPort: true }); // free the port for the real server
  server.start(config.get());
}

app.on('second-instance', showWindow);
app.whenReady().then(() => {
  createWindow();
  try {
    createTray();
  } catch (e) {
    console.error('Tray unavailable:', e.message);
  }
  applyLoginItem();
  setupUpdates();
  startDiscordBot();
  remote.apply().catch((e) => console.error('Remote access:', e.message));
  const c = config.get();
  if (c.background.autoStartServer && c.installed && c.eulaAccepted) {
    setTimeout(() => startServerSafely().catch((e) => server.info(`Auto-start failed: ${e.message}`)), 2500);
  }
});
app.on('window-all-closed', () => {
  if (quitting) app.quit();
});
app.on('before-quit', (e) => {
  // e.g. Windows shutting down or the updater: make sure the server stops cleanly first.
  if (!quitStarted && !updateInstalling) {
    e.preventDefault();
    quitApp();
  }
});

// ---------- helpers ----------

const handlers = new Map(); // channel -> fn, shared by the app window (IPC) and remote control (HTTP)
function handle(channel, fn) {
  handlers.set(channel, fn);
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
// The renderer never sees the encrypted bot token, just whether one is saved.
function redact(c) {
  const out = { ...c, discord: { ...c.discord, hasBotToken: !!c.discord.botTokenEnc } };
  delete out.discord.botTokenEnc;
  out.remote = { enabled: !!c.remote.enabled, port: c.remote.port, hasPassword: !!c.remote.password };
  return out;
}
handle('config:get', () => redact(config.get()));
handle('config:set', (patch = {}) => {
  // Remote-access settings and the bot token only change through their own actions below.
  patch = { ...patch };
  delete patch.remote;
  if (patch.discord) { patch.discord = { ...patch.discord }; delete patch.discord.botTokenEnc; }
  const before = config.get();
  const after = config.set(patch);
  if (server.cfg && before !== after) server.cfg = { ...server.cfg, autoRestart: after.autoRestart };
  if (patch.background && 'startWithWindows' in patch.background) applyLoginItem();
  if (patch.discord && 'webhookUrl' in patch.discord) after.discord = { ...after.discord };
  return redact(after);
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
handle('shell:external', (url) => !isRemoteCall() && /^https?:\/\//.test(url) && shell.openExternal(url));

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
handle('server:start', async () => {
  await startServerSafely();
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

// ---------- reset ----------

const resetProgress = (got, total) => send('task:progress', { text: 'Backing up world before the reset', got, total });

// Fresh world, same server: back up the world, delete it, and the next start makes a new one.
handle('reset:world', ({ clearSeed = false } = {}) =>
  withBusy('reset', async () => {
    const r = await reset.resetWorld({ serverDir: requireDir(), backupDir: backupDir(), server, clearSeed, log: (t) => server.info(t), onProgress: resetProgress });
    if (r.backup) config.set({ lastBackupAt: Date.now() });
    send('backups:changed');
    return r;
  }));

// Start over: back up the world, move every server file aside, and hand back to the setup wizard.
handle('reset:all', ({ keepSettings = true } = {}) =>
  withBusy('reset', async () => {
    const r = await reset.resetAll({ serverDir: requireDir(), backupDir: backupDir(), server, keepSettings, log: (t) => server.info(t), onProgress: resetProgress });
    // Same folder, nothing installed: the setup wizard installs into it next.
    config.set({ installed: null, ...(r.backup ? { lastBackupAt: Date.now() } : {}) });
    send('backups:changed');
    return { ...r, config: redact(config.get()) };
  }));

handle('reset:oldServersDir', () => path.dirname(reset.oldServerDir(requireDir())));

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
let updateInstalling = false;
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
  // Shut the Minecraft server down properly first, so the world is saved and the port is closed.
  await shutdown();
  updateInstalling = true;
  quitStarted = true;
  if (tray) tray.destroy();
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
});


// =====================================================================================
// 1.3 features: performance, Discord, playit.gg, scheduled restarts, firewall, mods
// =====================================================================================

// ---------- performance ----------
const perf = new PerfMonitor(server);
perf.on('sample', (smp) => send('perf:sample', smp));
handle('perf:get', () => perf.snapshot());

// ---------- server events → tray, Discord, playit ----------
let prevPlayers = new Set();
let lastNotifiedState = 'stopped';
server.on('state', (st) => {
  updateTray();
  // Joins and leaves
  const now = new Set(st.players);
  for (const p of now) if (!prevPlayers.has(p)) discord.notify('join', { name: p, count: now.size });
  for (const p of prevPlayers) if (!now.has(p)) discord.notify('leave', { name: p, count: now.size });
  prevPlayers = now;
  // Online / offline / crash (once per change)
  if (st.state !== lastNotifiedState && (st.state === 'running' || st.state === 'stopped')) {
    const was = lastNotifiedState;
    lastNotifiedState = st.state;
    if (st.state === 'running') {
      const i = config.get().installed || {};
      discord.notify('online', { address: friendAddress(), version: `${i.type || ''} ${i.mcVersion || ''}`.trim() });
    } else if (was !== 'stopped') {
      setTimeout(() => {
        // Crashes are posted by explainCrash() once it knows why.
        if (!server.lastExit?.crashed && !scheduledRestartInProgress && sleepState === 'off') discord.notify('offline');
      }, 0);
    }
  }
  // playit tunnel follows the server
  if (st.state === 'starting' && config.get().playit.enabled) {
    playit.start(serverPortNumber(), (p) => send('task:progress', p)).then(() => send('task:progress', null));
  }
  if (st.state === 'stopped') {
    setTimeout(() => {
      if (server.state === 'stopped' && !server.restartTimer && sleepState === 'off') playit.stop();
    }, 0);
  }
});

/** The address to give friends: playit.gg if it's on, otherwise the public IP when the port is open. */
function friendAddress() {
  if (config.get().playit.enabled && playit.status.address) return playit.status.address;
  const port = serverPortNumber();
  const ip = forwarder.status.state === 'open' && !forwarder.status.cgnat ? forwarder.status.externalIp : null;
  return ip ? `${ip}${port === 25565 ? '' : ':' + port}` : null;
}

// ---------- Discord ----------
const discord = new DiscordLink({
  getConfig: () => config.get().discord,
  actions: {
    status: () => ({
      state: server.state,
      players: [...server.players],
      maxPlayers: server.maxPlayers,
      title: (() => { const i = config.get().installed; return i ? `${i.type[0].toUpperCase() + i.type.slice(1)} ${i.mcVersion || ''}`.trim() : 'Minecraft server'; })(),
      asleep: sleepState === 'asleep',
      address: friendAddress(),
    }),
    start: () => startServerSafely(),
    stop: () => server.stop(),
    restart: () => server.restart(config.get()),
    whitelistAdd: (name) => players.act(requireDir(), server, { action: 'whitelist-add', name }),
    friendsPack: () => buildFriendsPack(),
    playtime: () => playerSummary(requireDir(), sessionLog, [...server.players]).players,
  },
});
discord.on('bot', (b) => send('discord:bot', b));
discord.on('error', (m) => server.info(`Discord: ${m}`));

function decryptToken() {
  const enc = config.get().discord.botTokenEnc;
  if (!enc) return null;
  try {
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(enc, 'base64')) : Buffer.from(enc, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

function startDiscordBot() {
  const c = config.get().discord;
  const token = decryptToken();
  if (c.botEnabled && token) discord.connect(token).catch(() => {});
}

handle('discord:status', () => discord.bot);
handle('discord:testWebhook', (url) => discord.testWebhook(url));
handle('discord:connect', async (token) => {
  token = (token || '').trim() || decryptToken();
  if (!token) throw new Error('Paste your bot token first');
  const bot = await discord.connect(token);
  const enc = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(token).toString('base64') : Buffer.from(token).toString('base64');
  config.set({ discord: { botEnabled: true, botTokenEnc: enc } });
  return bot;
});
handle('discord:disconnect', async (forget) => {
  await discord.disconnect();
  config.set({ discord: { botEnabled: false, ...(forget ? { botTokenEnc: null } : {}) } });
  return discord.bot;
});

// ---------- playit.gg ----------
const playit = new Playit({ dataDir: app.getPath('userData') });
playit.on('status', (st) => send('playit:status', st));
playit.on('log', (line) => server.info(`playit.gg: ${line.replace(/^\S+\s+\S+\s+/, '')}`));
handle('playit:status', () => ({ ...playit.getStatus(), enabled: config.get().playit.enabled }));
handle('playit:link', async () => {
  await playit.ensureExe((p) => send('task:progress', p)).finally(() => send('task:progress', null));
  // From a browser, the dashboard shows an "Open playit.gg" button on that computer instead.
  await playit.link((url) => { if (!isRemoteCall()) shell.openExternal(url); });
  config.set({ playit: { enabled: true } });
  if (server.state !== 'stopped') await playit.start(serverPortNumber());
  else await playit.ensureTunnel(serverPortNumber()).catch((e) => playit.setStatus({ error: e.message }));
  return { ...playit.getStatus(), enabled: true };
});
handle('playit:cancelLink', () => playit.cancelLink());
handle('playit:unlink', async () => {
  config.set({ playit: { enabled: false } });
  return { ...(await playit.unlink()), enabled: false };
});
handle('playit:enable', async (on) => {
  config.set({ playit: { enabled: !!on } });
  if (!on) await playit.stop();
  else if (server.state !== 'stopped') await playit.start(serverPortNumber());
  return { ...playit.getStatus(), enabled: !!on };
});
handle('playit:refresh', async () => {
  await playit.ensureTunnel(serverPortNumber(), { waitMs: 0 });
  return { ...playit.getStatus(), enabled: config.get().playit.enabled };
});
handle('playit:openDashboard', () => shell.openExternal('https://playit.gg/account/tunnels'));

// ---------- scheduled restarts ----------
let scheduleArmed = null; // { key, timers }
let scheduledRestartInProgress = false;

function disarmSchedule() {
  if (scheduleArmed) scheduleArmed.timers.forEach(clearTimeout);
  scheduleArmed = null;
}

function nextScheduledRestart() {
  const s = config.get().schedule;
  const [h, m] = String(s.time || '05:00').split(':').map(Number);
  const now = new Date();
  const t = new Date(now);
  t.setHours(h || 0, m || 0, 0, 0);
  if (t <= now) t.setDate(t.getDate() + 1);
  return t;
}

function scheduleTick() {
  const s = config.get().schedule;
  if (!s.enabled || server.state !== 'running') {
    if (scheduleArmed && (!s.enabled || server.state === 'stopped')) disarmSchedule();
    return;
  }
  const target = nextScheduledRestart();
  const ms = target - Date.now();
  const key = target.toISOString();
  if (ms > 10 * 60 * 1000 || scheduleArmed?.key === key) return;
  disarmSchedule();
  const timers = [];
  const label = (sec) => (sec >= 60 ? `${sec / 60} minute${sec === 60 ? '' : 's'}` : `${sec} second${sec === 1 ? '' : 's'}`);
  for (const sec of [600, 300, 120, 60, 30, 10, 5, 4, 3, 2, 1]) {
    if (sec * 1000 > ms) continue;
    timers.push(setTimeout(() => {
      if (server.state === 'running') try { server.send(`say Server restarting in ${label(sec)}`, { silent: sec < 60 }); } catch { /* stopped */ }
    }, ms - sec * 1000));
  }
  timers.push(setTimeout(() => runScheduledRestart().catch((e) => server.info(`Scheduled restart failed: ${e.message}`)), ms));
  scheduleArmed = { key, timers };
  server.info(`Scheduled restart at ${target.toTimeString().slice(0, 5)}. Players will get warnings.`);
}

async function runScheduledRestart() {
  scheduleArmed = { key: scheduleArmed?.key, timers: [] };
  if (server.state !== 'running') return;
  scheduledRestartInProgress = true;
  try {
    discord.notify('restart');
    server.info('Scheduled restart: stopping the server…');
    await server.stop();
    if (config.get().schedule.backup) {
      await runBackup('auto').catch((e) => server.info(`Backup during the restart failed: ${e.message}`));
    }
    await startServerSafely();
  } finally {
    scheduledRestartInProgress = false;
  }
}
setInterval(scheduleTick, 15000);
handle('schedule:next', () => (config.get().schedule.enabled ? nextScheduledRestart().getTime() : null));

// ---------- firewall ----------
handle('firewall:status', () => firewall.status(config.get().javaPath, serverPortNumber()));
handle('firewall:fix', () => firewall.fix(config.get().javaPath, serverPortNumber()));

// ---------- mods & modpacks ----------
function modCtx() {
  const c = config.get();
  if (!c.serverDir || !c.installed) throw new Error('Set up a server first');
  return { serverDir: c.serverDir, type: c.installed.type, mcVersion: c.installed.mcVersion };
}
const modProgress = (p) => send('task:progress', p);
handle('mods:list', async () => {
  const c = modCtx();
  if (!mods.supports(c.type)) return { supported: false, folder: null, items: [] };
  return { supported: true, ...(await mods.listInstalled(c.serverDir, c.type)) };
});
handle('mods:search', (q) => {
  const c = modCtx();
  return mods.search({ ...q, type: q.kind === 'modpack' && !mods.supports(c.type) ? 'fabric' : c.type, mcVersion: q.kind === 'modpack' ? null : c.mcVersion });
});
handle('mods:install', (projectId) => withBusy('mod install', () =>
  mods.install({ ...modCtx(), projectId, onProgress: modProgress, log: (l) => server.info(l) })));
handle('mods:updates', () => {
  const c = modCtx();
  return mods.supports(c.type) ? mods.checkUpdates(c.serverDir, c.type, c.mcVersion) : [];
});
handle('mods:updateAll', () => withBusy('mod update', () =>
  mods.updateAll({ ...modCtx(), onProgress: modProgress, log: (l) => server.info(l) })));
handle('mods:toggle', ({ file, enabled }) => {
  const c = modCtx();
  mods.setEnabled(c.serverDir, c.type, file, enabled);
});
handle('mods:remove', (file) => {
  const c = modCtx();
  mods.remove(c.serverDir, c.type, file);
});
handle('mods:openFolder', () => {
  const c = modCtx();
  const dir = path.join(c.serverDir, mods.folderFor(c.type));
  fs.mkdirSync(dir, { recursive: true });
  return shell.openPath(dir);
});

/** Make sure we have a Java that can run this Minecraft version; download one if not. */
async function ensureJavaFor(mcVersion, log = () => {}) {
  const c = config.get();
  const req = await versions.requiredJava(mcVersion);
  const cur = c.javaPath ? await java.probe(c.javaPath) : null;
  if (cur && (cur.major === req || (req >= 16 && cur.major > req))) return c.javaPath;
  const found = java.pick(await java.detect(javaRoot), req);
  const javaPath = found ? found.path : (await java.installTemurin(req, javaRoot, modProgress)).path;
  log(`Using Java ${req} for Minecraft ${mcVersion}.`);
  return javaPath;
}

// Modpacks: read first (so the user can see what will change), then install.
const pendingPacks = new Map();
handle('dialog:mrpack', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose a modpack file',
    properties: ['openFile'],
    filters: [{ name: 'Modpack (Modrinth .mrpack or server pack .zip)', extensions: ['mrpack', 'zip'] }],
  });
  return r.canceled ? null : r.filePaths[0];
});
handle('ftb:search', (query) => ftb.search(query));
handle('mods:readPack', ({ file, projectId, ftbId }) => withBusy('modpack download', async () => {
  if (ftbId) return readFtbPack(ftbId);
  try {
    return await readPackFile(file || (await mods.downloadModpack(projectId, modProgress)));
  } finally {
    if (file && remote.isUpload(file)) fs.rmSync(file, { force: true }); // sent from another computer
  }
}));
async function readPackFile(src) {
  if (/\.zip$/i.test(src)) return readServerPackFor(src);
  const pack = await mods.readPack(src);
  const id = Math.random().toString(36).slice(2);
  for (const [k, v] of pendingPacks) { if (v.tmp) fs.rmSync(v.tmp, { recursive: true, force: true }); pendingPacks.delete(k); }
  pendingPacks.set(id, pack);
  const i = config.get().installed;
  const loaderOk = ['fabric', 'forge', 'neoforge'].includes(pack.info.loader);
  return {
    id,
    info: pack.info,
    supported: loaderOk,
    matches: !!i && i.type === pack.info.loader && i.mcVersion === pack.info.mcVersion,
    current: i ? { type: i.type, mcVersion: i.mcVersion } : null,
  };
}
function serverWorldDir(dir) {
  const level = props.read(dir).values['level-name'] || 'world';
  const target = path.resolve(dir, level);
  return target.startsWith(path.resolve(dir) + path.sep) ? target : path.join(dir, 'world');
}
async function readFtbPack(ftbId) {
  modProgress({ text: 'Looking up the pack…' });
  const pack = await ftb.readPack(ftbId);
  const id = Math.random().toString(36).slice(2);
  for (const [k, v] of pendingPacks) { if (v.tmp) fs.rmSync(v.tmp, { recursive: true, force: true }); pendingPacks.delete(k); }
  pendingPacks.set(id, pack);
  const c = config.get();
  const i = c.installed;
  const p = pack.info;
  return {
    id,
    kind: 'ftb',
    info: { name: p.name, version: p.version, mcVersion: p.mcVersion, loader: p.type, loaderVersion: p.loaderVersion, serverFiles: p.modCount, clientOnlyFiles: 0, recommendedMB: p.recommendedMB },
    supported: ['fabric', 'forge', 'neoforge'].includes(p.type) && !!p.mcVersion,
    matches: !!i && i.type === p.type && i.mcVersion === p.mcVersion,
    current: i ? { type: i.type, mcVersion: i.mcVersion } : null,
    samePack: i?.pack?.source === 'ftb' && i.pack.packId === pack.packId,
    hasWorld: !!c.serverDir && fs.existsSync(serverWorldDir(c.serverDir)),
    ramMB: ftbRam(p.recommendedMB),
    totalMemMB: Math.floor(os.totalmem() / 1048576),
  };
}
/** Raise the memory limit to what the pack asks for, leaving Windows at least 3 GB. Never lowers it. */
function ftbRam(recommendedMB) {
  const spare = Math.floor((os.totalmem() / 1048576 - 3072) / 512) * 512;
  return Math.max(config.get().ramMaxMB, Math.min(recommendedMB || 0, spare));
}
async function installFtbPack(pending, freshWorld) {
  const dir = requireDir();
  const log = (l) => server.info(l);
  const javaPath = await ensureJavaFor(pending.info.mcVersion, log);
  const pack = await ftb.fetchFiles(pending, { log, onProgress: modProgress });
  if (server.state !== 'stopped') {
    fs.rmSync(pack.tmp, { recursive: true, force: true });
    throw new Error('The server was started while the pack was downloading. Stop it and try again.');
  }
  const packProps = props.read(pack.root).values;
  const world = serverWorldDir(dir);
  let aside = null;
  if (freshWorld && fs.existsSync(world)) {
    aside = `${world}-before-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
    try {
      fs.renameSync(world, aside);
    } catch (e) {
      fs.rmSync(pack.tmp, { recursive: true, force: true });
      throw new Error(`Couldn't move your old world aside (${e.code || e.message}). Close anything using it and try again.`);
    }
    log(`Moved your old world to ${path.basename(aside)}.`);
  }
  let result;
  try {
    const dropped = ftb.removeDropped(dir, pack.root);
    if (dropped) log(`Removed ${dropped} files the new version no longer uses.`);
    result = await serverpack.installServerPack({ pack, serverDir: dir, javaPath, replaceMods: true, log, onProgress: modProgress });
  } catch (e) {
    if (aside && !fs.existsSync(world)) fs.renameSync(aside, world); // put the world back
    fs.rmSync(pack.tmp, { recursive: true, force: true });
    throw e;
  }
  // server.properties is kept, but some packs only work with their own world type.
  const patch = {};
  for (const k of ['allow-flight', ...(aside ? ['level-type', 'generator-settings'] : [])]) if (packProps[k] !== undefined) patch[k] = packProps[k];
  if (props.read(dir).exists && Object.keys(patch).length) props.write(dir, patch);
  result.pack = { name: pending.info.name, source: 'ftb', packId: pending.packId, versionId: pending.versionId, version: pending.info.version, at: Date.now() };
  config.set({ installed: result, javaPath, ramMaxMB: ftbRam(pending.info.recommendedMB) });
  return { files: pending.info.modCount, name: `${pending.info.name} ${pending.info.version}`, config: redact(config.get()) };
}
async function readServerPackFor(src) {
  modProgress({ text: 'Opening the server pack…' });
  const pack = await serverpack.readServerPack(src);
  const id = Math.random().toString(36).slice(2);
  for (const [k, v] of pendingPacks) { if (v.tmp) fs.rmSync(v.tmp, { recursive: true, force: true }); pendingPacks.delete(k); }
  pendingPacks.set(id, pack);
  const i = config.get().installed;
  const p = pack.info;
  return {
    id,
    kind: 'serverpack',
    info: { name: p.name, version: '', mcVersion: p.mcVersion, loader: p.type, loaderVersion: p.loaderVersion, serverFiles: p.modCount, clientOnlyFiles: 0, clientPack: !!p.clientPack, alreadyInstalled: p.alreadyInstalled },
    supported: ['fabric', 'forge', 'neoforge'].includes(p.type) && !p.clientPack,
    matches: !!i && i.type === p.type && i.mcVersion === p.mcVersion,
    current: i ? { type: i.type, mcVersion: i.mcVersion } : null,
  };
}

handle('mods:installPack', ({ id, switchServer, replaceMods = true, freshWorld = false }) => withBusy('modpack install', async () => {
  const pack = pendingPacks.get(id);
  if (!pack) throw new Error('That modpack expired. Choose it again.');
  if (server.state !== 'stopped') throw new Error('Stop the server before installing a modpack');
  pendingPacks.delete(id);
  if (pack.kind === 'ftb') return installFtbPack(pack, freshWorld);
  if (pack.kind === 'serverpack') {
    const dir = requireDir();
    const log = (l) => server.info(l);
    const javaPath = await ensureJavaFor(pack.info.mcVersion, log);
    const result = await serverpack.installServerPack({ pack, serverDir: dir, javaPath, replaceMods, log, onProgress: modProgress });
    config.set({ installed: result, javaPath });
    return { files: pack.info.modCount, name: pack.info.name, config: redact(config.get()) };
  }
  const c = config.get();
  const dir = requireDir();
  const log = (l) => server.info(l);
  if (switchServer) {
    const { loader, mcVersion, loaderVersion } = pack.info;
    let lv = loaderVersion;
    if (loader === 'forge' && lv && !lv.startsWith(mcVersion + '-')) lv = `${mcVersion}-${lv}`;
    log(`Switching the server to ${loader} ${mcVersion} for this modpack…`);
    // Different Minecraft versions need different Java; fetch the right one if needed.
    const javaPath = await ensureJavaFor(mcVersion, log);
    const result = await installer.install({ type: loader, mcVersion, loaderVersion: lv, dir, javaPath }, log, modProgress);
    config.set({ installed: result, javaPath });
  }
  const r = await mods.installPack({ serverDir: dir, pack, onProgress: modProgress, log });
  return { ...r, name: pack.info.name, config: redact(config.get()) };
}));


// =====================================================================================
// 1.6: remote control from another computer's browser (lib/remote.js)
// =====================================================================================

// Things that only make sense sitting at the PC. The browser UI hides their buttons; this is the backstop.
const REMOTE_BLOCKED = new Map([
  ['dialog:folder', 'Choosing a folder only works on the PC. Type the full path instead.'],
  ['dialog:java', 'Browsing for java.exe only works on the PC. Pick a Java from the list, or download one.'],
  ['shell:open', 'Opening folders only works on the PC.'],
  ['shell:openPath', 'Opening folders only works on the PC.'],
  ['backups:openFolder', 'Opening folders only works on the PC.'],
  ['mods:openFolder', 'Opening folders only works on the PC.'],
  ['firewall:fix', "Fixing the firewall needs someone at the PC to click Yes on Windows' permission prompt."],
  ['sleep:firewallFix', "Fixing the firewall needs someone at the PC to click Yes on Windows' permission prompt."],
  ['files:pick', 'Choosing files only works on the PC.'],
  ['files:upload', 'Choosing files only works on the PC.'],
]);

remote = new RemoteServer({
  rendererDir: path.join(__dirname, 'renderer'),
  iconFile: path.join(__dirname, 'build', 'icon.png'),
  handlers,
  blocked: REMOTE_BLOCKED,
  getSettings: () => config.get().remote,
  saveSessions: (sessions) => config.set({ remote: { sessions } }),
  uploadDir: path.join(app.getPath('userData'), 'remote-uploads'),
  appInfo: () => ({ name: os.hostname(), version: app.getVersion() }),
});
remote.on('status', () => send('remote:status', remote.status()));

async function remoteStatus() {
  const c = config.get().remote;
  const st = remote.status();
  return {
    enabled: !!c.enabled,
    port: c.port,
    hasPassword: !!c.password,
    running: st.running,
    error: c.enabled ? st.error : null,
    connected: st.connected,
    urls: st.running ? remoteUrls(st.port, await localIPs()) : [],
    sessions: remote.listSessions(remoteContext.getStore()?.sessionId),
    pcName: os.hostname(),
    startWithWindows: !!config.get().background.startWithWindows,
  };
}

handle('remote:status', () => remoteStatus());
handle('remote:setPassword', async (password) => {
  config.set({ remote: { password: await hashPassword(password) } });
  remote.revoke('all'); // a new password signs every browser out
  await remote.apply();
  return remoteStatus();
});
handle('remote:configure', async ({ enabled, port } = {}) => {
  const patch = {};
  if (port !== undefined) {
    port = Number(port);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Pick a port between 1024 and 65535');
    if (port === serverPortNumber()) throw new Error("That's the Minecraft server's port. Pick a different one.");
    patch.port = port;
  }
  if (enabled !== undefined) {
    if (enabled && !config.get().remote.password) throw new Error('Set a password first');
    patch.enabled = !!enabled;
  }
  config.set({ remote: patch });
  await remote.apply();
  return remoteStatus();
});
handle('remote:signOut', (id) => {
  remote.revoke(id === 'all' ? 'all' : String(id));
  return remoteStatus();
});
handle('remote:firewall', () => firewall.remoteStatus(process.execPath, config.get().remote.port));
handle('remote:firewallFix', () => firewall.remoteFix(process.execPath, config.get().remote.port, { serverPort: config.get().sleep.enabled ? serverPortNumber() : null }));


// =====================================================================================
// 1.7: crash explainer, mod pack for friends, upgrade checker, player stats
// =====================================================================================

// ---------- crash explainer ----------
let runStartedAt = 0;
let lastCrash = null;
server.on('state', (st) => {
  if (st.state === 'starting' && !runStartedAt) runStartedAt = Date.now();
  if (st.state === 'running' && lastCrash && !lastCrash.recovered) {
    lastCrash = { ...lastCrash, recovered: Date.now() };
    send('server:crash', lastCrash);
  }
  if (st.state === 'stopped') setTimeout(() => { if (server.state === 'stopped') runStartedAt = 0; }, 0);
});
server.on('exit', (ex) => {
  const since = runStartedAt || Date.now() - 10 * 60000;
  if (!ex.crashed) return;
  explainCrash(ex, since).catch((e) => {
    console.error('Crash explainer:', e);
    discord.notify('crash', { restarting: !!server.restartTimer });
  });
});

async function explainCrash(ex, since) {
  const c = config.get();
  if (!c.serverDir) return discord.notify('crash', { restarting: !!server.restartTimer });
  const type = c.installed?.type;
  const modIndex = mods.supports(type) ? await jarinfo.indexFolder(path.join(c.serverDir, mods.folderFor(type))) : {};
  const report = crash.latestCrashReport(c.serverDir, since);
  const lines = server.lines.filter((l) => l.t >= since - 1000 && l.level !== 'command').map((l) => l.text);
  const r = crash.analyze({ lines, crashReport: report?.text || null, mods: modIndex, type, mcVersion: c.installed?.mcVersion, exitCode: ex.code });
  lastCrash = { ...r, at: ex.at || Date.now(), reportFile: report ? path.basename(report.file) : null, restarting: !!server.restartTimer, recovered: null };
  send('server:crash', lastCrash);
  server.info(`Why it stopped: ${r.title.replace(/\*\*/g, '')}`);
  discord.notify('crash', { restarting: !!server.restartTimer, reason: r.title, detail: r.detail });
}

handle('crash:last', () => lastCrash);
handle('crash:dismiss', () => {
  lastCrash = null;
  send('server:crash', null);
});
handle('crash:install', (modId) => withBusy('mod install', async () => {
  const c = modCtx();
  const proj = await mods.findProject(String(modId), c.type, c.mcVersion);
  if (!proj) throw new Error(`Couldn't find ${crash.prettyId(String(modId))} on Modrinth. Search for it in Mods → Browse.`);
  return mods.install({ ...c, projectId: proj.projectId, onProgress: modProgress, log: (l) => server.info(l) });
}));

// ---------- mod pack for friends ----------
const friendsDir = path.join(app.getPath('userData'), 'friends-pack');
let lastFriendsPack = null;

function friendsPackName() {
  const c = config.get();
  if (c.friendsPack?.name) return c.friendsPack.name;
  let motd = '';
  try {
    motd = (props.read(c.serverDir).values.motd || '').replace(/§./g, '').trim();
  } catch { /* none */ }
  return motd && motd !== 'A Minecraft Server' ? motd.slice(0, 40) : 'Server mods';
}

async function buildFriendsPack(name) {
  const c = modCtx();
  const loaderVersion = config.get().installed.loaderVersion;
  const r = await friendspack.build({
    ...c,
    loaderVersion,
    name: name || friendsPackName(),
    outDir: friendsDir,
    resolveLoader: async () => (await versions.loaders(c.type, c.mcVersion))[0]?.id || null,
  });
  lastFriendsPack = { ...r, builtAt: Date.now() };
  return { ...lastFriendsPack, instructions: friendspack.instructions({ address: friendAddress(), name: r.name }) };
}

handle('friends:plan', async () => {
  const c = modCtx();
  const plan = await friendspack.plan(c);
  return { ...plan, type: c.type, name: friendsPackName(), address: friendAddress(), last: lastFriendsPack, bot: discord.bot.state === 'online' };
});
handle('friends:build', (name) => withBusy('pack build', async () => {
  if (name) config.set({ friendsPack: { name: String(name).slice(0, 60) } });
  return buildFriendsPack(name);
}));
handle('friends:save', async () => {
  if (!lastFriendsPack || !fs.existsSync(lastFriendsPack.file)) throw new Error('Make the pack first');
  if (isRemoteCall()) return { url: remote.offerDownload(lastFriendsPack.file, lastFriendsPack.name) };
  const r = await dialog.showSaveDialog(win, {
    title: 'Save the mod pack for friends',
    defaultPath: path.join(app.getPath('downloads'), lastFriendsPack.name),
    filters: [{ name: 'Modrinth modpack', extensions: ['mrpack'] }],
  });
  if (r.canceled || !r.filePath) return null;
  fs.copyFileSync(lastFriendsPack.file, r.filePath);
  shell.showItemInFolder(r.filePath);
  return { saved: r.filePath };
});

// ---------- upgrade checker ----------
handle('upgrade:targets', async () => {
  const i = config.get().installed;
  if (!i) throw new Error('Set up a server first');
  const list = await versions.list(i.type, { snapshots: false });
  const newer = list.map((v) => v.id).filter((id) => /^\d+(\.\d+)+$/.test(id) && (!i.mcVersion || versions.compareVersions(id, i.mcVersion) > 0));
  return { current: i.mcVersion, type: i.type, targets: newer.sort((a, b) => versions.compareVersions(b, a)).slice(0, 15) };
});
handle('upgrade:check', async (target) => {
  const c = modCtx();
  const items = mods.supports(c.type) ? await mods.checkUpgrade(c.serverDir, c.type, target) : [];
  let loaderOk = true;
  if (c.type === 'forge' || c.type === 'neoforge') loaderOk = (await versions.loaders(c.type, target).catch(() => [])).length > 0;
  return { target, items, loaderOk, type: c.type };
});
handle('upgrade:run', ({ target, backup = true }) => withBusy('upgrade', async () => {
  if (server.state !== 'stopped') throw new Error('Stop the server before upgrading');
  const c = modCtx();
  const dir = c.serverDir;
  const log = (l) => server.info(l);
  const plan = mods.supports(c.type) ? await mods.checkUpgrade(dir, c.type, target) : [];
  if (backup && backups.worldDirs(dir).length) {
    log('Backing up the world before upgrading…');
    await backups.create({ serverDir: dir, backupDir: backupDir(), server, kind: 'pre-upgrade', onProgress: (got, total) => send('task:progress', { text: 'Backing up world', got, total }), log });
    send('backups:changed');
  }
  let loaderVersion = null;
  if (c.type === 'fabric') loaderVersion = config.get().installed.loaderVersion || (await versions.loaders('fabric', target))[0]?.id;
  if (c.type === 'forge' || c.type === 'neoforge') {
    loaderVersion = (await versions.loaders(c.type, target))[0]?.id;
    if (!loaderVersion) throw new Error(`${c.type === 'forge' ? 'Forge' : 'NeoForge'} isn't out for Minecraft ${target} yet`);
  }
  log(`Upgrading the server to Minecraft ${target}…`);
  const javaPath = await ensureJavaFor(target, log);
  const result = await installer.install({ type: c.type, mcVersion: target, loaderVersion, dir, javaPath }, log, modProgress);
  config.set({ installed: result, javaPath });
  const updated = [];
  const disabled = [];
  const failed = [];
  let n = 0;
  for (const m of plan.filter((x) => x.enabled)) {
    n++;
    if (m.status === 'ready' && !m.same) {
      modProgress({ text: `Updating ${m.title} (${n}/${plan.length})` });
      try {
        await mods.install({ serverDir: dir, type: c.type, mcVersion: target, projectId: m.projectId, versionId: m.versionId, onProgress: modProgress, log });
        updated.push(m.title);
      } catch (e) {
        failed.push(`${m.title}: ${e.message}`);
      }
    } else if (m.status === 'missing') {
      try {
        mods.setEnabled(dir, c.type, m.file, false);
        disabled.push(m.title);
      } catch { /* already gone */ }
    }
  }
  const unknown = plan.filter((x) => x.enabled && x.status === 'unknown').map((x) => x.title);
  log(`Upgrade done: Minecraft ${target}. ${updated.length} updated, ${disabled.length} turned off${unknown.length ? `, ${unknown.length} not checked` : ''}.`);
  return { target, updated, disabled, unknown, failed, config: redact(config.get()) };
}));

// ---------- player stats ----------
const sessionLog = new SessionLog(path.join(app.getPath('userData'), 'player-sessions'));
if (config.get().serverDir) sessionLog.use(config.get().serverDir);
server.on('state', (st) => {
  const dir = config.get().serverDir;
  if (dir) sessionLog.use(dir);
  if (st.state === 'running' || st.state === 'stopping') sessionLog.update(st.players);
  else if (st.state === 'stopped') sessionLog.closeAll();
});
setInterval(() => sessionLog.heartbeat(), 60000);
app.on('before-quit', () => { sessionLog.closeAll(); });
handle('players:stats', () => playerSummary(requireDir(), sessionLog, [...server.players]));


// =====================================================================================
// 1.8: sleep when empty, voice chat, live map, Discord chat bridge
// =====================================================================================

// ---------- sleep when empty ----------
const sleeper = new WakeListener({
  getInfo: () => {
    const c = config.get();
    let p = {};
    try {
      p = props.read(c.serverDir).values;
    } catch { /* defaults */ }
    return {
      motd: p.motd,
      maxPlayers: p['max-players'],
      serverDir: c.serverDir,
      allowed: (name) => {
        try {
          const lists = players.lists(c.serverDir);
          const lower = name.toLowerCase();
          if (lists.bans.some((b) => b.name?.toLowerCase() === lower)) return 'You are banned from this server.';
          if (p['white-list'] === 'true' && !lists.whitelist.some((w) => w.name?.toLowerCase() === lower)) return "You're not on this server's whitelist.";
        } catch { /* lists unreadable: let them wake it */ }
        return true;
      },
    };
  },
});
let emptySince = null;
let sleepError = null;
let lastWake = null;

function sleepStatus() {
  const s = config.get().sleep;
  return { state: sleepState, enabled: !!s.enabled, minutes: s.minutes, emptySince, error: sleepError, lastWake, listening: sleeper.listening };
}
const sendSleep = () => send('sleep:status', sleepStatus());

server.on('state', (st) => {
  if (st.state === 'running' && !st.players.length) emptySince ||= Date.now();
  else emptySince = null;
});

async function checkSleep() {
  const s = config.get().sleep;
  if (!s.enabled || sleepState !== 'off' || server.state !== 'running' || !emptySince || busy || scheduledRestartInProgress || server.restartTimer) return;
  if (Date.now() - emptySince < Math.max(1, Number(s.minutes) || 15) * 60000) return;
  await goToSleep();
}
setInterval(() => checkSleep().catch((e) => server.info(`Sleep: ${e.message}`)), 20000);

async function goToSleep({ manual = false } = {}) {
  const minutes = config.get().sleep.minutes;
  sleepState = 'asleep';
  sleepError = null;
  sendSleep();
  server.info(manual
    ? 'Putting the server to sleep. It wakes up when someone tries to join.'
    : `Nobody has been on for ${minutes} minute${minutes === 1 ? '' : 's'}, so the server is going to sleep. It wakes up when someone tries to join.`);
  await server.stop();
  if (sleepState !== 'asleep') return; // woken while stopping
  try {
    await sleeper.start(serverPortNumber());
    discord.notify('sleep');
    updateTray();
  } catch (e) {
    sleepError = e.message;
    sleepState = 'off';
    server.info(`Couldn't listen for players while asleep: ${e.message}`);
  }
  sendSleep();
}

async function endSleep({ keepPort = false } = {}) {
  if (sleepState === 'off') return;
  sleepState = 'off';
  await sleeper.stop();
  if (!keepPort && server.state === 'stopped') {
    if (config.get().portForward.enabled) forwarder.close();
    playit.stop();
  }
  sendSleep();
  updateTray();
}

sleeper.on('wake', ({ name }) => {
  if (sleepState !== 'asleep') return;
  lastWake = { name, at: Date.now() };
  server.info(`${name} tried to join, so the server is waking up…`);
  discord.notify('wake', { name });
  startServerSafely().catch((e) => server.info(`Couldn't wake the server: ${e.message}`)).finally(sendSleep);
});

handle('sleep:status', () => sleepStatus());
handle('sleep:firewall', () => firewall.appPortStatus(process.execPath, serverPortNumber()));
handle('sleep:firewallFix', async () => {
  const c = config.get();
  await firewall.appFix(process.execPath, { remotePort: c.remote.enabled ? c.remote.port : null, serverPort: serverPortNumber() });
  return firewall.appPortStatus(process.execPath, serverPortNumber());
});
handle('sleep:set', async ({ enabled, minutes } = {}) => {
  const patch = {};
  if (enabled !== undefined) patch.enabled = !!enabled;
  if (minutes !== undefined) {
    const m = Math.round(Number(minutes));
    if (!(m >= 1 && m <= 24 * 60)) throw new Error('Pick between 1 minute and 24 hours');
    patch.minutes = m;
  }
  config.set({ sleep: patch });
  if (patch.enabled === false) await endSleep();
  sendSleep();
  return sleepStatus();
});
handle('sleep:now', async () => {
  if (server.state !== 'running') throw new Error('The server isn’t running');
  if (server.players.size) throw new Error('People are playing right now');
  await goToSleep({ manual: true });
  return sleepStatus();
});

// ---------- voice chat & live map ----------
const extraTunnels = { voice: null, map: null }; // playit.gg addresses, when playit is on

async function modIndexFor(c = config.get()) {
  const type = c.installed?.type;
  return extras.supports(type) ? jarinfo.indexFolder(path.join(c.serverDir, mods.folderFor(type))) : {};
}

function probeHttp(url, ms = 1500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal }).then((r) => r.status < 500, () => false).finally(() => clearTimeout(t));
}

/** Extra router ports for voice chat (UDP) and the map (TCP), while the server port is forwarded. */
async function syncExtraPorts() {
  const c = config.get();
  if (!c.serverDir || !c.installed) return;
  const idx = await modIndexFor(c);
  const v = extras.voiceStatus(c.serverDir, c.installed.type, idx);
  const m = extras.mapStatus(c.serverDir, c.installed.type, idx);
  const list = [];
  if (v.enabled && !v.sameAsGame) list.push({ port: v.port, proto: 'UDP', label: 'voice chat' });
  if (m.enabled) list.push({ port: m.port, proto: 'TCP', label: 'live map' });
  if (c.portForward.enabled) forwarder.setExtras(list);
  if (c.playit.enabled) {
    if (v.enabled && !v.sameAsGame) {
      playit.ensurePortTunnel({ name: 'Voice chat (Spawnpoint)', proto: 'udp', localPort: v.port }).then((r) => {
        extraTunnels.voice = r;
        // Friends connect to voice chat through playit.gg too, so the mod has to tell them that address.
        if (r.address && r.address !== v.voiceHost) {
          extras.setVoice(c.serverDir, c.installed.type, { voiceHost: r.address });
          if (server.state === 'running') server.info('Voice chat now uses your playit.gg address. Restart the server for it to take effect.');
        }
      }).catch((e) => { extraTunnels.voice = { error: e.message }; });
    }
    if (m.enabled) {
      playit.ensurePortTunnel({ name: 'Live map (Spawnpoint)', proto: 'tcp', localPort: m.port })
        .then((r) => { extraTunnels.map = r; }, (e) => { extraTunnels.map = { error: e.message }; });
    }
  }
}
server.on('state', (st) => {
  if (st.state === 'starting') syncExtraPorts().catch(() => {});
});

// BlueMap won't draw anything until its texture download is accepted; do that for people who set the map up here.
let mapAcceptedThisRun = false;
server.on('state', (st) => { if (st.state === 'starting') mapAcceptedThisRun = false; });
server.on('line', (l) => {
  if (mapAcceptedThisRun || !extras.MAP_NEEDS_ACCEPT.test(l.text) || !config.get().extras.mapConsent) return;
  const c = config.get();
  mapAcceptedThisRun = true;
  setTimeout(() => {
    try {
      if (extras.acceptMapDownload(c.serverDir, c.installed.type)) {
        server.info("Live map: allowed BlueMap to download Minecraft's textures (covered by the Minecraft EULA you accepted). Reloading BlueMap…");
        setTimeout(() => { try { server.send('bluemap reload', { silent: true }); } catch { /* stopped */ } }, 1500);
      }
    } catch (e) {
      server.info(`Live map: couldn't finish BlueMap's setup: ${e.message}`);
    }
  }, 2000);
});

async function extrasStatus() {
  const c = config.get();
  if (!c.serverDir || !c.installed) return { supported: false, type: null };
  const type = c.installed.type;
  const idx = await modIndexFor(c);
  const voice = extras.voiceStatus(c.serverDir, type, idx);
  const map = extras.mapStatus(c.serverDir, type, idx);
  const lan = (await localIPs())[0]?.address || null;
  const fs0 = forwarder.status;
  const pub = fs0.state === 'open' && !fs0.cgnat ? fs0.externalIp : null;
  const fwd = (port, proto) => (fs0.extras || []).find((x) => x.port === port && x.proto === proto) || null;
  const running = server.state === 'running';
  map.reachable = map.enabled && running ? await probeHttp(`http://127.0.0.1:${map.port}/`) : false;
  map.urls = {
    local: `http://127.0.0.1:${map.port}`,
    lan: lan ? `http://${lan}:${map.port}` : null,
    public: pub && fwd(map.port, 'TCP')?.state === 'open' ? `http://${pub}:${map.port}` : null,
    playit: extraTunnels.map?.address ? `http://${extraTunnels.map.address}` : null,
  };
  map.forward = fwd(map.port, 'TCP');
  map.playitError = extraTunnels.map?.error || null;
  voice.forward = fwd(voice.port, 'UDP');
  voice.playit = extraTunnels.voice?.address || null;
  voice.playitError = extraTunnels.voice?.error || null;
  return {
    supported: extras.supports(type),
    type,
    running,
    voice,
    map,
    portForward: { enabled: c.portForward.enabled, state: fs0.state },
    playit: { enabled: c.playit.enabled },
    friendsPack: ['fabric', 'forge', 'neoforge'].includes(type),
  };
}

handle('extras:status', () => extrasStatus());
handle('extras:install', (kind) => withBusy('mod install', async () => {
  const c = modCtx();
  if (!extras.supports(c.type)) throw new Error('Voice chat and the live map need Fabric, Forge, NeoForge or Paper');
  const what = kind === 'map' ? extras.MAP : extras.VOICE;
  const project = await mods.api(`/project/${what.slug}`);
  if (!project) throw new Error("Couldn't find it on Modrinth");
  const r = await mods.install({ ...c, projectId: project.id, onProgress: modProgress, log: (l) => server.info(l) });
  if (kind === 'map') {
    config.set({ extras: { mapConsent: true } });
    extras.acceptMapDownload(c.serverDir, c.type);
  }
  syncExtraPorts().catch(() => {});
  return { installed: r, status: await extrasStatus() };
}));
handle('extras:setPort', async ({ kind, port }) => {
  const c = modCtx();
  port = Number(port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Pick a port between 1024 and 65535');
  if (port === serverPortNumber() && kind === 'map') throw new Error("That's the Minecraft server's port");
  if (port === config.get().remote.port) throw new Error('Remote access uses that port');
  if (kind === 'map') extras.setMapPort(c.serverDir, c.type, port);
  else extras.setVoice(c.serverDir, c.type, { port });
  syncExtraPorts().catch(() => {});
  return extrasStatus();
});

// ---------- Discord chat bridge ----------
discord.on('chat', ({ name, text }) => {
  if (server.state !== 'running') return;
  const cmd = tellrawFor(name, text);
  if (!cmd) return;
  try {
    server.send(cmd, { silent: true });
    server.pushLine(`[Discord] ${name}: ${text.replace(/[\r\n]+/g, ' ')}`, 'info');
  } catch { /* stopped meanwhile */ }
});
server.on('line', (l) => discord.relay(l.text));

handle('discord:channels', () => discord.channels());
handle('discord:bridge', async ({ enabled, channelId } = {}) => {
  const before = config.get().discord.bridge;
  const patch = {};
  if (enabled !== undefined) patch.enabled = !!enabled;
  if (channelId !== undefined) patch.channelId = channelId ? String(channelId) : null;
  config.set({ discord: { bridge: patch } });
  const after = config.get().discord.bridge;
  if (after.enabled && !after.channelId) throw new Error('Pick a channel first');
  // Reading Discord messages needs different permissions ("intents"), so reconnect when it's switched on or off.
  const token = decryptToken();
  if (token && before.enabled !== after.enabled && discord.bot.state !== 'off') await discord.connect(token).catch((e) => server.info(`Discord: ${e.message}`));
  else if (after.enabled) discord.setBot({ bridge: { state: discord.bot.bridge?.state === 'error' ? 'error' : 'on', error: discord.bot.bridge?.error, channelId: after.channelId } });
  else discord.setBot({ bridge: { state: 'off' } });
  return discord.bot;
});


// =====================================================================================
// 1.9: file & config editor
// =====================================================================================
const fileErr = (fn) => async (...a) => {
  try {
    return await fn(...a);
  } catch (e) {
    // Plain words instead of "EPERM: operation not permitted, rename …"
    if (e instanceof files.FileError) throw e;
    if (e.code === 'EBUSY' || e.code === 'EPERM') throw new Error('Windows says that file is in use (the server may have it open). Stop the server and try again.');
    if (e.code === 'ENOENT') throw new Error('That file or folder doesn’t exist any more');
    if (e.code === 'EACCES') throw new Error("Windows won't let Spawnpoint change that file");
    throw e;
  }
};
handle('files:list', fileErr((rel) => files.list(requireDir(), rel)));
handle('files:read', fileErr((rel) => files.read(requireDir(), rel)));
handle('files:write', fileErr(({ rel, text, expectedMtime, crlf, bom, create }) => files.write(requireDir(), rel, text, { expectedMtime, crlf, bom, create })));
handle('files:mkdir', fileErr(({ rel, name }) => files.mkdir(requireDir(), rel, name)));
handle('files:rename', fileErr(({ rel, name }) => files.rename(requireDir(), rel, name)));
handle('files:delete', fileErr((rel) => files.remove(requireDir(), rel, (p) => shell.trashItem(p))));
handle('files:download', fileErr(async (rel) => {
  const { full } = files.resolveIn(requireDir(), rel);
  if (!fs.statSync(full).isFile()) throw new Error('Only files can be downloaded, not folders');
  if (isRemoteCall()) return { url: remote.offerDownload(full, path.basename(full)) };
  const r = await dialog.showSaveDialog(win, { title: 'Save a copy', defaultPath: path.join(app.getPath('downloads'), path.basename(full)) });
  if (r.canceled || !r.filePath) return null;
  fs.copyFileSync(full, r.filePath);
  shell.showItemInFolder(r.filePath);
  return { saved: r.filePath };
}));
// From a browser: the file was uploaded to a temporary folder first; move it into place.
handle('files:place', fileErr(({ rel, name, upload }) => {
  if (!remote.isUpload(upload)) throw new Error('That upload has expired. Try again.');
  const { full } = files.resolveIn(requireDir(), rel);
  if (fs.existsSync(path.join(full, path.basename(String(name))))) {
    fs.rmSync(upload, { force: true });
    return { skipped: name }; // never replace a file by surprise
  }
  files.place(requireDir(), rel, name, upload);
  return { added: name };
}));
// On the PC: choose files with Windows' picker and copy them in.
const pickFiles = fileErr(async ({ rel }) => {
  const r = await dialog.showOpenDialog(win, { title: 'Add files to the server folder', properties: ['openFile', 'multiSelections'] });
  const out = { added: [], skipped: [] };
  if (r.canceled) return out;
  const { full } = files.resolveIn(requireDir(), rel);
  for (const src of r.filePaths) {
    const dest = path.join(full, path.basename(src));
    if (fs.existsSync(dest)) out.skipped.push(path.basename(src)); // never replace a file by surprise
    else {
      fs.copyFileSync(src, dest);
      out.added.push(path.basename(src));
    }
  }
  return out;
});
handle('files:pick', pickFiles);
handle('files:upload', pickFiles); // in a browser, remote.js handles this one itself
