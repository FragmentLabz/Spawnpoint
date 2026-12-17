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
  portForward: {
    enabled: true, // open the server port on the router with UPnP while the server runs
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
