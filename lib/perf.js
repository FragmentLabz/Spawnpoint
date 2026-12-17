// Performance monitor: CPU and memory of the Java process, server TPS/MSPT and player count.
// Keeps an hour of samples (every 5 s) for the charts.
const fs = require('fs');
const os = require('os');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');

const SAMPLE_MS = 5000;
const KEEP = 720; // 1 hour
const TPS_EVERY_MS = 15000;

/** Reads total CPU time (ms) and memory (bytes) of a process. */
class ProcStats {
  constructor(pid) {
    this.pid = pid;
    this.last = null; // { cpuMs, mem }
    this.ps = null;
    if (process.platform === 'win32') this.startWindows();
  }

  // One long-running PowerShell, printing "<cpu ms> <working set bytes>" every few seconds.
  startWindows() {
    const script = `$ErrorActionPreference='SilentlyContinue'; while ($true) { $p = Get-Process -Id ${Number(this.pid)}; if (-not $p) { break }; [Console]::Out.WriteLine(('{0} {1}' -f [math]::Round($p.TotalProcessorTime.TotalMilliseconds), $p.WorkingSet64)); Start-Sleep -Milliseconds ${SAMPLE_MS - 500} }`;
    this.ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true });
    let buf = '';
    this.ps.stdout.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) {
        const [cpu, mem] = l.trim().split(/\s+/).map(Number);
        if (Number.isFinite(cpu) && Number.isFinite(mem)) this.last = { cpuMs: cpu, mem };
      }
    });
    this.ps.on('error', () => {});
  }

  read() {
    if (process.platform === 'win32') return this.last;
    if (process.platform === 'linux') {
      try {
        const stat = fs.readFileSync(`/proc/${this.pid}/stat`, 'utf8');
        const parts = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
        const ticks = Number(parts[11]) + Number(parts[12]); // utime + stime
        const rssPages = Number(parts[21]);
        return { cpuMs: (ticks / 100) * 1000, mem: rssPages * 4096 };
      } catch {
        return null;
      }
    }
    return null;
  }

  stop() {
    if (this.ps) {
      try { this.ps.kill(); } catch { /* gone */ }
      this.ps = null;
    }
  }
}

class PerfMonitor extends EventEmitter {
  constructor(server) {
    super();
    this.server = server;
    this.samples = [];
    this.proc = null;
    this.timer = null;
    this.tpsTimer = null;
    this.prev = null;
    this.tps = null;
    this.mspt = null;
    this.tpsSource = null;
    this.cores = os.cpus().length || 1;
    server.on('state', (st) => this.onState(st));
    server.on('tps', (t) => {
      this.tps = t.tps;
      this.mspt = t.mspt;
      this.tpsSource = t.source;
    });
  }

  onState(st) {
    if ((st.state === 'starting' || st.state === 'running') && st.pid && this.proc?.pid !== st.pid) this.begin(st.pid);
    if (st.state === 'stopped') this.end();
  }

  begin(pid) {
    this.end();
    this.proc = new ProcStats(pid);
    this.prev = null;
    this.tps = null;
    this.mspt = null;
    this.timer = setInterval(() => this.sample(), SAMPLE_MS);
    this.tpsTimer = setInterval(() => this.server.state === 'running' && this.server.queryTps(), TPS_EVERY_MS);
    setTimeout(() => this.server.state === 'running' && this.server.queryTps(), 3000);
  }

  end() {
    clearInterval(this.timer);
    clearInterval(this.tpsTimer);
    this.timer = this.tpsTimer = null;
    if (this.proc) this.proc.stop();
    this.proc = null;
    if (this.samples.length && this.samples[this.samples.length - 1].cpu !== null) {
      this.push({ t: Date.now(), cpu: null, memMB: null, tps: null, mspt: null, players: 0 }); // gap in the chart
    }
  }

  sample() {
    const r = this.proc?.read();
    const now = Date.now();
    let cpu = null;
    if (r && this.prev) {
      const dt = now - this.prev.t;
      if (dt > 0) cpu = Math.max(0, Math.min(100, ((r.cpuMs - this.prev.cpuMs) / (dt * this.cores)) * 100));
    }
    if (r) this.prev = { t: now, cpuMs: r.cpuMs };
    this.push({
      t: now,
      cpu: cpu === null ? null : Math.round(cpu * 10) / 10,
      memMB: r ? Math.round(r.mem / 1048576) : null,
      tps: this.tps,
      mspt: this.mspt,
      players: this.server.players.size,
      tpsUnsupported: !!this.server.tpsUnsupported,
    });
  }

  push(s) {
    this.samples.push(s);
    if (this.samples.length > KEEP) this.samples.splice(0, this.samples.length - KEEP);
    this.emit('sample', s);
  }

  snapshot() {
    return { samples: this.samples, cores: this.cores, tpsSource: this.tpsSource };
  }
}

module.exports = { PerfMonitor, ProcStats };
