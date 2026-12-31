// Remote control: a small web server inside Spawnpoint, so the launcher can be used from a browser
// on another computer (a MacBook on the same Wi-Fi, or anywhere over Tailscale).
//
// It serves the very same UI as the app window (renderer/), plus renderer/remote.js, which gives
// that UI a window.sp that talks HTTP instead of Electron IPC:
//   POST /api/call     { channel, args }  -> the same handler the app window would run
//   GET  /api/events   Server-Sent Events: everything the main process sends to the window
//   POST /api/upload   a modpack file picked on the other computer (streams to a temp file)
//   POST /api/login, /api/logout, GET /api/session
//
// Security: off by default; a password (scrypt-hashed) is required; sign-ins are rate limited;
// sessions are random tokens in an HttpOnly SameSite=Strict cookie (only a hash is stored);
// API calls need a custom header (blocks cross-site requests) and a local-looking Host (blocks
// DNS rebinding). Plain HTTP, so it's for the home network or Tailscale, never port-forwarded.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { promisify } = require('util');
const { AsyncLocalStorage } = require('async_hooks');
const { EventEmitter } = require('events');

const scrypt = promisify(crypto.scrypt);

const DEFAULT_PORT = 8585;
const COOKIE = 'sp_remote';
const SESSION_DAYS = 30;
const MAX_SESSIONS = 20;
const MAX_JSON = 2 * 1024 * 1024;
const MAX_UPLOAD = 4 * 1024 * 1024 * 1024;
const MAX_FILE_UPLOAD = 1024 * 1024 * 1024; // file manager uploads (mods, datapacks, worlds as zip…)
const MIN_PASSWORD = 6;

/** Set while a handler runs for a remote browser: { sessionId, clientId }. */
const remoteContext = new AsyncLocalStorage();
const isRemoteCall = () => !!remoteContext.getStore();

