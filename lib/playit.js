// playit.gg tunnel: gives friends an address that works without port forwarding.
//
// How it fits together (playit agent 2.x):
//  - Linking: we generate a claim code, the user approves it on playit.gg in their browser,
//    and we exchange the code for the agent's secret key (same API calls as `playit claim`).
//  - We run playit's daemon (playitd.exe) ourselves with our own key file and our own named
//    pipe, so it works whether or not the official playit app/service is installed on the PC
//    (the official CLI defers to an installed service, which may have a different key).
//  - We ask playit's API to create a "Minecraft Java" tunnel pointing at the server port,
//    and run playitd hidden while the Minecraft server is up.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const { download } = require('./http');

const API = process.env.SPAWNPOINT_PLAYIT_API || 'https://api.playit.gg';
const EXE_URLS = [
  'https://github.com/playit-cloud/playit-agent/releases/latest/download/playitd-windows-x86_64-signed.exe',
  'https://github.com/playit-cloud/playit-agent/releases/latest/download/playitd-windows-x86_64.exe',
];
const PIPE = '\\\\.\\pipe\\spawnpoint-playitd';

const FAIL_TEXT = {
  InvalidCode: 'The link code was rejected. Try linking again.',
  CodeExpired: 'The link expired before it was approved. Try again.',
  CodeNotFound: 'The link expired. Try again.',
  UserRejected: 'The link was rejected on playit.gg.',
  NotAccepted: 'The link wasn’t approved yet.',
  RequiresVerifiedAccount: 'Verify your email address on playit.gg first, then try again.',
  RegionRequiresPlayitPremium: 'That region needs playit Premium.',
  AgentNotFound: 'playit.gg doesn’t recognise this computer any more. Unlink and link again.',
};
const ACCOUNT_TEXT = {
  'email-not-verified': 'Verify your email on playit.gg, then the tunnel will start working.',
  'account-delete-scheduled': 'Your playit.gg account is scheduled for deletion.',
  banned: 'Your playit.gg account is banned.',
  'agent-over-limit': 'Your playit.gg account has too many agents. Remove an old one on playit.gg.',
  'agent-disabled': 'This agent is disabled on playit.gg.',
  'has-message': 'playit.gg has a message for you. Log in to playit.gg to see it.',
};

class PlayitError extends Error {
  constructor(msg, code) {
    super(msg);
    this.code = code;
  }
}

function legacyConfigDir() {
  return process.platform === 'win32'
    ? process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}
// Spawnpoint keeps its own key file. 1.3.0 used playit's shared %LOCALAPPDATA% location; that key
// is moved over once so a link the user already approved keeps working.
let SECRET_FILE = null;
const secretPath = () => process.env.SPAWNPOINT_PLAYIT_SECRET || SECRET_FILE;

