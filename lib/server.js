// Runs the Minecraft server process and turns its output into state, players and log lines.
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');

const AIKAR_FLAGS = [
  '-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=200', '-XX:+UnlockExperimentalVMOptions',
  '-XX:+DisableExplicitGC', '-XX:+AlwaysPreTouch', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40',
  '-XX:G1HeapRegionSize=8M', '-XX:G1ReservePercent=20', '-XX:G1HeapWastePercent=5', '-XX:G1MixedGCCountTarget=4',
  '-XX:InitiatingHeapOccupancyPercent=15', '-XX:G1MixedGCLiveThresholdPercent=90', '-XX:G1RSetUpdatingPauseTimePercent=5',
  '-XX:SurvivorRatio=32', '-XX:+PerfDisableSharedMem', '-XX:MaxTenuringThreshold=1',
  '-Dusing.aikars.flags=https://mcflags.emc.gs', '-Daikars.new.flags=true',
];

const MAX_LINES = 3000;
const NAME = '([A-Za-z0-9_.]{1,16})';
const RE = {
  done: /Done \([\d.,]+s\)! For help/,
  join: new RegExp(`\\]: ${NAME}(?:\\[[^\\]]*\\])? joined the game`),
  leave: new RegExp(`\\]: ${NAME} (?:left the game|lost connection)`),
  list: /There are (\d+) (?:of a max of|\/) ?(\d+) players online:?\s*(.*)$/,
  stopping: /Stopping (?:the )?server/,
  level: /\/(WARN|ERROR|FATAL)\]|\[(WARN|ERROR|FATAL)\]|\b(WARN|ERROR):/,
};