// ---------------------------------------------------------------- passwords & tokens

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters`);
  if (password.length > 200) throw new Error('That password is too long');
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 32)).toString('hex');
  return { salt, hash };
}

async function checkPassword(password, stored) {
  if (!stored?.salt || !stored?.hash || typeof password !== 'string' || password.length > 200) return false;
  const got = await scrypt(password, stored.salt, 32);
  const want = Buffer.from(stored.hash, 'hex');
  return want.length === got.length && crypto.timingSafeEqual(got, want);
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** "Safari on Mac", "Chrome on Windows"… for the signed-in devices list. */
function deviceLabel(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const osName = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  return osName ? `${browser} on ${osName}` : browser;
}

// ---------------------------------------------------------------- addresses

const isTailscaleIp = (ip) => {
  const p = ip.split('.').map(Number);
  return p[0] === 100 && p[1] >= 64 && p[1] <= 127; // 100.64.0.0/10, the range Tailscale uses
};

/**
 * Only answer to addresses that look local: IPs, "localhost", single-label PC names, and local or
 * Tailscale domains. A web page on some other domain can't point its name at us (DNS rebinding).
 */
function allowedHost(hostHeader) {
  if (!hostHeader) return false;
  let h = String(hostHeader).trim().toLowerCase();
  if (h.startsWith('[')) return /^\[[0-9a-f:.]+\](:\d+)?$/.test(h); // IPv6 literal
  h = h.replace(/:\d+$/, '').replace(/\.$/, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true;
  if (/^[a-z0-9-]+$/.test(h)) return true; // localhost, desktop-abc123
  return /\.(local|lan|home|home\.arpa|internal|localdomain|ts\.net)$/.test(h);
}

// ---------------------------------------------------------------- small HTTP helpers

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src http: https:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
};

function sendJson(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), ...headers });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(text);
}

function readJson(req, limit = MAX_JSON) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('Request too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('Bad request'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const clientIp = (req) => String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');

// ---------------------------------------------------------------- the server

class RemoteServer extends EventEmitter {
  /**
   * @param o.rendererDir  folder with index.html, app.js, styles.css, logo.svg, remote.js
   * @param o.iconFile     PNG used for the browser tab / "Add to Dock"
   * @param o.handlers     Map channel -> async fn(...args), the same ones the app window calls
   * @param o.blocked      Map channel -> message, for things that only make sense at the PC
   * @param o.getSettings  () => { enabled, port, password: {salt,hash}|null, sessions: [] }
   * @param o.saveSessions (sessions) => void
   * @param o.uploadDir    where uploaded modpack files go
   * @param o.appInfo      () => { name, version } shown on the sign-in page
   */
  constructor(o) {
    super();
    this.o = o;
    this.http = null;
    this.port = null;
    this.error = null;
    this.clients = new Map(); // clientId -> { res, sessionId, heartbeat }
    this.sessions = [];
    this.fails = new Map(); // ip -> { count, until }
    this.recentFails = []; // timestamps, for a global brake
    this.saveTimer = null;
    this.bootId = crypto.randomBytes(6).toString('hex');
    this.loadSessions();
    this.cleanUploads(0);
  }

  // ---------- lifecycle

  /** Start, stop or move the server to match the current settings. */
  async apply() {
    const s = this.o.getSettings();
    const want = s.enabled && s.password ? Number(s.port) || DEFAULT_PORT : null;
    if (want === this.port && this.http) return this.status();
    await this.stop();
    if (!want) return this.status();
    this.error = null;
    const srv = http.createServer((req, res) => this.route(req, res).catch((e) => {
      if (!res.headersSent) sendJson(res, e.status || 500, { ok: false, error: e.status ? e.message : 'Something went wrong on the PC' });
      else res.destroy();
    }));
    srv.requestTimeout = 30 * 60 * 1000; // big modpack uploads over Wi-Fi
    srv.headersTimeout = 20000;
    srv.keepAliveTimeout = 10000;
    await new Promise((resolve) => {
      srv.once('error', (e) => {
        this.error = e.code === 'EADDRINUSE'
          ? `Port ${want} is already used by another program. Pick a different port.`
          : e.code === 'EACCES' ? `Windows won't let Spawnpoint use port ${want}. Pick a different port.` : e.message;
        resolve();
      });
      srv.listen(want, '0.0.0.0', () => {
        this.http = srv;
        this.port = want;
        srv.on('error', () => {});
        resolve();
      });
    });
    this.emitStatus();
    return this.status();
  }

  async stop() {
    for (const id of [...this.clients.keys()]) this.dropClient(id);
    const srv = this.http;
    this.http = null;
    this.port = null;
    if (srv) {
      await new Promise((r) => {
        srv.close(() => r());
        srv.closeAllConnections?.();
        setTimeout(r, 2000);
      });
    }
    this.flushSessions();
    this.emitStatus();
  }

  status() {
    return {
      running: !!this.http,
      port: this.port,
      error: this.error,
      connected: new Set([...this.clients.values()].map((c) => c.sessionId)).size,
    };
  }

  emitStatus() {
    this.emit('status', this.status());
  }

  // ---------- sessions

  loadSessions() {
    const cutoff = Date.now() - SESSION_DAYS * 86400000;
    this.sessions = (this.o.getSettings().sessions || []).filter((s) => s && s.hash && (s.lastSeenAt || s.createdAt) > cutoff);
  }

  saveSoon() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => this.flushSessions(), 60000);
  }

  flushSessions() {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    try {
      this.o.saveSessions(this.sessions.map(({ id, hash, device, ip, createdAt, lastSeenAt }) => ({ id, hash, device, ip, createdAt, lastSeenAt })));
    } catch { /* best effort */ }
  }

  createSession(req) {
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const s = { id: crypto.randomBytes(6).toString('hex'), hash: sha256(token), device: deviceLabel(req.headers['user-agent']), ip: clientIp(req), createdAt: now, lastSeenAt: now };
    this.sessions = [...this.sessions, s].sort((a, b) => b.lastSeenAt - a.lastSeenAt).slice(0, MAX_SESSIONS);
    this.flushSessions();
    this.emitStatus();
    return token;
  }

  sessionFor(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token || token.length > 100) return null;
    const h = sha256(token);
    const s = this.sessions.find((x) => x.hash === h);
    if (!s) return null;
    if (Date.now() - s.lastSeenAt > SESSION_DAYS * 86400000) {
      this.revoke(s.id);
      return null;
    }
    if (Date.now() - s.lastSeenAt > 60000) {
      s.lastSeenAt = Date.now();
      s.ip = clientIp(req);
      this.saveSoon();
    }
    return s;
  }

  /** Sign out one device (by session id) or every device ('all'). */
  revoke(id) {
    const gone = this.sessions.filter((s) => id === 'all' || s.id === id).map((s) => s.id);
    this.sessions = this.sessions.filter((s) => !gone.includes(s.id));
    for (const [cid, c] of this.clients) if (gone.includes(c.sessionId)) this.dropClient(cid);
    this.flushSessions();
    this.emitStatus();
  }

  listSessions(currentId = null) {
    const live = new Set([...this.clients.values()].map((c) => c.sessionId));
    return this.sessions
      .map((s) => ({ id: s.id, device: s.device, ip: s.ip, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt, connected: live.has(s.id), current: s.id === currentId }))
      .sort((a, b) => b.connected - a.connected || b.lastSeenAt - a.lastSeenAt);
  }

  // ---------- sign-in rate limiting

  lockedFor(ip) {
    const now = Date.now();
    this.recentFails = this.recentFails.filter((t) => now - t < 10 * 60000);
    if (this.recentFails.length >= 50) return 5 * 60000; // someone is hammering it: pause all sign-ins
    const f = this.fails.get(ip);
    return f && f.until > now ? f.until - now : 0;
  }

  noteFail(ip) {
    const f = this.fails.get(ip) || { count: 0, until: 0 };
    f.count++;
    if (f.count >= 5) f.until = Date.now() + Math.min(15 * 60000, 30000 * 2 ** (f.count - 5));
    this.fails.set(ip, f);
    this.recentFails.push(Date.now());
  }

  // ---------- events

  broadcast(channel, payload) {
    if (!this.clients.size) return;
    const line = `data: ${JSON.stringify({ c: channel, p: payload ?? null })}\n\n`;
    for (const c of this.clients.values()) c.res.write(line);
  }

  sendTo(clientId, channel, payload) {
    const c = this.clients.get(clientId);
    if (c) c.res.write(`data: ${JSON.stringify({ c: channel, p: payload ?? null })}\n\n`);
  }

  dropClient(id) {
    const c = this.clients.get(id);
    if (!c) return;
    this.clients.delete(id);
    clearInterval(c.heartbeat);
    try { c.res.end(); } catch { /* gone */ }
    this.emitStatus();
  }

  // ---------- uploads

  cleanUploads(maxAgeMs = 6 * 3600000) {
    const dir = this.o.uploadDir;
    if (!dir) return;
    try {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        try {
          if (Date.now() - fs.statSync(p).mtimeMs >= maxAgeMs) fs.rmSync(p, { force: true, recursive: true });
        } catch { /* in use */ }
      }
    } catch { /* no folder yet */ }
  }

  isUpload(file) {
    if (!this.o.uploadDir || !file) return false;
    const rel = path.relative(this.o.uploadDir, path.resolve(file));
    return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
  }

  async upload(req, res, url) {
    const anyFile = url.searchParams.get('kind') === 'file';
    const name = String(url.searchParams.get('name') || 'upload').replace(/[^\w.\- ()+\[\]]+/g, '_').slice(-120);
    if (!anyFile && !/\.(mrpack|zip)$/i.test(name)) return sendJson(res, 400, { ok: false, error: 'Choose a .mrpack or .zip file' });
    const limit = anyFile ? MAX_FILE_UPLOAD : MAX_UPLOAD;
    const size = Number(req.headers['content-length']);
    if (size > limit) return sendJson(res, 413, { ok: false, error: 'That file is too big' });
    this.cleanUploads();
    fs.mkdirSync(this.o.uploadDir, { recursive: true });
    const dest = path.join(this.o.uploadDir, `${crypto.randomBytes(4).toString('hex')}-${name}`);
    const out = fs.createWriteStream(dest);
    let got = 0;
    await new Promise((resolve, reject) => {
      req.on('data', (c) => {
        got += c.length;
        if (got > limit) req.destroy(Object.assign(new Error('That file is too big'), { status: 413 }));
      });
      req.on('error', reject);
      req.on('aborted', () => reject(new Error('The upload was cancelled')));
      out.on('error', reject);
      out.on('finish', resolve);
      req.pipe(out);
    }).catch((e) => {
      out.destroy();
      fs.rmSync(dest, { force: true });
      throw e;
    });
    if (!got) {
      fs.rmSync(dest, { force: true });
      return sendJson(res, 400, { ok: false, error: 'That file is empty' });
    }
    sendJson(res, 200, { ok: true, data: dest });
  }

  // ---------- downloads (a file from the PC, e.g. the mod pack for friends)

  /** Make a file downloadable by signed-in browsers for 10 minutes. Returns the URL to open. */
  offerDownload(file, name = path.basename(file)) {
    const now = Date.now();
    this.downloads = new Map([...(this.downloads || new Map())].filter(([, d]) => d.until > now));
    const id = crypto.randomBytes(16).toString('hex');
    this.downloads.set(id, { file, name, until: now + 10 * 60000 });
    return `/api/download?id=${id}`;
  }

  download(res, url) {
    const d = this.downloads?.get(String(url.searchParams.get('id') || ''));
    if (!d || d.until < Date.now()) return sendText(res, 404, 'That download has expired. Try again from Spawnpoint.');
    let st;
    try {
      st = fs.statSync(d.file);
    } catch {
      return sendText(res, 404, 'That file is gone.');
    }
    const ascii = d.name.replace(/[^\x20-\x7e]|["\\]/g, '_');
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(d.name)}`,
    });
    fs.createReadStream(d.file).pipe(res);
  }

  // ---------- routing

  async route(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;

    if (!allowedHost(req.headers.host)) {
      return sendText(res, 421, "Open Spawnpoint using the PC's address, like http://192.168.1.20:" + (this.port || DEFAULT_PORT));
    }

    if (p.startsWith('/api/')) {
      const isPost = req.method === 'POST';
      if (isPost) {
        // A page on another site can't add this header without our permission (CORS), and we never give it.
        if (req.headers['x-spawnpoint'] !== '1') return sendJson(res, 403, { ok: false, error: 'Forbidden' });
        const origin = req.headers.origin;
        if (origin && origin !== 'null' && new URL(origin).host !== req.headers.host) return sendJson(res, 403, { ok: false, error: 'Forbidden' });
      } else if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

      if (p === '/api/session' && !isPost) {
        const s = this.sessionFor(req);
        return sendJson(res, 200, { authed: !!s, bootId: this.bootId, ...this.o.appInfo() });
      }
      if (p === '/api/login' && isPost) return this.login(req, res);

      const session = this.sessionFor(req);
      if (!session) return sendJson(res, 401, { ok: false, error: 'Signed out', signedOut: true });

      if (p === '/api/logout' && isPost) {
        this.revoke(session.id);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
      }
      if (p === '/api/events' && !isPost) return this.events(req, res, session);
      if (p === '/api/call' && isPost) return this.call(req, res, session);
      if (p === '/api/upload' && isPost) return this.upload(req, res, url);
      if (p === '/api/download' && !isPost) return this.download(res, url);
      return sendJson(res, 404, { ok: false, error: 'Not found' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, 'Method not allowed');
    return this.serveStatic(p, res);
  }

  async login(req, res) {
    const ip = clientIp(req);
    const wait = this.lockedFor(ip);
    if (wait) return sendJson(res, 429, { ok: false, error: `Too many wrong passwords. Try again in ${Math.ceil(wait / 60000)} minute${wait > 60000 ? 's' : ''}.` });
    const body = await readJson(req, 4096);
    const ok = await checkPassword(String(body.password ?? ''), this.o.getSettings().password);
    if (!ok) {
      this.noteFail(ip);
      return sendJson(res, 401, { ok: false, error: 'Wrong password' });
    }
    this.fails.delete(ip);
    const token = this.createSession(req);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}` });
  }

  events(req, res, session) {
    const id = crypto.randomBytes(8).toString('hex');
    res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(`retry: 3000\nevent: hello\ndata: ${JSON.stringify({ clientId: id, bootId: this.bootId })}\n\n`);
    req.socket.setKeepAlive?.(true, 30000);
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
    this.clients.set(id, { res, sessionId: session.id, heartbeat });
    req.on('close', () => this.dropClient(id));
    this.emitStatus();
  }

  async call(req, res, session) {
    const { channel, args = [], clientId = null } = await readJson(req);
    if (typeof channel !== 'string' || !Array.isArray(args)) return sendJson(res, 400, { ok: false, error: 'Bad request' });
    const blocked = this.o.blocked.get(channel) || (channel.startsWith('remote:') && channel !== 'remote:status' ? "Remote access settings can only be changed on the PC." : null);
    if (blocked) return sendJson(res, 200, { ok: false, error: blocked });
    const fn = this.o.handlers.get(channel);
    if (!fn) return sendJson(res, 200, { ok: false, error: `Unknown action: ${channel}` });
    try {
      const data = await remoteContext.run({ sessionId: session.id, clientId: this.clients.has(clientId) ? clientId : null }, () => fn(...args));
      sendJson(res, 200, { ok: true, data });
    } catch (err) {
      sendJson(res, 200, { ok: false, error: err?.message || String(err) });
    }
  }

  // ---------- the UI files

  serveStatic(p, res) {
    const dir = this.o.rendererDir;
    if (p === '/' || p === '/index.html') {
      const html = this.indexHtml();
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
      return res.end(html);
    }
    if (p === '/manifest.webmanifest') {
      const name = this.o.appInfo().name;
      const body = JSON.stringify({
        name: `Spawnpoint (${name})`, short_name: 'Spawnpoint', start_url: '/', scope: '/', display: 'standalone',
        background_color: '#141414', theme_color: '#141414',
        icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
      });
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME['.webmanifest'], 'Cache-Control': 'no-cache' });
      return res.end(body);
    }
    const files = { '/app.js': path.join(dir, 'app.js'), '/remote.js': path.join(dir, 'remote.js'), '/styles.css': path.join(dir, 'styles.css'), '/logo.svg': path.join(dir, 'logo.svg'), '/icon.png': this.o.iconFile, '/fonts/rubik.woff2': path.join(dir, 'fonts', 'rubik.woff2'), '/fonts/rubik-ext.woff2': path.join(dir, 'fonts', 'rubik-ext.woff2') };
    const file = files[p];
    if (!file) return sendText(res, 404, 'Not found');
    let data;
    try {
      data = fs.readFileSync(file);
    } catch {
      return sendText(res, 404, 'Not found');
    }
    res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': data.length });
    res.end(data);
  }

  /** index.html, adjusted for a browser: our script first, network allowed to this PC only. */
  indexHtml() {
    let html = fs.readFileSync(path.join(this.o.rendererDir, 'index.html'), 'utf8');
    const { name } = this.o.appInfo();
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    html = html.replace(/<meta http-equiv="Content-Security-Policy"[\s\S]*?\/>/, '');
    html = html.replace('<html lang="en">', '<html lang="en" class="remote">');
    html = html.replace(/<title>[^<]*<\/title>/, `<title>Spawnpoint · ${esc(name)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#141414" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Spawnpoint" />
  <link rel="manifest" href="manifest.webmanifest" />
  <link rel="icon" href="icon.png" />
  <link rel="apple-touch-icon" href="icon.png" />`);
    html = html.replace('<script src="app.js"></script>', '<script src="remote.js"></script>\n  <script src="app.js"></script>');
    return html;
  }
}

/**
 * Addresses another computer can use. LAN first, then Tailscale (works away from home).
 * @param lan the result of netinfo.lanAddresses(), best first
 */
function remoteUrls(port, lan = [], interfaces = os.networkInterfaces()) {
  const out = [];
  const seen = new Set();
  const add = (kind, address) => {
    if (seen.has(address)) return;
    seen.add(address);
    out.push({ kind, address, url: `http://${address}:${port}` });
  };
  const notTs = lan.filter((a) => !isTailscaleIp(a.address));
  const home = notTs.filter((a) => !a.virtual);
  const best = home[0] || notTs[0];
  if (best) add('lan', best.address);
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const a of addrs || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal && (isTailscaleIp(a.address) || /tailscale/i.test(name))) add('tailscale', a.address);
    }
  }
  for (const a of home.slice(1)) add('other', a.address);
  return out;
}

module.exports = { RemoteServer, remoteContext, isRemoteCall, hashPassword, checkPassword, allowedHost, deviceLabel, remoteUrls, isTailscaleIp, DEFAULT_PORT, MIN_PASSWORD };