function parseSecret(file) {
  try {
    const m = /secret_key\s*=\s*["']([0-9a-fA-F]+)["']/.exec(fs.readFileSync(file, 'utf8'));
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function readSecret() {
  return secretPath() ? parseSecret(secretPath()) : null;
}

function writeSecret(secret) {
  fs.mkdirSync(path.dirname(secretPath()), { recursive: true });
  fs.writeFileSync(secretPath(), `secret_key = "${secret}"\n`);
}

async function call(pathname, body = {}, secret) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(API + pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(secret ? { Authorization: `Agent-Key ${secret}` } : {}) },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new PlayitError(e.name === 'AbortError' ? 'playit.gg took too long to answer' : `Couldn't reach playit.gg: ${e.message}`, 'NETWORK');
  } finally {
    clearTimeout(t);
  }
  if (res.status === 429) throw new PlayitError('playit.gg is busy. Try again in a minute.', 'RATE');
  let j;
  try {
    j = await res.json();
  } catch {
    throw new PlayitError(`playit.gg answered ${res.status}`, 'HTTP');
  }
  if (j.status === 'success') return j.data;
  if (j.status === 'fail') {
    const code = typeof j.data === 'string' ? j.data : j.data?.type || JSON.stringify(j.data);
    throw new PlayitError(FAIL_TEXT[code] || `playit.gg: ${code}`, code);
  }
  const msg = typeof j.data === 'string' ? j.data : j.data?.message || j.data?.type || 'unknown error';
  if (/auth|unauthor/i.test(msg)) throw new PlayitError('playit.gg no longer accepts this computer’s key. Unlink and link again.', 'AUTH');
  throw new PlayitError(`playit.gg error: ${msg}`, 'API');
}

/** Turn a tunnel from /agents/rundata into the address friends type. */
function tunnelAddress(t) {
  const host = t.custom_domain || t.assigned_domain;
  if (!host) return null;
  // Minecraft Java tunnels use an SRV record, so the plain name works without a port.
  if (t.tunnel_type === 'minecraft-java') return host;
  return `${host}:${t.port?.from}`;
}

class Playit extends EventEmitter {
  constructor({ dataDir }) {
    super();
    this.dataDir = dataDir;
    this.exePath = path.join(dataDir, 'playit', 'playitd.exe');
    this.logFile = path.join(dataDir, 'playit', 'playitd.log');
    SECRET_FILE = path.join(dataDir, 'playit', 'secret.toml');
    if (!readSecret() && !process.env.SPAWNPOINT_PLAYIT_SECRET) {
      const old = parseSecret(path.join(legacyConfigDir(), 'playit_gg', 'playit.toml'));
      if (old && fs.existsSync(path.join(dataDir, 'playit'))) writeSecret(old); // only if Spawnpoint set playit up before
    }
    fs.rmSync(path.join(dataDir, 'playit', 'playit.exe'), { force: true }); // 1.3.0's launcher, no longer used
    this.proc = null;
    this.logs = [];
    this.status = { state: readSecret() ? 'linked' : 'unlinked' };
    this.linkAbort = null;
    this.wanted = false;
  }

  setStatus(patch, replace = false) {
    this.status = replace ? { ...patch } : { ...this.status, ...patch };
    this.status.linked = !!readSecret();
    this.status.installed = fs.existsSync(this.exePath);
    this.status.running = !!this.proc;
    this.emit('status', this.status);
    return this.status;
  }

  getStatus() {
    return this.setStatus({});
  }

  async ensureExe(onProgress = () => {}) {
    if (fs.existsSync(this.exePath)) return this.exePath;
    if (process.platform !== 'win32') throw new PlayitError('The playit tunnel is only built in on Windows', 'PLATFORM');
    let lastErr;
    for (const url of EXE_URLS) {
      try {
        await download(url, this.exePath, (got, total) => onProgress({ text: 'Downloading playit.gg', got, total }));
        return this.exePath;
      } catch (e) {
        lastErr = e;
      }
    }
    throw new PlayitError(`Couldn't download playit.gg: ${lastErr?.message}`, 'DOWNLOAD');
  }

  /**
   * Link this PC to the user's playit.gg account. Opens the approval page via openUrl and waits.
   * Resolves with the secret once approved.
   */
  async link(openUrl, { timeoutMs = 15 * 60 * 1000, pollMs = 2000 } = {}) {
    if (this.linkAbort) this.linkAbort.aborted = true;
    const abort = { aborted: false };
    this.linkAbort = abort;
    const code = crypto.randomBytes(5).toString('hex');
    const url = `https://playit.gg/claim/${code}`;
    this.setStatus({ state: 'linking', linkUrl: url, linkStep: 'visit', error: null });
    openUrl(url);
    const end = Date.now() + timeoutMs;
    try {
      while (true) {
        if (abort.aborted) throw new PlayitError('Linking was cancelled', 'CANCELLED');
        if (Date.now() > end) throw new PlayitError('Linking timed out. Try again.', 'TIMEOUT');
        let r;
        try {
          r = await call('/claim/setup', { code, agent_type: 'self-managed', version: 'Spawnpoint (playit agent 2.x)' });
        } catch (e) {
          if (e.code === 'NETWORK' || e.code === 'RATE') {
            await new Promise((res) => setTimeout(res, pollMs * 2));
            continue;
          }
          throw e;
        }
        if (r === 'UserRejected') throw new PlayitError('The link was rejected on playit.gg.', 'UserRejected');
        if (r === 'UserAccepted') break;
        this.setStatus({ linkStep: r === 'WaitingForUser' ? 'approve' : 'visit' });
        await new Promise((res) => setTimeout(res, pollMs));
      }
      const { secret_key: secret } = await call('/claim/exchange', { code });
      writeSecret(secret);
      this.setStatus({ state: 'linked', linkUrl: null, linkStep: null, error: null });
      return secret;
    } catch (e) {
      if (e.code !== 'CANCELLED') this.setStatus({ state: readSecret() ? 'linked' : 'unlinked', linkUrl: null, error: e.message });
      throw e;
    } finally {
      if (this.linkAbort === abort) this.linkAbort = null;
    }
  }

  cancelLink() {
    if (this.linkAbort) this.linkAbort.aborted = true;
    this.setStatus({ state: readSecret() ? 'linked' : 'unlinked', linkUrl: null, linkStep: null });
  }

  async unlink() {
    await this.stop();
    try { fs.rmSync(secretPath(), { force: true }); } catch { /* already gone */ }
    return this.setStatus({ state: 'unlinked' }, true);
  }

  /** Make sure a Minecraft Java tunnel exists for this agent and port; returns it (or a pending marker). */
  async ensureTunnel(port, { waitMs = 90000, pollMs = 4000 } = {}) {
    const secret = readSecret();
    if (!secret) throw new PlayitError('Link playit.gg first', 'NOT_LINKED');
    port = Number(port) || 25565;
    const find = (rd) => rd.tunnels.find((t) => t.tunnel_type === 'minecraft-java' && t.local_port === port)
      || rd.tunnels.find((t) => t.tunnel_type === 'minecraft-java')
      || rd.tunnels.find((t) => t.proto !== 'udp' && t.local_port === port);
    let rd = await call('/agents/rundata', {}, secret);
    if (ACCOUNT_TEXT[rd.account_status]) this.setStatus({ accountNote: ACCOUNT_TEXT[rd.account_status] });
    let t = find(rd);
    if (!t && !rd.pending.some((p) => p.tunnel_type === 'minecraft-java')) {
      try {
        await call('/tunnels/create', {
          name: 'Minecraft (Spawnpoint)',
          tunnel_type: 'minecraft-java',
          port_type: 'tcp',
          port_count: 1,
          origin: { type: 'agent', data: { agent_id: rd.agent_id, local_ip: '127.0.0.1', local_port: port } },
          enabled: true,
          alloc: null,
          firewall_id: null,
          proxy_protocol: null,
        }, secret);
      } catch (e) {
        throw new PlayitError(`${e.message} You can also add a "Minecraft Java" tunnel yourself on playit.gg (local port ${port}).`, e.code || 'CREATE');
      }
    }
    const end = Date.now() + waitMs;
    while (!t && Date.now() < end) {
      this.setStatus({ state: this.status.state === 'running' ? 'running' : 'linked', note: 'Setting up your playit.gg address…' });
      await new Promise((r) => setTimeout(r, pollMs));
      rd = await call('/agents/rundata', {}, secret);
      t = find(rd);
    }
    if (!t) return { pending: true };
    const address = tunnelAddress(t);
    const warn = t.local_port !== port ? `The playit.gg tunnel points at port ${t.local_port}, but the server uses ${port}. Change it on playit.gg.` : null;
    this.setStatus({ address, tunnelId: t.id, note: warn, disabled: !!t.disabled });
    return { tunnel: t, address };
  }

  /**
   * An extra playit.gg tunnel for another port (voice chat over UDP, the live map over TCP).
   * Returns { address } like "name.at.ply.gg:12345", or { pending: true } while playit.gg sets it up.
   */
  async ensurePortTunnel({ name, proto, localPort, waitMs = 60000, pollMs = 4000 }) {
    const secret = readSecret();
    if (!secret) throw new PlayitError('Link playit.gg first', 'NOT_LINKED');
    proto = proto === 'udp' ? 'udp' : 'tcp';
    const find = (rd) => rd.tunnels.find((t) => t.tunnel_type !== 'minecraft-java' && t.local_port === localPort && (t.proto || t.port_type) === proto);
    let rd = await call('/agents/rundata', {}, secret);
    let t = find(rd);
    if (!t && !rd.pending.some((p) => p.local_port === localPort && (p.proto || p.port_type) === proto)) {
      try {
        await call('/tunnels/create', {
          name,
          tunnel_type: null,
          port_type: proto,
          port_count: 1,
          origin: { type: 'agent', data: { agent_id: rd.agent_id, local_ip: '127.0.0.1', local_port: localPort } },
          enabled: true,
          alloc: null,
          firewall_id: null,
          proxy_protocol: null,
        }, secret);
      } catch (e) {
        throw new PlayitError(`${e.message} You can add a ${proto.toUpperCase()} tunnel for local port ${localPort} yourself on playit.gg.`, e.code || 'CREATE');
      }
    }
    const end = Date.now() + waitMs;
    while (!t && Date.now() < end) {
      await new Promise((r) => setTimeout(r, pollMs));
      rd = await call('/agents/rundata', {}, secret);
      t = find(rd);
    }
    return t ? { address: tunnelAddress(t), disabled: !!t.disabled } : { pending: true };
  }

  /** Start the tunnel (playit.exe, hidden). Safe to call repeatedly. */
  async start(port, onProgress) {
    this.wanted = true;
    if (!readSecret()) return this.setStatus({ state: 'unlinked' });
    try {
      await this.ensureExe(onProgress);
      if (!this.wanted) return this.status;
      if (!this.proc) this.spawnAgent();
      this.setStatus({ state: 'running', error: null });
      const r = await this.ensureTunnel(port);
      if (r.pending) this.setStatus({ note: 'playit.gg is still creating your address. It will appear here shortly.' });
      else this.setStatus({ note: this.status.note || null });
    } catch (e) {
      this.setStatus({ state: this.proc ? 'running' : 'linked', error: e.message });
    }
    return this.status;
  }

  spawnAgent() {
    // playitd with our own key file and pipe name: independent of any installed playit service.
    try { fs.rmSync(this.logFile, { force: true }); } catch { /* in use */ }
    const proc = spawn(this.exePath, ['--secret-path', secretPath(), '--socket-path', PIPE, '--log-path', this.logFile],
      { cwd: path.dirname(this.exePath), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    this.proc = proc;
    const onLine = (clean) => {
      this.logs.push(clean);
      if (this.logs.length > 200) this.logs.shift();
      if (/InvalidAgentKey|Auth\(/.test(clean)) {
        this.setStatus({ error: 'playit.gg no longer accepts this PC\u2019s key. Click Unlink, then set it up again.' });
      } else if (/\b(ERROR|WARN)\b/.test(clean)) this.emit('log', clean);
    };
    const onData = (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => onLine(l.replace(/\x1b\[[0-9;]*m/g, '')));
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    // playitd writes most of its log to the file; follow it for errors.
    let pos = 0;
    this.logTimer = setInterval(() => {
      try {
        const st = fs.statSync(this.logFile);
        if (st.size < pos) pos = 0;
        if (st.size > pos) {
          const fd = fs.openSync(this.logFile, 'r');
          const buf = Buffer.alloc(Math.min(st.size - pos, 65536));
          fs.readSync(fd, buf, 0, buf.length, pos);
          fs.closeSync(fd);
          pos += buf.length;
          onData(buf);
        }
      } catch { /* not written yet */ }
    }, 2000);
    proc.on('error', (e) => this.setStatus({ error: `playit.gg couldn't start: ${e.message}` }));
    proc.on('exit', (code) => {
      clearInterval(this.logTimer);
      if (this.proc !== proc) return;
      this.proc = null;
      const last = this.logs.slice(-3).join(' ').slice(-300);
      if (this.wanted) {
        this.setStatus({ state: 'linked', error: `playit.gg stopped unexpectedly (code ${code}). ${last}` });
      } else {
        this.setStatus({ state: readSecret() ? 'linked' : 'unlinked' });
      }
    });
  }

  stop() {
    this.wanted = false;
    const proc = this.proc;
    if (!proc) {
      if (this.status.state === 'running') this.setStatus({ state: readSecret() ? 'linked' : 'unlinked' });
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const done = setTimeout(resolve, 5000);
      proc.once('exit', () => {
        clearTimeout(done);
        resolve();
      });
      if (process.platform === 'win32') execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true }, () => {});
      else proc.kill();
    });
  }
}

module.exports = { Playit, tunnelAddress, readSecret, writeSecret, secretPath, call, PlayitError };