function splitArgs(s) {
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

class ServerManager extends EventEmitter {
  constructor() {
    super();
    this.proc = null;
    this.state = 'stopped'; // stopped | starting | running | stopping
    this.lines = [];
    this.players = new Set();
    this.maxPlayers = null;
    this.startedAt = null;
    this.intentionalStop = false;
    this.crashTimes = [];
    this.restartTimer = null;
    this.lastExit = null;
    this.cfg = null;
  }

  status() {
    return {
      state: this.state,
      players: [...this.players],
      maxPlayers: this.maxPlayers,
      startedAt: this.startedAt,
      pid: this.proc?.pid || null,
      lastExit: this.lastExit,
      restartPending: !!this.restartTimer,
    };
  }

  setState(s) {
    this.state = s;
    this.emit('state', this.status());
  }

  pushLine(text, kind) {
    const m = RE.level.exec(text);
    let level = kind || (m ? (m[1] || m[2] || m[3]).toLowerCase() : 'info');
    if (!kind && !m && /^(Error:|Exception in thread|Caused by:|\tat |Unrecognized VM option)/.test(text)) level = 'error';
    const entry = { t: Date.now(), text, level: level === 'fatal' ? 'error' : level };
    this.lines.push(entry);
    if (this.lines.length > MAX_LINES) this.lines.splice(0, this.lines.length - MAX_LINES);
    this.emit('line', entry);
    return entry;
  }

  info(text) {
    return this.pushLine(text, 'launcher');
  }

  buildArgs(cfg) {
    const args = [`-Xms${cfg.ramMinMB}M`, `-Xmx${cfg.ramMaxMB}M`];
    // Make Java talk UTF-8 over the console pipes (Windows defaults to the old code page). Unknown props are ignored by older Java.
    args.push('-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-Dstdin.encoding=UTF-8');
    if (cfg.aikarFlags) args.push(...AIKAR_FLAGS);
    args.push(...splitArgs(cfg.jvmArgs));
    args.push(...cfg.installed.launchArgs, 'nogui');
    return args;
  }

  start(cfg) {
    if (this.proc) throw new Error('The server is already running');
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (!cfg.serverDir || !cfg.installed) throw new Error('Set up a server first');
    if (!cfg.javaPath || !fs.existsSync(cfg.javaPath)) throw new Error('Choose a Java installation in Settings first');
    if (!cfg.eulaAccepted) throw new Error('You need to accept the Minecraft EULA first');
    fs.writeFileSync(path.join(cfg.serverDir, 'eula.txt'),
      `#Accepted in Spawnpoint on ${new Date().toISOString()} (https://aka.ms/MinecraftEULA)\neula=true\n`);

    this.cfg = cfg;
    const args = this.buildArgs(cfg);
    this.players.clear();
    this.intentionalStop = false;
    this.lastExit = null;
    this.tpsUnsupported = false;
    this.suppressUntil = 0;
    this.info(`Starting server: ${path.basename(cfg.javaPath)} ${args.join(' ')}`);
    this.setState('starting');

    const proc = spawn(cfg.javaPath, args, { cwd: cfg.serverDir, windowsHide: true });
    this.proc = proc;
    this.startedAt = Date.now();

    const reader = (stream) => {
      let buf = '';
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => {
        buf += chunk;
        const parts = buf.split(/\r?\n/);
        buf = parts.pop();
        parts.forEach((l) => this.handleLine(l));
      });
      stream.on('end', () => buf && this.handleLine(buf));
    };
    reader(proc.stdout);
    reader(proc.stderr);

    proc.on('error', (err) => {
      this.info(`Couldn't start Java: ${err.message}`);
      if (this.proc === proc && !proc.pid) {
        this.intentionalStop = true; // don't auto-restart something that can't launch
        this.onExit(null, null);
      }
    });
    proc.on('exit', (code, signal) => {
      if (this.proc === proc) this.onExit(code, signal);
    });
    this.emit('state', this.status());
  }

  handleLine(raw) {
    const text = raw.replace(/\x1b\[[0-9;]*m/g, '').replace(/^>\s*/, '');
    if (!text.trim()) return;
    if (Date.now() < this.suppressUntil && this.handleTpsLine(text)) return; // answers to our own TPS checks stay out of the console
    this.pushLine(text);
    let m;
    if (this.state === 'starting' && RE.done.test(text)) {
      this.setState('running');
      setTimeout(() => this.state === 'running' && this.send('list', { silent: true }), 500);
    } else if ((m = RE.join.exec(text))) {
      this.players.add(m[1]);
      this.emit('state', this.status());
    } else if ((m = RE.leave.exec(text))) {
      this.players.delete(m[1]);
      this.emit('state', this.status());
    } else if ((m = RE.list.exec(text))) {
      this.maxPlayers = parseInt(m[2], 10);
      this.players = new Set(m[3].split(',').map((s) => s.trim().replace(/^\[[^\]]*\]\s*/, '')).filter(Boolean));
      this.emit('state', this.status());
    } else if (RE.stopping.test(text)) {
      this.intentionalStop = true;
      if (this.state !== 'stopping') this.setState('stopping');
    }
  }

  onExit(code, signal) {
    const wasIntentional = this.intentionalStop;
    this.proc = null;
    this.players.clear();
    this.startedAt = null;
    this.lastExit = { code, signal, at: Date.now(), crashed: !wasIntentional };
    clearTimeout(this.killTimer);
    this.info(`Server stopped${code !== null ? ` (exit code ${code})` : signal ? ` (${signal})` : ''}.`);
    this.setState('stopped');
    this.emit('exit', this.lastExit);

    if (!wasIntentional && this.cfg?.autoRestart) {
      const now = Date.now();
      this.crashTimes = this.crashTimes.filter((t) => now - t < 10 * 60 * 1000);
      this.crashTimes.push(now);
      if (this.crashTimes.length > 3) {
        this.info('The server crashed 3 times in 10 minutes, so auto-restart is paused. Check the log above for the error.');
        return;
      }
      this.info('The server stopped unexpectedly. Restarting in 10 seconds… (press Stop to cancel)');
      this.restartTimer = setTimeout(() => {
        this.restartTimer = null;
        try {
          this.start(this.cfg);
        } catch (e) {
          this.info(`Auto-restart failed: ${e.message}`);
        }
      }, 10000);
      this.emit('state', this.status());
    }
  }

  /**
   * Ask the server how it's performing. The answer is parsed in handleTpsLine and emitted as 'tps'.
   * Paper: "tps". Minecraft 1.20.3+: "tick query". Older Forge/NeoForge: "forge tps" / "neoforge tps".
   */
  queryTps() {
    if (!this.proc || this.state !== 'running' || this.tpsUnsupported) return;
    const i = this.cfg?.installed || {};
    const v = String(i.mcVersion || '');
    const [a, b = 0, c = 0] = v.split(/[.-]/).map((n) => parseInt(n, 10) || 0);
    const hasTickQuery = !v || a >= 26 || (a === 1 && (b > 20 || (b === 20 && c >= 3)));
    let cmd;
    if (i.type === 'paper') cmd = 'tps';
    else if (hasTickQuery) cmd = 'tick query';
    else if (i.type === 'forge') cmd = 'forge tps';
    else if (i.type === 'neoforge') cmd = 'neoforge tps';
    else {
      this.tpsUnsupported = true;
      return;
    }
    this.suppressUntil = Date.now() + 2500;
    try {
      this.send(cmd, { silent: true });
    } catch { /* stopped meanwhile */ }
  }

  handleTpsLine(text) {
    let m;
    const emit = (tps, mspt, source) => this.emit('tps', { tps: Math.round(tps * 10) / 10, mspt: mspt === null ? null : Math.round(mspt * 10) / 10, source });
    if ((m = /TPS from last 1m, 5m, 15m: \*?([\d.]+)/.exec(text))) {
      emit(Math.min(20, parseFloat(m[1])), null, 'paper');
      return true;
    }
    if ((m = /Average time per tick: ([\d.]+) ?ms/.exec(text))) {
      const mspt = parseFloat(m[1]);
      emit(Math.min(20, 1000 / Math.max(mspt, 0.001)), mspt, 'tick');
      return true;
    }
    if ((m = /Overall\s*: Mean tick time: ([\d.]+) ms\. Mean TPS: ([\d.]+)/.exec(text))) {
      emit(Math.min(20, parseFloat(m[2])), parseFloat(m[1]), 'forge');
      return true;
    }
    if (/Target tick rate|Percentiles: P50|The game is (running normally|sprinting|frozen|stepping)|Mean tick time/.test(text)) return true;
    if (/Unknown or incomplete command|Unknown command|<--\[HERE\]/.test(text)) {
      this.tpsUnsupported = true;
      return true;
    }
    return false;
  }

  send(command, { silent = false } = {}) {
    if (!this.proc || !this.proc.stdin.writable) throw new Error('The server is not running');
    const cmd = String(command).replace(/^\//, '').trim();
    if (!cmd) return;
    if (!silent) this.pushLine(`> ${cmd}`, 'command');
    if (/^(stop|end)$/i.test(cmd)) {
      this.intentionalStop = true;
      this.setState('stopping');
      this.armKillTimer();
    }
    this.proc.stdin.write(Buffer.from(cmd + '\n', 'utf8'));
  }

  armKillTimer(ms = 60000) {
    clearTimeout(this.killTimer);
    this.killTimer = setTimeout(() => {
      if (this.proc) {
        this.info("The server didn't stop within a minute, so it was force-stopped.");
        this.kill();
      }
    }, ms);
  }

  cancelRestart() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
      this.info('Auto-restart cancelled.');
      this.emit('state', this.status());
      return true;
    }
    return false;
  }

  stop() {
    if (this.cancelRestart() && !this.proc) return Promise.resolve();
    if (!this.proc) return Promise.resolve();
    return new Promise((resolve) => {
      this.once('exit', () => resolve());
      if (this.state === 'stopping') return;
      this.intentionalStop = true;
      this.setState('stopping');
      try {
        this.proc.stdin.write('stop\n');
        this.pushLine('> stop', 'command');
      } catch {
        this.kill();
      }
      this.armKillTimer();
    });
  }

  kill() {
    if (!this.proc) return;
    this.intentionalStop = true;
    const pid = this.proc.pid;
    if (process.platform === 'win32') {
      execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {});
    } else {
      this.proc.kill('SIGKILL');
    }
  }

  async restart(cfg) {
    await this.stop();
    this.start(cfg);
  }

  /** Resolve when a line matching `re` appears (used to wait for "Saved the game"). */
  waitForLine(re, timeoutMs = 60000) {
    return new Promise((resolve, reject) => {
      const onLine = (l) => {
        if (re.test(l.text)) {
          cleanup();
          resolve(l);
        }
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('timeout'));
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        this.off('line', onLine);
      };
      this.on('line', onLine);
    });
  }
}

module.exports = { ServerManager, AIKAR_FLAGS };
