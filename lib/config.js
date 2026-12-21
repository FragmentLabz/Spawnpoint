const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  serverDir: null,
  // { type, mcVersion, loaderVersion, launchArgs: [...], installedAt }
  installed: null,
  javaPath: null,
  ramMinMB: 1024,
  ramMaxMB: 4096,
  jvmArgs: '',
  aikarFlags: false,
  autoRestart: true,
  eulaAccepted: false,
  backups: {
    auto: false,
    intervalHours: 6,
    keep: 10,
    dir: null, // null = <serverDir>/backups
  },
  lastBackupAt: 0,
  lanAddress: null, // LAN address the user chose on the dashboard, if the guess was wrong
  background: {
    closeToTray: true, // the X button hides Spawnpoint to the tray instead of quitting
    startWithWindows: false,
    autoStartServer: false, // start the Minecraft server when Spawnpoint opens
  },
  schedule: {
    enabled: false, // daily restart
    time: '05:00',
    backup: true, // take a backup while it's down
  },
  discord: {
    webhookUrl: '',
    events: { online: true, offline: true, crash: true, join: true, leave: false, restart: true },
    botEnabled: false,
    botTokenEnc: null, // encrypted with Windows' DPAPI (Electron safeStorage)
    bridge: { enabled: false, channelId: null }, // two-way chat between Minecraft and one Discord channel
  },
  playit: {
    enabled: false, // run the playit.gg tunnel alongside the server
  },
  portForward: {
    enabled: true, // open the server port on the router with UPnP while the server runs
  },
  sleep: {
    enabled: false, // stop the server when nobody's on, and wake it when someone tries to join
    minutes: 15,
  },
  extras: {
    mapConsent: false, // the user set up the live map, so accept BlueMap's texture download for them
  },
  friendsPack: {
    name: null, // name of the mod pack for friends (defaults to the server's MOTD)
  },
  remote: {
    enabled: false, // serve the UI to browsers on other computers (lib/remote.js)
    port: 8585,
    password: null, // { salt, hash } (scrypt); the password itself is never stored
    sessions: [], // signed-in browsers: { id, hash (sha256 of the cookie), device, ip, createdAt, lastSeenAt }
  },
};

function merge(base, patch) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = merge(base[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

class Config {
  constructor(dir) {
    this.file = path.join(dir, 'config.json');
    this.data = merge(DEFAULTS, {});
    try {
      this.data = merge(DEFAULTS, JSON.parse(fs.readFileSync(this.file, 'utf8')));
    } catch {
      /* first run */
    }
  }
  get() {
    return JSON.parse(JSON.stringify(this.data));
  }
  set(patch) {
    this.data = merge(this.data, patch);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
    return this.get();
  }
  backupDir() {
    return this.data.backups.dir || (this.data.serverDir ? path.join(this.data.serverDir, 'backups') : null);
  }
}

module.exports = { Config, DEFAULTS };
