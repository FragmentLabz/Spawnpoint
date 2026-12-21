/* Spawnpoint renderer. Plain JS, no framework. Talks to the main process through window.sp. */
'use strict';

// ---------------------------------------------------------------- icons
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  restart: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  cube: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" x2="12" y1="22.08" y2="12"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  hammer: '<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>',
  import: '<path d="M2 9V5a2 2 0 0 1 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-1.73"/><path d="M2 13h10"/><path d="m9 16 3-3-3-3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  kick: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  chip: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  puzzle: '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  discord: '<path d="M8.5 12.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM15.5 12.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" fill="currentColor"/><path d="M7 17c-2.5-.5-4-1.5-4-1.5 0-5 1.5-9 3-10.5C7.5 4.5 9 4 9 4l.5 1.5c1.6-.3 3.4-.3 5 0L15 4s1.5.5 3 1c1.5 1.5 3 5.5 3 10.5 0 0-1.5 1-4 1.5l-1-2"/><path d="M8 15.5c2.5 1 5.5 1 8 0"/>',
  update: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
};
const icon = (name, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[name] || ''}</svg>`;

const TYPES = {
  vanilla: { name: 'Vanilla', icon: 'cube', color: '#4ade80', desc: 'The official server from Mojang. Pure Minecraft, no mods or plugins.', addons: null, snapshots: true },
  paper: { name: 'Paper', icon: 'send', color: '#60a5fa', desc: 'Fast, optimised server that runs Bukkit and Spigot plugins.', addons: 'plugins' },
  fabric: { name: 'Fabric', icon: 'layers', color: '#e5c497', desc: 'Lightweight mod loader. Great for performance mods and vanilla+ packs.', addons: 'mods', snapshots: true },
  forge: { name: 'Forge', icon: 'hammer', color: '#f59e0b', desc: 'The classic mod loader, used by most older and big modpacks.', addons: 'mods' },
  neoforge: { name: 'NeoForge', icon: 'flame', color: '#fb7185', desc: 'Modern fork of Forge that most new modpacks use.', addons: 'mods' },
};

const typeTile = (type, cls = '', style = '') => {
  const t = TYPES[type] || TYPES.vanilla;
  return `<div class="type-tile ${cls}" style="background:${t.color}1f;color:${t.color};${style}">${icon(t.icon)}</div>`;
};

// ---------------------------------------------------------------- helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const call = (...a) => window.sp.call(...a);
// True when this UI is open in a web browser on another computer (remote control), not the app window.
const REMOTE = !!window.sp?.remote;

function fmtBytes(n) {
  if (!n && n !== 0) return '';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i > 1 ? 1 : 0)} ${u[i]}`;
}
function fmtMB(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 ? 1 : 0)} GB` : `${mb} MB`;
}
function fmtDuration(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d) return `${d}d ${h}h ${m}m`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${sec}s`;
  return `${sec}s`;
}
function timeAgo(t) {
  if (!t) return 'never';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} days ago`;
}
function fmtDate(t) {
  return new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtTime(t) {
  return new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function toast(msg, kind = 'info', ms = 4200) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `<div class="ti"></div><div>${esc(msg)}</div>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, ms);
}

/** Run an async action, show its error as a toast, and disable the button meanwhile. */
async function attempt(fn, btn) {
  if (btn) btn.disabled = true;
  try {
    return await fn();
  } catch (e) {
    toast(e.message, 'err', 6500);
    return undefined;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function confirmBox({ title, body, ok = 'Confirm', danger = false, cancel = 'Cancel', checkbox = null, checked = true }) {
  return new Promise((resolve) => {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back"><div class="modal">
      <h3>${esc(title)}</h3><p>${body}</p>
      ${checkbox ? `<label class="row small" style="gap:10px;margin-top:14px;cursor:pointer;align-items:flex-start"><input type="checkbox" id="modalCheck" ${checked ? 'checked' : ''} style="accent-color:var(--accent-2);margin-top:2px"/><span>${checkbox}</span></label>` : ''}
      <div class="acts"><button class="btn ghost" data-r="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>
    </div></div>`;
    const done = (v) => {
      const box = $('#modalCheck');
      const result = checkbox ? { ok: v, checked: !!box?.checked } : v;
      root.innerHTML = '';
      document.removeEventListener('keydown', key);
      resolve(result);
    };
    const key = (e) => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
    document.addEventListener('keydown', key);
    root.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => done(b.dataset.r === '1')));
    $('.modal-back', root).onclick = (e) => e.target.classList.contains('modal-back') && done(false);
  });
}

async function copy(text, done = `Copied ${text}`) {
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      // Browsers only offer the clipboard API on https; a remote page on http://192.168… uses the old way.
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw new Error('copy');
    }
    toast(done, 'ok', 2000);
  } catch {
    toast('Copy failed', 'err');
  }
}

/** Pick the best Java for a required major version (same rules as the main process). */
function pickJava(runtimes, req) {
  if (!runtimes?.length) return null;
  if (!req) return runtimes[0];
  const exact = runtimes.filter((r) => r.major === req);
  if (exact.length) return exact.find((r) => r.managed) || exact[0];
  if (req >= 16) return runtimes.filter((r) => r.major > req).sort((a, b) => a.major - b.major)[0] || null;
  return null;
}
function javaFits(rt, req) {
  if (!req || !rt) return true;
  if (rt.major === req) return true;
  return req >= 16 && rt.major > req;
}

// ---------------------------------------------------------------- state
const S = {
  // In a browser, a reconnect reloads the page; come back to the same page.
  page: (REMOTE && (() => { try { return sessionStorage.getItem('sp.page'); } catch { return null; } })()) || 'dashboard',
  info: null,
  config: null,
  status: { state: 'stopped', players: [] },
  busy: null,
  progress: null,
  publicIp: null,
  port: null, // UPnP status from the main process
  portCheck: null, // {pending} | {result} | {error}
  update: null, // auto-update status from the main process
  firewall: null, // Windows Firewall status for Java
  firewallBusy: false,
  playit: null,
  discordBot: { state: 'off' },
  perf: { samples: [] },
  perfRange: 15,
  modsTab: 'installed',
  mods: null, // installed list
  modUpdates: null,
  modSearch: { query: '', index: 'relevance', results: null, kind: 'mod' },
  modsChanged: false,
  props: null,
  settingsTab: 'server',
  autoscroll: true,
  filter: '',
  history: [],
  histIdx: -1,
};

const PAGES = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'console', label: 'Console', icon: 'terminal' },
  { id: 'players', label: 'Players', icon: 'users' },
  { id: 'mods', label: 'Mods', icon: 'puzzle' },
  { id: 'performance', label: 'Performance', icon: 'activity' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
  { id: 'backups', label: 'Backups', icon: 'archive' },
];

const installed = () => S.config?.installed;
const isRunning = () => S.status.state === 'running';
const isStopped = () => S.status.state === 'stopped';
function stateKey() {
  const st = S.status;
  if (st.state === 'stopped' && st.restartPending) return 'starting';
  if (st.state === 'stopped' && st.lastExit?.crashed) return 'crashed';
  return st.state;
}
function stateLabel() {
  const st = S.status;
  if (st.state === 'stopped' && st.restartPending) return 'Restarting soon';
  return { running: 'Online', starting: 'Starting…', stopping: 'Stopping…', stopped: 'Offline', crashed: 'Crashed' }[stateKey()];
}
function serverTitle() {
  const i = installed();
  if (!i) return 'No server yet';
  return `${TYPES[i.type]?.name || i.type} ${i.mcVersion || ''}`.trim();
}
function serverPort() {
  return S.props?.values?.['server-port'] || '25565';
}

// ---------------------------------------------------------------- server controls
async function startServer(btn) {
  if (!S.config.eulaAccepted) {
    const ok = await confirmBox({
      title: 'Accept the Minecraft EULA',
      body: 'To run a Minecraft server you need to agree to the <a data-ext="https://aka.ms/MinecraftEULA">Minecraft End User License Agreement</a>.',
      ok: 'I agree',
    });
    if (!ok) return;
    S.config = await call('config:set', { eulaAccepted: true });
  }
  await attempt(() => call('server:start'), btn);
}
const stopServer = (btn) => attempt(() => call('server:stop'), btn);
const restartServer = (btn) => attempt(() => call('server:restart'), btn);
async function killServer() {
  const ok = await confirmBox({ title: 'Force stop?', body: "This ends the server immediately without saving. Only use it if the server is frozen and won't stop normally.", ok: 'Force stop', danger: true });
  if (ok) attempt(() => call('server:kill'));
}

function controlButtons(size = '') {
  const st = S.status;
  if (st.restartPending) return `<button class="btn ${size}" data-act="stop">${icon('x')} Cancel restart</button>`;
  switch (st.state) {
    case 'running':
      return `<button class="btn ${size}" data-act="restart">${icon('restart')} Restart</button><button class="btn danger ${size}" data-act="stop">${icon('stop')} Stop</button>`;
    case 'starting':
      return `<button class="btn danger ${size}" data-act="stop">${icon('stop')} Stop</button>`;
    case 'stopping':
      return `<button class="btn ${size}" data-act="kill">${icon('x')} Force stop</button>`;
    default:
      return `<button class="btn primary ${size}" data-act="start" ${installed() ? '' : 'disabled'}>${icon('play')} Start server</button>`;
  }
}
function wireControls(root) {
  $$('[data-act]', root).forEach((b) => {
    b.onclick = () => ({ start: startServer, stop: stopServer, restart: restartServer, kill: killServer }[b.dataset.act](b));
  });
}

// ---------------------------------------------------------------- shell
function renderNav() {
  $('#nav').innerHTML = PAGES.map((p) => {
    if (p.id === 'mods') p = { ...p, label: installed()?.type === 'paper' ? 'Plugins' : 'Mods' };
    const count = p.id === 'players' && S.status.players?.length ? `<span class="count">${S.status.players.length}</span>` : '';
    return `<button class="nav-item ${S.page === p.id ? 'active' : ''}" data-page="${p.id}">${icon(p.icon)}<span>${p.label}</span>${count}</button>`;
  }).join('');
  $$('#nav [data-page]').forEach((b) => (b.onclick = () => go(b.dataset.page)));
}

function renderServerCard() {
  const el = $('#serverCard');
  const n = S.status.players?.length || 0;
  const sub = isRunning() ? `${n} player${n === 1 ? '' : 's'} online` : stateLabel();
  el.innerHTML = `
    <div class="sc-row"><div class="dot ${stateKey()}"></div>
      <div class="grow"><div class="sc-name">${esc(serverTitle())}</div><div class="sc-sub">${esc(sub)}</div></div></div>
    <div class="row">${controlButtons('sm block').replace(/class="btn /g, 'class="btn grow ')}</div>`;
  wireControls(el);
}

function renderTask() {
  const box = $('#taskbox');
  const p = S.progress;
  if (!S.busy && !p) return box.classList.add('hidden');
  box.classList.remove('hidden');
  const pct = p?.total ? Math.min(100, (p.got / p.total) * 100) : null;
  $('#taskText').textContent = (p?.text || `Working on ${S.busy}…`) + (pct !== null ? ` · ${Math.round(pct)}%` : '');
  const bar = $('#taskBar').parentElement;
  bar.classList.toggle('indeterminate', pct === null);
  $('#taskBar').style.width = pct === null ? '' : `${pct}%`;
  // Mirror into the wizard progress bar, if open.
  const wb = $('#wizBar');
  if (wb) {
    wb.parentElement.classList.toggle('indeterminate', pct === null);
    wb.style.width = pct === null ? '' : `${pct}%`;
    $('#wizBarText').textContent = $('#taskText').textContent;
  }
}

function go(page) {
  S.page = page;
  if (REMOTE) try { sessionStorage.setItem('sp.page', page); } catch { /* private mode */ }
  renderNav();
  renderPage();
}

function renderPage() {
  const view = $('#view');
  const page = PAGES.find((p) => p.id === S.page) || PAGES[0];
  S.page = page.id;
  $('#pageTitle').textContent = page.id === 'mods' && installed()?.type === 'paper' ? 'Plugins' : page.label;
  $('#pageActions').innerHTML = '';
  view.className = 'view';
  view.onscroll = null;
  ({ dashboard: renderDashboard, console: renderConsole, players: renderPlayers, mods: renderMods, performance: renderPerformance, settings: renderSettings, backups: renderBackups })[S.page](view);
}

// ---------------------------------------------------------------- dashboard
function renderDashboard(view) {
  const i = installed();
  if (!i) {
    view.innerHTML = `<div class="card" style="max-width:560px;margin:60px auto;text-align:center;padding:36px">
      <img src="logo.svg" style="width:64px;height:64px" alt=""/>
      <h2 style="margin:16px 0 6px">Set up your server</h2>
      <p class="muted" style="margin:0 0 22px;line-height:1.5">Pick a server type and version, and Spawnpoint downloads and installs everything for you.</p>
      <div class="row" style="justify-content:center"><button class="btn primary lg" id="dashSetup">${icon('plus')} New server</button>
      <button class="btn lg" id="dashImport">${icon('import')} Use an existing folder</button></div></div>`;
    $('#dashSetup').onclick = () => openWizard('new');
    $('#dashImport').onclick = () => openWizard('import');
    return;
  }
  const t = TYPES[i.type] || TYPES.vanilla;
  const st = S.status;
  const n = st.players?.length || 0;
  const max = st.maxPlayers || S.props?.values?.['max-players'] || '?';
  const lanList = S.info.localIPs || [];
  const lan = lanList[0];
  const port = serverPort();
  const motd = S.props?.values?.motd;
  const addonDir = t.addons;
  const loader = i.loaderVersion ? `${t.name === 'Paper' ? 'build' : t.name} ${i.loaderVersion}` : '';
  const lastBackup = S.config.lastBackupAt;
  const withPort = (ip) => `${ip}${port === '25565' ? '' : ':' + port}`;
  const lanAddr = lan ? withPort(lan.address) : '';
  // The router tells us its public IP when UPnP works, so no need to look it up.
  const routerIp = S.port?.state === 'open' && S.port.externalIp && !S.port.cgnat ? S.port.externalIp : null;
  const pubIp = S.publicIp || routerIp;
  const pubAddr = pubIp ? withPort(pubIp) : '';

  view.innerHTML = `
  <div class="grid dash">
    <div class="card hero span-12">
      ${typeTile(i.type)}
      <div class="grow">
        <div class="hero-title">${esc(serverTitle())}</div>
        <div class="hero-sub">
          <span class="chip ${stateKey()}"><span class="dot ${stateKey()}" style="width:7px;height:7px;box-shadow:none"></span>${esc(stateLabel())}</span>
          ${loader ? `<span>${esc(loader)}</span><span class="faint">·</span>` : ''}
          ${motd ? `<span class="sel">${esc(motd.replace(/§./g, ''))}</span>` : ''}
          ${st.startedAt && st.state !== 'stopped' ? `<span class="faint">·</span><span>up <span data-uptime>${fmtDuration(Date.now() - st.startedAt)}</span></span>` : ''}
        </div>
      </div>
      <div class="hero-actions">${controlButtons('lg')}</div>
    </div>

    <div class="card span-12">
      <div class="card-h"><h3>Connect</h3><div class="right"><span class="sub">port ${esc(port)}</span></div></div>
      <div class="connect-grid three">
        <div>
          <div class="addr"><span class="lbl">LAN</span><span class="val grow">${lan ? esc(lanAddr) : 'No network'}</span>
            ${lanList.length > 1 ? `<button class="btn sm icon ghost" id="lanNext" title="Wrong address? Switch to this PC's other network (${esc(lanList.filter((x) => x !== lan).map((x) => `${x.address} · ${x.name}`).join(', '))})">${icon('restart')}</button>` : ''}
            ${lan ? `<button class="btn sm icon ghost" data-copy="${esc(lanAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          ${lan && lanList.length > 1 ? `<div class="hint" style="margin:6px 0 10px 2px">${esc(lan.name)}${lan.defaultRoute ? '' : ''} · not right? Press ↻ to try the next network, or run <span class="mono">ipconfig</span>.</div>` : ''}
          <div class="addr"><span class="lbl">Public</span><span class="val grow" id="pubIp">${pubIp ? esc(pubAddr) : '<a id="showPub">Show public address</a>'}</span>
            ${pubIp ? `<button class="btn sm icon ghost" data-copy="${esc(pubAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          ${S.playit?.enabled && S.playit.address ? `<div class="addr"><span class="lbl">playit</span><span class="val grow">${esc(S.playit.address)}</span>
            <button class="btn sm icon ghost" data-copy="${esc(S.playit.address)}" title="Copy">${icon('copy')}</button></div>` : ''}
          <p class="hint" style="margin:12px 0 0">People on your Wi-Fi use the LAN address. Friends anywhere else use ${S.playit?.enabled && S.playit.address ? 'the playit address (or the public one once the port is open)' : 'the public one, which only works once the port is open'}.</p>
          <div class="fw" id="fwRow">${firewallRow()}</div>
        </div>
        <div class="pf">${portPanel(port)}</div>
        <div class="pf pl" id="plPanel">${playitPanel()}</div>
      </div>
    </div>

    <div class="card span-4">
      <div class="card-h"><h3>Players</h3><div class="right"><span class="sub">${isRunning() ? `${n} / ${esc(max)}` : ''}</span></div></div>
      ${isRunning() && n ? `<div class="players">${st.players.map((p) => `
        <div class="player"><img class="head" src="https://mc-heads.net/avatar/${encodeURIComponent(p)}/56" alt=""/><span class="name">${esc(p)}</span></div>`).join('')}</div>`
        : `<div class="empty">${isRunning() ? 'Nobody online right now' : 'Start the server to see who’s online'}</div>`}
    </div>

    <div class="card span-8">
      <div class="card-h"><h3>Recent activity</h3><div class="right"><button class="btn sm ghost" id="openConsole">Open console ${icon('arrowRight')}</button></div></div>
      <div class="mini-log" id="miniLog"></div>
    </div>

    <div class="card span-4">
      <div class="card-h"><h3>Server</h3></div>
      <div class="kv">
        <div>Memory</div><div>${fmtMB(S.config.ramMaxMB)} max</div>
        <div>Java</div><div>${S.config.javaPath ? esc(javaLabel(S.config.javaPath)) : '<span style="color:var(--warn)">Not set</span>'}</div>
        <div>Last backup</div><div>${timeAgo(lastBackup)}${S.config.backups.auto ? ' <span class="faint">· auto on</span>' : ''}</div>
        <div>Auto-restart</div><div>${S.config.autoRestart ? 'On crash' : 'Off'}</div>
      </div>
      <div class="row" style="margin-top:16px"><button class="btn sm" id="dashBackup">${icon('archive')} Back up now</button></div>
    </div>

    <div class="card span-8 pc-only">
      <div class="card-h"><h3>Folders</h3></div>
      <div class="folders">
        <button class="folder-btn" data-open="">${icon('folder')} Server</button>
        ${addonDir ? `<button class="folder-btn" data-open="${addonDir}">${icon('folder')} ${addonDir[0].toUpperCase() + addonDir.slice(1)}</button>` : ''}
        ${addonDir === 'mods' ? `<button class="folder-btn" data-open="config">${icon('folder')} Config</button>` : ''}
        <button class="folder-btn" data-open="logs">${icon('folder')} Logs</button>
        <button class="folder-btn" data-open="crash-reports">${icon('folder')} Crash reports</button>
      </div>
    </div>
  </div>`;
  wireControls($('.hero', view));
  $$('[data-copy]', view).forEach((b) => (b.onclick = () => copy(b.dataset.copy)));
  $$('[data-open]', view).forEach((b) => (b.onclick = () => attempt(() => call('shell:open', b.dataset.open))));
  const pub = $('#showPub');
  if (pub) pub.onclick = async () => {
    pub.textContent = 'Looking up…';
    const ip = await attempt(() => call('net:publicIp'));
    if (ip) { S.publicIp = ip; renderPage(); } else pub.textContent = 'Show public address';
  };
  $('#openConsole').onclick = () => go('console');
  $('#dashBackup').onclick = (e) => doBackup(e.currentTarget);
  wirePortPanel(view);
  wireFirewall(view);
  wirePlayit(view);
  if (S.firewall === null && S.info.platform === 'win32') refreshFirewall();
  const next = $('#lanNext');
  if (next) next.onclick = async () => {
    // Step through the addresses in a fixed order so every one can be reached.
    const list = S.info.localIPs;
    const stable = list.map((x) => x.address).sort();
    const nextAddr = stable[(stable.indexOf(list[0].address) + 1) % stable.length];
    const r = await attempt(() => call('net:setLan', nextAddr));
    if (r) { S.info.localIPs = r; renderPage(); toast(`Now showing ${r[0].address} (${r[0].name})`, 'ok', 2500); }
  };
  renderMiniLog();
  refreshLan();
}

// The PC's address can change (router restarts, Wi-Fi vs cable), so re-check whenever the dashboard shows.
let lanCheckAt = 0;
async function refreshLan() {
  if (Date.now() - lanCheckAt < 15000) return;
  lanCheckAt = Date.now();
  const list = await call('net:lan').catch(() => null);
  if (!list) return;
  const before = (S.info.localIPs || []).map((x) => x.address).join();
  S.info.localIPs = list;
  if (list.map((x) => x.address).join() !== before && S.page === 'dashboard') renderPage();
}

// ---------------------------------------------------------------- port forwarding panel
function portPanel(port) {
  const p = S.port || { state: 'off' };
  const enabled = S.config.portForward?.enabled !== false;
  let status;
  if (!enabled) {
    status = `<div class="pf-status"><span class="dot"></span><span>Off. You'll need to forward port ${esc(port)} in your router yourself.</span></div>`;
  } else if (p.state === 'opening') {
    status = `<div class="pf-status"><span class="spinner"></span><span>Asking your router to open port ${esc(p.port || port)}…</span></div>`;
  } else if (p.state === 'closing') {
    status = `<div class="pf-status"><span class="spinner"></span><span>Closing the port…</span></div>`;
  } else if (p.state === 'open') {
    status = `<div class="pf-status ok"><span class="dot running"></span><span>Port ${esc(p.port)} is open${p.router ? ` on <b>${esc(p.router)}</b>` : ''}</span></div>
      ${p.cgnat ? `<div class="pf-note warn">${icon('alert')}<span>Your router's internet address is <span class="mono">${esc(p.externalIp)}</span>, which is shared with other customers (CGNAT). Port forwarding can't reach you through that, so friends outside your Wi-Fi won't be able to join. A tunnel like playit.gg gets around it.</span></div>` : ''}`;
  } else if (p.state === 'failed') {
    status = `<div class="pf-status err"><span class="dot crashed"></span><span>Couldn't open the port</span></div>
      <div class="pf-note err">${icon('alert')}<span>${esc(p.error)} You can still forward port ${esc(port)} (TCP) to <span class="mono">${esc((S.info.localIPs || [])[0]?.address || 'this PC')}</span> in your router's settings.</span></div>
      <button class="btn sm" id="pfRetry" style="margin-top:8px">${icon('restart')} Try again</button>`;
  } else {
    status = `<div class="pf-status"><span class="dot"></span><span>Opens automatically when the server starts, and closes when it stops.</span></div>`;
  }
  const c = S.portCheck;
  let check = '';
  if (c?.pending) check = `<div class="pf-check"><span class="spinner"></span> Checking from the internet…</div>`;
  else if (c?.result) {
    const r = c.result;
    const addr = `${r.ip}${r.port === 25565 ? '' : ':' + r.port}`;
    if (r.reachable) {
      check = `<div class="pf-check ok">${icon('check')}<span>Friends can join at <b class="mono sel">${esc(addr)}</b></span></div>`;
    } else {
      const why = r.cgnat ? 'Your internet provider shares your IP (CGNAT), so the port can\'t be reached. Try a tunnel like playit.gg.'
        : r.doubleNat ? `Your router reports a different internet address (${esc(r.routerIp)}) than the one the internet sees. There may be a second router or a VPN in the way.`
        : r.forwarding !== 'open' ? `Port ${r.port} isn't forwarded yet.`
        : 'The port is open on the router, so something else is blocking it. Most often it\'s Windows Firewall: allow Java on Private networks (Windows Security → Firewall → Allow an app). Some providers also block incoming connections.';
      check = `<div class="pf-check err">${icon('x')}<span><b>Not reachable from the internet.</b> ${why}${r.cached ? ` <span class="faint">(This answer may be up to a minute old. Check again shortly.)</span>` : ''}</span></div>`;
    }
  } else if (c?.error) check = `<div class="pf-check err">${icon('alert')}<span>${esc(c.error)}</span></div>`;
  return `
    <label class="row pf-toggle"><span class="switch"><input type="checkbox" id="pfToggle" ${enabled ? 'checked' : ''}/><span></span></span>
      <span><b>Open port automatically</b><span class="hint" style="display:block">Uses UPnP on your router</span></span></label>
    ${status}
    <div class="row" style="margin-top:12px"><button class="btn sm" id="pfCheck" ${isRunning() && !c?.pending ? '' : 'disabled'} title="${isRunning() ? '' : 'Start the server first'}">${icon('globe')} Check from internet</button></div>
    ${check}`;
}

function rerenderPortPanel() {
  const el = $('.pf');
  if (!el) return;
  const port = serverPort();
  el.innerHTML = portPanel(port);
  wirePortPanel(el.closest('.card'));
}

function wirePortPanel(root) {
  const t = $('#pfToggle', root);
  if (!t) return;
  t.onchange = async () => {
    const r = await attempt(() => call('net:portForward', t.checked));
    S.config = await call('config:get');
    if (r) S.port = r;
    rerenderPortPanel();
  };
  const retry = $('#pfRetry', root);
  if (retry) retry.onclick = async () => {
    S.port = { ...S.port, state: 'opening' };
    rerenderPortPanel();
    await attempt(() => call('net:portRetry'));
  };
  const chk = $('#pfCheck', root);
  if (chk) chk.onclick = async () => {
    S.portCheck = { pending: true };
    rerenderPortPanel();
    try {
      const result = await call('net:checkPort');
      S.portCheck = { result };
      if (result.ip) S.publicIp = result.ip;
    } catch (e) {
      S.portCheck = { error: e.message };
    }
    if (S.page === 'dashboard') renderPage();
  };
}

const javaCache = {};
function javaLabel(p) {
  const j = javaCache[p];
  return j ? `Java ${j.major} (${j.vendor})` : p.split(/[\\/]/).slice(-3, -2)[0] || p;
}

function lineHTML(l, withTs) {
  return `<div class="l ${l.level}">${withTs ? `<span class="ts">${fmtTime(l.t)}</span>` : ''}${esc(l.text)}</div>`;
}
function renderMiniLog() {
  const el = $('#miniLog');
  if (!el) return;
  const lines = LOG.slice(-11);
  el.innerHTML = lines.length ? lines.map((l) => lineHTML(l, false)).join('') : '<span class="faint">Nothing yet. Start the server and its output shows here.</span>';
}

// ---------------------------------------------------------------- console
const LOG = [];
let logEl = null;

function makeLineNode(l) {
  const d = document.createElement('div');
  d.className = `l ${l.level}`;
  const ts = document.createElement('span');
  ts.className = 'ts';
  ts.textContent = fmtTime(l.t);
  d.append(ts, document.createTextNode(l.text));
  if (S.filter && !l.text.toLowerCase().includes(S.filter)) d.style.display = 'none';
  return d;
}

function appendLine(l) {
  LOG.push(l);
  if (LOG.length > 3000) LOG.splice(0, LOG.length - 3000);
  if (logEl) {
    logEl.appendChild(makeLineNode(l));
    while (logEl.childElementCount > 3000) logEl.firstElementChild.remove();
    if (S.autoscroll && logEl.isConnected) logEl.scrollTop = logEl.scrollHeight;
  }
  if (S.page === 'dashboard') renderMiniLog();
}

function renderConsole(view) {
  view.className = 'view flush';
  view.innerHTML = `
  <div class="console-wrap">
    <div class="console-tools">
      <div style="position:relative;width:260px"><input class="input" id="logFilter" placeholder="Filter log…" value="${esc(S.filter)}" style="padding-left:32px;height:32px"/>
        <span style="position:absolute;left:10px;top:8px;width:16px;height:16px;color:var(--faint)">${icon('search')}</span></div>
      <label class="row small muted" style="gap:8px;margin-left:8px;cursor:pointer"><span class="switch"><input type="checkbox" id="autoscroll" ${S.autoscroll ? 'checked' : ''}/><span></span></span>Auto-scroll</label>
      <div style="margin-left:auto" class="row">
        <button class="btn sm ghost" id="copyLog">${icon('copy')} Copy</button>
        <button class="btn sm ghost" id="clearLog">${icon('trash')} Clear</button>
      </div>
    </div>
    <div class="log" id="log"></div>
    <div class="console-input">
      <div class="prompt"><span>/</span><input class="input" id="cmd" placeholder="${isRunning() || S.status.state === 'starting' ? 'Type a command, e.g. say Hello, time set day, gamemode creative Steve' : 'Start the server to send commands'}" autocomplete="off" spellcheck="false"/></div>
      <button class="btn primary" id="sendCmd" style="height:38px">${icon('send')} Send</button>
    </div>
  </div>`;
  logEl = $('#log');
  const frag = document.createDocumentFragment();
  LOG.forEach((l) => frag.appendChild(makeLineNode(l)));
  logEl.appendChild(frag);
  logEl.scrollTop = logEl.scrollHeight;
  logEl.onscroll = () => {
    const atBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 30;
    if (!atBottom && S.autoscroll) { S.autoscroll = false; $('#autoscroll').checked = false; }
    else if (atBottom && !S.autoscroll) { S.autoscroll = true; $('#autoscroll').checked = true; }
  };
  $('#autoscroll').onchange = (e) => { S.autoscroll = e.target.checked; if (S.autoscroll) logEl.scrollTop = logEl.scrollHeight; };
  $('#logFilter').oninput = (e) => {
    S.filter = e.target.value.trim().toLowerCase();
    [...logEl.children].forEach((d, idx) => { d.style.display = !S.filter || LOG[idx]?.text.toLowerCase().includes(S.filter) ? '' : 'none'; });
  };
  $('#copyLog').onclick = () => copy(LOG.map((l) => l.text).join('\n'), 'Log copied');
  $('#clearLog').onclick = () => { LOG.length = 0; logEl.innerHTML = ''; call('server:clearLog'); };
  const input = $('#cmd');
  const sendIt = async () => {
    const v = input.value.trim();
    if (!v) return;
    try {
      await call('server:send', v);
    } catch (e) {
      return toast(e.message, 'err');
    }
    {
      S.history.unshift(v);
      S.history = S.history.slice(0, 50);
      S.histIdx = -1;
      input.value = '';
      S.autoscroll = true;
      $('#autoscroll').checked = true;
    }
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') sendIt();
    else if (e.key === 'ArrowUp' && S.history.length) {
      S.histIdx = Math.min(S.history.length - 1, S.histIdx + 1);
      input.value = S.history[S.histIdx];
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      S.histIdx = Math.max(-1, S.histIdx - 1);
      input.value = S.histIdx >= 0 ? S.history[S.histIdx] : '';
      e.preventDefault();
    }
  };
  $('#sendCmd').onclick = sendIt;
  input.focus();
}

// ---------------------------------------------------------------- players
async function renderPlayers(view) {
  if (!installed()) return renderNeedsSetup(view);
  view.innerHTML = '<div class="empty"><span class="spinner"></span></div>';
  const [lists, p] = await Promise.all([attempt(() => call('players:lists')), attempt(() => call('props:get'))]);
  if (S.page !== 'players' || !lists) return;
  S.props = p || S.props;
  const wlOn = S.props?.values?.['white-list'] === 'true';
  const online = S.status.players || [];
  const offlineNote = isRunning() ? '' : `<div class="banner info">${icon('info')}<div>The server is offline, so changes here are written straight to the files and apply next time it starts.</div></div>`;
  const head = (n) => `<img class="head" src="https://mc-heads.net/avatar/${encodeURIComponent(n)}/56" alt=""/>`;
  const listCard = (title, kind, items, removeAct, removeLabel, addAct, extra = '') => `
    <div class="card span-6">
      <div class="card-h"><h3>${title}</h3><span class="sub">${items.length}</span><div class="right">${extra}</div></div>
      <div class="row" style="margin-bottom:12px"><input class="input" placeholder="Username" data-add-input="${kind}" maxlength="16"/>
        <button class="btn" data-add="${kind}" data-action="${addAct}">${icon('plus')} Add</button></div>
      <div class="players">${items.length ? items.map((e) => `
        <div class="player">${head(e.name)}<span class="name">${esc(e.name)}</span>${e.reason ? `<span class="faint small" style="margin-left:6px">${esc(e.reason)}</span>` : ''}
          <div class="acts"><button class="btn sm danger" data-pact="${removeAct}" data-name="${esc(e.name)}">${removeLabel}</button></div></div>`).join('')
        : '<div class="empty">Empty</div>'}</div>
    </div>`;

  view.innerHTML = `${offlineNote}
  <div class="grid dash">
    <div class="card span-12">
      <div class="card-h"><h3>Online now</h3><span class="sub">${isRunning() ? online.length : 'server offline'}</span></div>
      ${online.length ? `<div class="players">${online.map((n) => `
        <div class="player">${head(n)}<span class="name">${esc(n)}</span>
          <div class="acts">
            <button class="btn sm" data-pact="op" data-name="${esc(n)}">${icon('shield')} Op</button>
            <button class="btn sm" data-pact="kick" data-name="${esc(n)}">${icon('kick')} Kick</button>
            <button class="btn sm danger" data-pact="ban" data-name="${esc(n)}">${icon('ban')} Ban</button>
          </div></div>`).join('')}</div>`
        : `<div class="empty">${isRunning() ? 'Nobody online right now' : 'Start the server to see who’s online'}</div>`}
    </div>
    ${listCard('Whitelist', 'wl', lists.whitelist, 'whitelist-remove', 'Remove', 'whitelist-add',
      `<label class="row small muted" style="gap:8px;cursor:pointer">${wlOn ? 'On' : 'Off'}<span class="switch"><input type="checkbox" id="wlToggle" ${wlOn ? 'checked' : ''}/><span></span></span></label>`)}
    ${listCard('Operators', 'ops', lists.ops, 'deop', 'Remove', 'op')}
    ${listCard('Banned', 'bans', lists.bans, 'pardon', 'Unban', 'ban')}
  </div>`;

  const doAct = async (action, name, btn) => {
    if (action === 'ban') {
      const ok = await confirmBox({ title: `Ban ${name}?`, body: `${esc(name)} won't be able to join until you unban them.`, ok: 'Ban', danger: true });
      if (!ok) return;
    }
    const r = await attempt(() => call('players:act', { action, name }), btn);
    if (r) { toast('Done', 'ok', 1500); renderPlayers(view); }
  };
  $$('[data-pact]', view).forEach((b) => (b.onclick = () => doAct(b.dataset.pact, b.dataset.name, b)));
  $$('[data-add]', view).forEach((b) => {
    const input = $(`[data-add-input="${b.dataset.add}"]`, view);
    const go2 = () => input.value.trim() && doAct(b.dataset.action, input.value.trim(), b);
    b.onclick = go2;
    input.onkeydown = (e) => {
      // Block body on purpose: an on* handler that returns false cancels the key press.
      if (e.key === 'Enter') go2();
    };
  });
  $('#wlToggle').onchange = async (e) => {
    const on = e.target.checked;
    await attempt(async () => {
      S.props = await call('props:set', { 'white-list': String(on) });
      if (isRunning()) await call('server:send', `whitelist ${on ? 'on' : 'off'}`);
    });
    renderPlayers(view);
  };
}

function renderNeedsSetup(view) {
  view.innerHTML = `<div class="empty" style="padding:60px">Set up a server first. <a id="needSetup">Open setup</a></div>`;
  $('#needSetup').onclick = () => openWizard('new');
}

// ---------------------------------------------------------------- settings
const PROP_FIELDS = [
  { key: 'motd', label: 'Server name (MOTD)', type: 'text', full: true, hint: 'Shown under the server in the multiplayer list.' },
  { key: 'max-players', label: 'Max players', type: 'number', min: 1, max: 1000 },
  { key: 'server-port', label: 'Port', type: 'number', min: 1, max: 65535, hint: 'Default 25565.' },
  { key: 'gamemode', label: 'Game mode', type: 'select', options: ['survival', 'creative', 'adventure', 'spectator'] },
  { key: 'difficulty', label: 'Difficulty', type: 'select', options: ['peaceful', 'easy', 'normal', 'hard'] },
  { key: 'view-distance', label: 'View distance (chunks)', type: 'number', min: 2, max: 32, def: '10', hint: 'Lower = less lag. 8–12 is a good range.' },
  { key: 'simulation-distance', label: 'Simulation distance (chunks)', type: 'number', min: 2, max: 32, def: '10' },
  { key: 'spawn-protection', label: 'Spawn protection radius', type: 'number', min: 0, max: 100, def: '16', hint: '0 lets everyone build at spawn.' },
  { key: 'level-name', label: 'World folder name', type: 'text' },
  { key: 'level-seed', label: 'World seed', type: 'text', hint: 'Only used when a new world is created.' },
];
const PROP_TOGGLES = [
  { key: 'pvp', label: 'PvP', desc: 'Players can hurt each other' },
  { key: 'white-list', label: 'Whitelist', desc: 'Only listed players can join' },
  { key: 'online-mode', label: 'Online mode', desc: 'Check accounts with Mojang. Keep on unless you know why.' },
  { key: 'hardcore', label: 'Hardcore', desc: 'One life. Death means spectator mode' },
  { key: 'allow-flight', label: 'Allow flight', desc: 'Stops kicks for flying (needed by some mods)' },
  { key: 'enable-command-block', label: 'Command blocks', desc: 'Let command blocks run' },
];

async function renderSettings(view) {
  if (!installed()) return renderNeedsSetup(view);
  view.innerHTML = `<div class="tabs">
      <button class="tab ${S.settingsTab === 'server' ? 'active' : ''}" data-tab="server">Server properties</button>
      <button class="tab ${S.settingsTab === 'launcher' ? 'active' : ''}" data-tab="launcher">Launcher</button>
      <button class="tab ${S.settingsTab === 'background' ? 'active' : ''}" data-tab="background">Background & restarts</button>
      <button class="tab ${S.settingsTab === 'discord' ? 'active' : ''}" data-tab="discord">Discord</button>
      <button class="tab ${S.settingsTab === 'remote' ? 'active' : ''}" data-tab="remote">Remote access</button>
    </div><div id="settingsBody"></div>`;
  $$('[data-tab]', view).forEach((b) => (b.onclick = () => { S.settingsTab = b.dataset.tab; renderSettings(view); }));
  const body = $('#settingsBody');
  if (S.settingsTab === 'server') renderPropsTab(body);
  else if (S.settingsTab === 'background') renderBackgroundTab(body);
  else if (S.settingsTab === 'discord') renderDiscordTab(body);
  else if (S.settingsTab === 'remote') renderRemoteTab(body);
  else renderLauncherTab(body);
}

async function renderPropsTab(body) {
  const p = await attempt(() => call('props:get'));
  if (!p || !body.isConnected) return;
  S.props = p;
  const v = p.values;
  const edits = {};
  const field = (f) => {
    const val = v[f.key] ?? '';
    let input;
    if (f.type === 'select') {
      input = `<select class="input" data-prop="${f.key}">${f.options.map((o) => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}${val && !f.options.includes(val) ? `<option selected>${esc(val)}</option>` : ''}</select>`;
    } else {
      input = `<input class="input" data-prop="${f.key}" type="${f.type}" ${f.min !== undefined ? `min="${f.min}" max="${f.max}"` : ''} value="${esc(val)}" placeholder="${f.key === 'level-seed' ? 'Random' : f.def ? `Default ${f.def}` : ''}"/>`;
    }
    return `<div class="field ${f.full ? 'full' : ''}"><label>${f.label}</label>${input}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
  };
  const toggle = (t) => `
    <label class="toggle-row"><div class="grow"><div class="t">${t.label}</div><div class="d">${t.desc}</div></div>
      <span class="switch"><input type="checkbox" data-prop="${t.key}" data-bool="1" ${(v[t.key] ?? (t.key === 'online-mode' || t.key === 'pvp' ? 'true' : 'false')) === 'true' ? 'checked' : ''}/><span></span></span></label>`;
  const known = new Set([...PROP_FIELDS, ...PROP_TOGGLES].map((f) => f.key));
  const others = Object.keys(v).filter((k) => !known.has(k)).sort();

  body.innerHTML = `
    ${p.exists ? '' : `<div class="banner info">${icon('info')}<div>There's no <b>server.properties</b> yet. Anything you save here is used when the server first starts, and Minecraft fills in the rest.</div></div>`}
    <div class="section-title">General</div>
    <div class="form-grid">${PROP_FIELDS.map(field).join('')}</div>
    <div class="section-title">Rules</div>
    <div class="toggles">${PROP_TOGGLES.map(toggle).join('')}</div>
    ${others.length ? `<div class="section-title">All other properties</div>
      <div class="card" style="padding:8px"><table class="table props-table"><tbody>
        ${others.map((k) => `<tr><td>${esc(k)}</td><td><input class="input" data-prop="${esc(k)}" value="${esc(v[k])}"/></td></tr>`).join('')}
      </tbody></table></div>` : ''}
    <div class="save-bar"><span class="muted small" id="saveState">No changes</span>
      <div style="margin-left:auto" class="row"><button class="btn ghost" id="propsReset">Discard</button><button class="btn primary" id="propsSave" disabled>${icon('check')} Save changes</button></div></div>`;

  const mark = () => {
    const n = Object.keys(edits).length;
    $('#saveState').textContent = n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'No changes';
    $('#propsSave').disabled = !n;
  };
  $$('[data-prop]', body).forEach((el) => {
    const handler = () => {
      const key = el.dataset.prop;
      const val = el.dataset.bool ? String(el.checked) : el.value;
      if (val === (v[key] ?? (el.dataset.bool ? (key === 'online-mode' || key === 'pvp' ? 'true' : 'false') : ''))) delete edits[key];
      else edits[key] = val;
      mark();
    };
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
  });
  $('#propsReset').onclick = () => renderPropsTab(body);
  $('#propsSave').onclick = async (e) => {
    if (edits['online-mode'] === 'false') {
      const ok = await confirmBox({ title: 'Turn off online mode?', body: "Anyone could join using any username, including yours or an operator's. Only do this for LAN play or if you use a proxy.", ok: 'Turn it off', danger: true });
      if (!ok) return;
    }
    const r = await attempt(() => call('props:set', edits), e.currentTarget);
    if (!r) return;
    S.props = r;
    if (isRunning()) {
      toast('Saved. Restart the server for the changes to apply.', 'ok', 6000);
    } else toast('Saved', 'ok', 2000);
    renderPropsTab(body);
  };
}

async function renderLauncherTab(body) {
  const c = S.config;
  const i = installed();
  const total = S.info.totalMemMB;
  const maxRam = Math.max(1024, Math.min(32768, Math.floor((total - 1536) / 512) * 512));
  body.innerHTML = `
    <div class="section-title">Memory</div>
    <div class="card">
      <div class="field"><label>Maximum RAM</label>
        <div class="row"><input type="range" id="ramMax" min="1024" max="${maxRam}" step="512" value="${Math.min(c.ramMaxMB, maxRam)}" class="grow"/><span class="ram-val" id="ramMaxVal">${fmtMB(c.ramMaxMB)}</span></div>
        <div class="hint">This PC has ${fmtMB(Math.round(total / 1024) * 1024)} of RAM. Vanilla and Paper run well on 2–4 GB, modpacks usually want 6–8 GB. Leave some for Windows.</div></div>
      <div class="field" style="margin-top:16px"><label>Starting RAM</label>
        <div class="row"><input type="range" id="ramMin" min="512" max="${maxRam}" step="512" value="${Math.min(c.ramMinMB, c.ramMaxMB)}" class="grow"/><span class="ram-val" id="ramMinVal">${fmtMB(c.ramMinMB)}</span></div></div>
    </div>

    <div class="section-title">Java</div>
    <div class="card"><div id="javaBox"><span class="spinner"></span> <span class="muted">Looking for Java…</span></div></div>

    <div class="section-title">Behaviour</div>
    <div class="toggles">
      <label class="toggle-row"><div class="grow"><div class="t">Restart after a crash</div><div class="d">Brings the server back up automatically (up to 3 times in 10 min)</div></div>
        <span class="switch"><input type="checkbox" id="autoRestart" ${c.autoRestart ? 'checked' : ''}/><span></span></span></label>
      <label class="toggle-row"><div class="grow"><div class="t">Optimised JVM flags</div><div class="d">Aikar's flags. Smoother garbage collection, recommended for Paper</div></div>
        <span class="switch"><input type="checkbox" id="aikar" ${c.aikarFlags ? 'checked' : ''}/><span></span></span></label>
    </div>
    <div class="field" style="margin-top:14px"><label>Extra Java arguments</label>
      <input class="input mono" id="jvmArgs" value="${esc(c.jvmArgs)}" placeholder="e.g. -Dfile.encoding=UTF-8" spellcheck="false"/></div>

    <div class="section-title">Updates</div>
    <div class="card" id="updCard">${updateCard()}</div>

    <div class="section-title">Server installation</div>
    <div class="card">
      <div class="row">${typeTile(i.type)}<div class="grow"><div style="font-weight:620">${esc(serverTitle())}${i.loaderVersion ? ` <span class="muted" style="font-weight:400">· ${esc(i.loaderVersion)}</span>` : ''}</div>
        <div class="mono small faint sel" style="margin-top:4px;word-break:break-all">${esc(c.serverDir)}</div></div></div>
      <div class="row" style="margin-top:14px;flex-wrap:wrap">
        <button class="btn" id="reinstall">${icon('download')} Change version or type</button>
        <button class="btn" id="importOther">${icon('import')} Use a different folder</button>
        <button class="btn ghost pc-only" id="openDir">${icon('folder')} Open folder</button>
      </div>
      <div class="hint" style="margin-top:10px">Changing version keeps your world, settings and player lists. Back up first if you're jumping a big version, since worlds can't be downgraded.</div>
    </div>

    <div class="section-title">Reset</div>
    <div class="reset-list">
      <div class="reset-row"><div class="grow"><div class="t">New world</div>
        <div class="d">Deletes the world so the next start makes a fresh one. Mods, settings and player lists stay.</div></div>
        <button class="btn danger" id="resetWorld">${icon('restart')} Reset world</button></div>
      <div class="reset-row"><div class="grow"><div class="t">Start over</div>
        <div class="d">Clears out the whole server folder and opens setup, so you can pick a server type and version from scratch. Good for a folder that's got messy.</div></div>
        <button class="btn danger" id="resetAll">${icon('trash')} Reset server</button></div>
    </div>
    <div class="hint" style="margin-top:8px">Both back up the world first (it shows up on the Backups page as <b>Before reset</b>). Start over moves the old files into an <span class="mono">old-servers</span> folder instead of deleting them.</div>
    <div class="save-bar"><span class="muted small">Memory, Java and argument changes apply the next time the server starts.</span>
      <div style="margin-left:auto"><button class="btn primary" id="launcherSave">${icon('check')} Save</button></div></div>`;

  const rMax = $('#ramMax'), rMin = $('#ramMin');
  const sync = () => {
    if (+rMin.value > +rMax.value) rMin.value = rMax.value;
    $('#ramMaxVal').textContent = fmtMB(+rMax.value);
    $('#ramMinVal').textContent = fmtMB(+rMin.value);
  };
  rMax.oninput = sync;
  rMin.oninput = sync;
  let javaPath = c.javaPath;
  $('#reinstall').onclick = () => openWizard('new', true);
  $('#importOther').onclick = () => openWizard('import', true);
  $('#openDir').onclick = () => attempt(() => call('shell:open', ''));
  $('#resetWorld').onclick = (e) => resetWorldFlow(e.currentTarget);
  $('#resetAll').onclick = (e) => resetServerFlow(e.currentTarget);
  wireUpdateButtons(body);
  $('#launcherSave').onclick = async (e) => {
    const r = await attempt(() => call('config:set', {
      ramMaxMB: +rMax.value, ramMinMB: +rMin.value, javaPath, autoRestart: $('#autoRestart').checked,
      aikarFlags: $('#aikar').checked, jvmArgs: $('#jvmArgs').value.trim(),
    }), e.currentTarget);
    if (r) { S.config = r; toast(isStopped() ? 'Saved' : 'Saved. Restart the server to use the new settings.', 'ok', 3500); renderServerCard(); }
  };

  const req = await call('versions:java', i.mcVersion).catch(() => null);
  const runtimes = await attempt(() => call('java:detect')) || [];
  runtimes.forEach((r) => (javaCache[r.path] = r));
  if (!$('#javaBox')) return;
  const draw = () => {
    const box = $('#javaBox');
    const current = runtimes.find((r) => r.path === javaPath);
    const fitsAny = runtimes.some((r) => javaFits(r, req));
    box.innerHTML = `
      ${req ? `<div class="hint" style="margin-bottom:12px">Minecraft ${esc(i.mcVersion)} needs <b style="color:var(--text)">Java ${req}</b>${req >= 16 ? ' or newer' : ''}.</div>` : ''}
      <div class="java-list">${runtimes.map((r) => `
        <div class="java-opt ${r.path === javaPath ? 'sel' : ''}" data-java="${esc(r.path)}"><div class="radio"></div>
          <div class="grow"><div><b>Java ${r.major}</b> <span class="muted">· ${esc(r.vendor)} ${esc(r.version)}${r.managed ? ' · installed by Spawnpoint' : ''}</span></div><div class="jp">${esc(r.path)}</div></div>
          ${javaFits(r, req) ? '' : `<span class="bad">${icon('alert', 'style="width:13px;height:13px;vertical-align:-2px"')} Wrong version</span>`}</div>`).join('')}
        ${javaPath && !current ? `<div class="java-opt sel"><div class="radio"></div><div class="grow"><div class="jp">${esc(javaPath)}</div></div></div>` : ''}
        ${!runtimes.length && !javaPath ? '<div class="empty">No Java found on this PC.</div>' : ''}
      </div>
      <div class="row" style="margin-top:12px">
        ${req && !fitsAny ? `<button class="btn primary" id="dlJava">${icon('download')} Download Java ${req}</button>` : req ? `<button class="btn" id="dlJava">${icon('download')} Download Java ${req}</button>` : ''}
        <button class="btn ghost pc-only" id="browseJava">${icon('folder')} Browse for java.exe</button></div>`;
    $$('[data-java]', box).forEach((el) => (el.onclick = () => { javaPath = el.dataset.java; draw(); }));
    $('#browseJava').onclick = async () => {
      const j = await attempt(() => call('dialog:java'));
      if (j) { javaCache[j.path] = j; if (!runtimes.find((r) => r.path === j.path)) runtimes.push(j); javaPath = j.path; draw(); }
    };
    const dl = $('#dlJava');
    if (dl) dl.onclick = async () => {
      const j = await attempt(() => call('java:install', req), dl);
      if (j) { javaCache[j.path] = j; runtimes.unshift(j); javaPath = j.path; draw(); toast(`Java ${req} installed. Press Save to use it.`, 'ok'); }
    };
  };
  draw();
}

// ---------------------------------------------------------------- reset
async function resetWorldFlow(btn) {
  if (!isStopped()) return toast('Stop the server before resetting it', 'err');
  const p = await attempt(() => call('props:get'));
  if (!p) return;
  const level = p.values['level-name'] || 'world';
  const seed = (p.values['level-seed'] || '').trim();
  const r = await confirmBox({
    title: 'Reset the world?',
    body: `The world <b class="mono">${esc(level)}</b> will be deleted, and the next start makes a brand new one. Spawnpoint backs it up first, so you can restore it from the Backups page. Mods, settings and player lists stay as they are.`,
    ok: 'Reset world', danger: true,
    checkbox: seed ? `Also clear the world seed (<span class="mono">${esc(seed)}</span>) so the new world is different` : null,
    checked: true,
  });
  if (!(seed ? r.ok : r)) return;
  const res = await attempt(() => call('reset:world', { clearSeed: !!(seed && r.checked) }), btn);
  if (!res) return;
  S.config = await call('config:get');
  S.props = null;
  await refreshProps();
  toast(res.backup ? `World reset. The old one is saved on the Backups page (${fmtBytes(res.backup.size)}).` : 'World reset. A new one is made when the server starts.', 'ok', 6500);
  renderPage();
}

async function resetServerFlow(btn) {
  if (!isStopped()) return toast('Stop the server before resetting it', 'err');
  const oldDir = await attempt(() => call('reset:oldServersDir'));
  if (!oldDir) return;
  const r = await confirmBox({
    title: 'Reset the whole server?',
    body: `Every file in <span class="mono">${esc(S.config.serverDir)}</span> (the server, mods, configs and world) is moved to <span class="mono">${esc(oldDir)}</span>, and setup opens so you can install a server from scratch. The world is also backed up to the Backups page first.`,
    ok: 'Reset server', danger: true,
    checkbox: 'Keep server settings, the whitelist, operators and bans',
    checked: true,
  });
  if (!r.ok) return;
  const res = await attempt(() => call('reset:all', { keepSettings: r.checked }), btn);
  if (!res) return;
  S.config = res.config;
  S.props = null;
  await refreshProps();
  toast(res.movedTo ? `Server reset. The old files are in ${res.movedTo}` : 'Server reset.', 'ok', 8000);
  openWizard('new');
}

// ---------------------------------------------------------------- backups
async function doBackup(btn) {
  const r = await attempt(() => call('backups:create'), btn);
  if (r) {
    toast(`Backup saved (${fmtBytes(r.size)})`, 'ok');
    S.config = await call('config:get');
    if (S.page === 'dashboard') renderPage();
  }
}

async function renderBackups(view) {
  if (!installed()) return renderNeedsSetup(view);
  $('#pageActions').innerHTML = `<button class="btn pc-only" id="openBk">${icon('folder')} Open folder</button><button class="btn primary" id="newBk">${icon('plus')} Back up now</button>`;
  $('#openBk').onclick = () => attempt(() => call('backups:openFolder'));
  $('#newBk').onclick = (e) => doBackup(e.currentTarget);
  const data = await attempt(() => call('backups:list'));
  if (!data || S.page !== 'backups') return;
  const b = S.config.backups;
  view.innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <div class="row" style="gap:18px;flex-wrap:wrap">
        <label class="row" style="gap:12px;cursor:pointer"><span class="switch"><input type="checkbox" id="bkAuto" ${b.auto ? 'checked' : ''}/><span></span></span>
          <div><div style="font-weight:600">Automatic backups</div><div class="hint">Only while the server is running</div></div></label>
        <div class="field" style="width:150px"><label>Every</label><select class="input" id="bkEvery">${[1, 2, 3, 6, 12, 24].map((h) => `<option value="${h}" ${b.intervalHours === h ? 'selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`).join('')}</select></div>
        <div class="field" style="width:150px"><label>Keep newest</label><input class="input" type="number" id="bkKeep" min="1" max="200" value="${b.keep}"/></div>
        <div class="field grow"><label>Backup folder</label><div class="row"><input class="input mono" id="bkDirIn" ${REMOTE ? 'spellcheck="false"' : 'readonly'} value="${esc(data.dir)}"/><button class="btn" id="bkDir">${REMOTE ? 'Save' : 'Change'}</button></div></div>
      </div>
      <div class="hint" style="margin-top:10px">Backups zip your world (overworld, Nether and End). They're safe to take while people are playing. The server pauses saving for a moment.</div>
    </div>
    <div class="card" style="padding:8px 8px 4px">
      ${data.items.length ? `<table class="table"><thead><tr><th>Backup</th><th>Type</th><th>Size</th><th></th></tr></thead><tbody>
        ${data.items.map((x) => `<tr><td><div style="font-weight:560">${fmtDate(x.mtime)}</div><div class="mono small faint">${esc(x.name)}</div></td>
          <td><span class="tag ${x.kind}">${x.kind === 'pre-restore' ? 'Before restore' : x.kind === 'pre-reset' ? 'Before reset' : x.kind === 'auto' ? 'Automatic' : 'Manual'}</span></td>
          <td class="muted">${fmtBytes(x.size)}</td>
          <td class="actions"><button class="btn sm" data-restore="${esc(x.name)}">${icon('undo')} Restore</button>
            <button class="btn sm ghost icon" data-del="${esc(x.name)}" title="Delete">${icon('trash')}</button></td></tr>`).join('')}
      </tbody></table>` : `<div class="empty" style="padding:40px">No backups yet. Press <b>Back up now</b> to make one.</div>`}
    </div>`;
  const save = async (patch) => {
    const r = await attempt(() => call('config:set', { backups: patch }));
    if (r) S.config = r;
  };
  $('#bkAuto').onchange = (e) => save({ auto: e.target.checked }).then(() => toast(e.target.checked ? 'Automatic backups on' : 'Automatic backups off', 'ok', 2000));
  $('#bkEvery').onchange = (e) => save({ intervalHours: +e.target.value });
  $('#bkKeep').onchange = (e) => save({ keep: Math.max(1, +e.target.value || 10) });
  $('#bkDir').onclick = async () => {
    const d = REMOTE ? $('#bkDirIn').value.trim() : await attempt(() => call('dialog:folder', { title: 'Choose where backups go', defaultPath: data.dir }));
    if (d) { await save({ dir: d }); renderBackups(view); }
  };
  $$('[data-restore]', view).forEach((btn) => (btn.onclick = async () => {
    if (!isStopped()) return toast('Stop the server before restoring a backup', 'err');
    const ok = await confirmBox({
      title: 'Restore this backup?',
      body: `Your current world will be replaced with the one from <b>${esc(fmtDate(data.items.find((x) => x.name === btn.dataset.restore).mtime))}</b>. Spawnpoint backs up the current world first, so you can undo this.`,
      ok: 'Restore', danger: true,
    });
    if (!ok) return;
    const r = await attempt(() => call('backups:restore', btn.dataset.restore), btn);
    if (r !== undefined) toast('World restored', 'ok');
  }));
  $$('[data-del]', view).forEach((btn) => (btn.onclick = async () => {
    const ok = await confirmBox({ title: 'Delete backup?', body: `${esc(btn.dataset.del)} will be deleted permanently.`, ok: 'Delete', danger: true });
    if (ok) attempt(() => call('backups:delete', btn.dataset.del));
  }));
}

// ---------------------------------------------------------------- wizard
const W = {};
let wizToken = 0;

function openWizard(mode, fromSettings = false) {
  if (!isStopped() && fromSettings) return toast('Stop the server first', 'err');
  const c = S.config;
  Object.assign(W, {
    mode, step: 1, cancellable: !!installed(),
    type: mode === 'new' ? (installed()?.type || null) : null,
    snapshots: false, versions: null, versionsErr: null, mc: null, loaders: null, loader: null,
    dir: c.serverDir || S.info.defaultServerDir, javaReq: null, runtimes: null, javaPath: c.javaPath,
    ramMax: c.ramMaxMB, eula: c.eulaAccepted, log: [], installing: false, done: false, error: null,
    inspect: null, launchArgs: null, importType: null, importMc: '',
    _loading: false, _detecting: false, ramTouched: false, javaManual: false,
  });
  if (mode === 'import') W.dir = null;
  $('#wizard').classList.remove('hidden');
  renderWizard();
}
function closeWizard() {
  $('#wizard').classList.add('hidden');
  $('#wizard').innerHTML = '';
  renderAll();
}

function wizSteps() {
  return W.mode === 'new' ? ['Server type', 'Version', 'Folder & Java', 'Install'] : ['Folder', 'Java & memory', 'Finish'];
}

function renderWizard() {
  const steps = wizSteps();
  const el = $('#wizard');
  el.innerHTML = `
    <div class="wiz-top drag">
      <img src="logo.svg" style="width:26px;height:26px" alt=""/><b>${W.mode === 'new' ? (W.cancellable ? 'Change server' : 'New server') : 'Use an existing server'}</b>
      <div class="steps">${steps.map((s, i) => `<div class="step-pill ${i + 1 === W.step ? 'on' : i + 1 < W.step ? 'done' : ''}"><b>${i + 1 < W.step ? '✓' : i + 1}</b>${s}</div>`).join('')}</div>
      ${W.cancellable && !W.installing ? '<button class="btn ghost sm" id="wizCancel" style="margin-left:auto">Cancel</button>' : ''}
    </div>
    <div class="wiz-body"><div class="wiz-inner" id="wizInner"></div></div>`;
  if ($('#wizCancel')) $('#wizCancel').onclick = closeWizard;
  const inner = $('#wizInner');
  if (W.mode === 'new') [wizType, wizVersion, wizSetup, wizInstall][W.step - 1](inner);
  else [wizImportFolder, wizSetup, wizImportFinish][W.step - 1](inner);
}

function wizFooter(inner, { back = true, next = 'Continue', nextOk = true, onNext, extraLeft = '' }) {
  const f = document.createElement('div');
  f.className = 'wiz-foot';
  f.innerHTML = `${back && W.step > 1 ? `<button class="btn ghost" id="wizBack">${icon('arrowLeft')} Back</button>` : ''}${extraLeft}
    <div class="right">${next ? `<button class="btn primary lg" id="wizNext" ${nextOk ? '' : 'disabled'}>${next} ${icon('arrowRight')}</button>` : ''}</div>`;
  inner.appendChild(f);
  if ($('#wizBack')) $('#wizBack').onclick = () => { W.step--; renderWizard(); };
  if ($('#wizNext')) $('#wizNext').onclick = onNext || (() => { W.step++; renderWizard(); });
}

function wizType(inner) {
  inner.innerHTML = `
    <h2 class="wiz-h">What kind of server?</h2>
    <p class="wiz-p">Pick how you want to play. You can change this later and your world is kept.</p>
    <div class="types">${Object.entries(TYPES).map(([k, t]) => `
      <button class="type-card ${W.type === k ? 'sel' : ''}" data-type="${k}">${typeTile(k)}<div><h4>${t.name}</h4><p>${t.desc}</p></div></button>`).join('')}
    </div>
    ${W.cancellable ? '' : `<p class="hint" style="margin-top:22px">Already have a server folder (for example from Crafty or another launcher)? <a id="toImport">Use an existing folder instead</a></p>`}`;
  $$('[data-type]', inner).forEach((b) => (b.onclick = () => {
    if (W.type !== b.dataset.type) Object.assign(W, { type: b.dataset.type, versions: null, mc: null, loaders: null, loader: null, snapshots: false });
    W.step = 2;
    renderWizard();
  }));
  if ($('#toImport')) $('#toImport').onclick = () => openWizard('import');
  wizFooter(inner, { back: false, next: W.type ? 'Continue' : null, nextOk: !!W.type });
}

async function loadVersions() {
  const tok = ++wizToken;
  W.versions = null;
  W.versionsErr = null;
  renderWizard();
  try {
    const list = await call('versions:list', W.type, { snapshots: W.snapshots });
    if (tok !== wizToken) return;
    W.versions = list;
    const prev = installed()?.type === W.type ? installed()?.mcVersion : null;
    if (!W.mc || !list.find((v) => v.id === W.mc)) W.mc = (list.find((v) => v.id === prev) || list[0])?.id || null;
    await loadLoaders(tok);
  } catch (e) {
    if (tok !== wizToken) return;
    W.versionsErr = e.message;
    renderWizard();
  }
}

async function loadLoaders(tok = ++wizToken) {
  W.loaders = null;
  W.javaReq = null;
  renderWizard();
  try {
    const [loaders, req] = await Promise.all([
      ['fabric', 'forge', 'neoforge'].includes(W.type) && W.mc ? call('versions:loaders', W.type, W.mc) : Promise.resolve([]),
      W.mc ? call('versions:java', W.mc).catch(() => null) : Promise.resolve(null),
    ]);
    if (tok !== wizToken) return;
    W.loaders = loaders;
    W.loader = loaders[0]?.id || null;
    W.javaReq = req;
  } catch (e) {
    if (tok !== wizToken) return;
    W.versionsErr = e.message;
  }
  renderWizard();
}

function wizVersion(inner) {
  const t = TYPES[W.type];
  if (!W.versions && !W.versionsErr && wizToken >= 0 && !W._loading) {
    W._loading = true;
    loadVersions().finally(() => (W._loading = false));
  }
  const needsLoader = ['fabric', 'forge', 'neoforge'].includes(W.type);
  const loaderName = W.type === 'fabric' ? 'Fabric loader' : W.type === 'forge' ? 'Forge version' : 'NeoForge version';
  inner.innerHTML = `
    <h2 class="wiz-h">${typeTile(W.type, '', 'display:inline-grid;width:36px;height:36px;vertical-align:-8px;margin-right:10px;border-radius:10px')}${t.name}: pick a version</h2>
    <p class="wiz-p">Choose the same Minecraft version your friends play on${needsLoader ? ' and that your mods are made for' : W.type === 'paper' ? ' and that your plugins support' : ''}.</p>
    ${W.versionsErr ? `<div class="banner err">${icon('alert')}<div>Couldn't load versions: ${esc(W.versionsErr)}<br/><a id="retryV">Try again</a></div></div>` : ''}
    <div class="card">
      <div class="form-grid">
        <div class="field"><label>Minecraft version</label>
          ${W.versions ? `<select class="input" id="mcSel">${W.versions.map((v) => `<option value="${esc(v.id)}" ${v.id === W.mc ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>`
            : `<div class="input" style="display:flex;align-items:center;gap:8px"><span class="spinner"></span><span class="muted">Loading…</span></div>`}
          ${t.snapshots ? `<label class="row small muted" style="gap:8px;margin-top:4px;cursor:pointer"><span class="switch"><input type="checkbox" id="snap" ${W.snapshots ? 'checked' : ''}/><span></span></span>Show snapshots</label>` : ''}
        </div>
        ${needsLoader ? `<div class="field"><label>${loaderName}</label>
          ${W.loaders ? (W.loaders.length ? `<select class="input" id="ldSel">${W.loaders.map((l) => `<option value="${esc(l.id)}" ${l.id === W.loader ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}</select>`
            : `<div class="input muted" style="display:flex;align-items:center">None available for this version</div>`)
            : `<div class="input" style="display:flex;align-items:center;gap:8px"><span class="spinner"></span><span class="muted">Loading…</span></div>`}
          <div class="hint">${W.type === 'forge' ? 'Recommended is the safest pick unless your modpack says otherwise.' : 'The newest one is usually right.'}</div></div>` : ''}
      </div>
      ${W.javaReq ? `<div class="hint" style="margin-top:14px">${icon('info', 'style="width:13px;height:13px;vertical-align:-2px"')} Minecraft ${esc(W.mc)} runs on Java ${W.javaReq}.</div>` : ''}
    </div>`;
  if ($('#retryV')) $('#retryV').onclick = () => loadVersions();
  if ($('#mcSel')) $('#mcSel').onchange = (e) => { W.mc = e.target.value; loadLoaders(); };
  if ($('#ldSel')) $('#ldSel').onchange = (e) => { W.loader = e.target.value; };
  if ($('#snap')) $('#snap').onchange = (e) => { W.snapshots = e.target.checked; loadVersions(); };
  const ok = W.mc && W.loaders && (!needsLoader || W.loader);
  wizFooter(inner, { nextOk: !!ok });
}

async function detectJava() {
  W.runtimes = null;
  renderWizard();
  const list = (await attempt(() => call('java:detect'))) || [];
  list.forEach((r) => (javaCache[r.path] = r));
  W.runtimes = list;
  const cur = list.find((r) => r.path === W.javaPath);
  if (!cur || !javaFits(cur, W.javaReq)) W.javaPath = pickJava(list, W.javaReq)?.path || null;
  renderWizard();
}

function wizSetup(inner) {
  if (W.runtimes === null && !W._detecting) {
    W._detecting = true;
    W.runtimes = undefined;
    detectJava().finally(() => (W._detecting = false));
  }
  const total = S.info.totalMemMB;
  const maxRam = Math.max(1024, Math.min(32768, Math.floor((total - 1536) / 512) * 512));
  if (!W.ramTouched) {
    const modded = ['forge', 'neoforge', 'fabric'].includes(W.mode === 'new' ? W.type : W.importType);
    W.ramMax = Math.min(maxRam, Math.max(W.ramMax || 0, modded ? 6144 : 4096));
  }
  const req = W.javaReq;
  const rts = W.runtimes || [];
  // If the Minecraft version changed since Java was picked, re-pick (unless the user chose one by hand).
  if (Array.isArray(W.runtimes) && !W.javaManual) {
    const cur = rts.find((r) => r.path === W.javaPath);
    if (!cur || !javaFits(cur, req)) W.javaPath = pickJava(rts, req)?.path || W.javaPath;
  }
  const fitsAny = rts.some((r) => javaFits(r, req));
  const sel = rts.find((r) => r.path === W.javaPath);
  inner.innerHTML = `
    <h2 class="wiz-h">${W.mode === 'new' ? 'Where should it go?' : 'Java and memory'}</h2>
    <p class="wiz-p">${W.mode === 'new' ? 'Pick a folder for the server, and the Java it runs on. Spawnpoint can download the right Java for you.' : 'Choose the Java this server runs on and how much memory it can use.'}</p>
    ${W.mode === 'new' ? `
    <div class="section-title">Server folder</div>
    <div class="row"><input class="input mono" id="dirIn" value="${esc(W.dir)}" spellcheck="false"/><button class="btn pc-only" id="dirBrowse">${icon('folder')} Browse</button></div>
    <div class="hint" style="margin-top:6px" id="dirNote">${W.cancellable && W.dir === S.config.serverDir ? 'Installing into your current server folder. Your world and settings are kept.' : 'A new empty folder is best. An existing world in it is kept.'}</div>` : ''}
    <div class="section-title">Java ${req ? `<span style="text-transform:none;letter-spacing:0;font-weight:500;color:var(--muted)">· needs Java ${req}${req >= 16 ? ' or newer' : ''}</span>` : ''}</div>
    ${W.runtimes === undefined || W.runtimes === null ? `<div class="card"><span class="spinner"></span> <span class="muted">Looking for Java on this PC…</span></div>` : `
      <div class="java-list">${rts.map((r) => `
        <div class="java-opt ${r.path === W.javaPath ? 'sel' : ''}" data-java="${esc(r.path)}"><div class="radio"></div>
          <div class="grow"><div><b>Java ${r.major}</b> <span class="muted">· ${esc(r.vendor)} ${esc(r.version)}</span></div><div class="jp">${esc(r.path)}</div></div>
          ${javaFits(r, req) ? '' : `<span class="bad">Wrong version</span>`}</div>`).join('')}
      </div>
      ${!rts.length ? `<div class="banner warn">${icon('alert')}<div>No Java found on this PC. Download it below (it only takes a minute).</div></div>` : ''}
      ${req && !fitsAny && rts.length ? `<div class="banner warn" style="margin-top:10px">${icon('alert')}<div>None of the Java versions on this PC can run this server. Download Java ${req} below.</div></div>` : ''}
      <div class="row" style="margin-top:12px">
        ${req ? `<button class="btn ${fitsAny ? '' : 'primary'}" id="dlJava">${icon('download')} Download Java ${req}</button>` : ''}
        <button class="btn ghost pc-only" id="browseJava">${icon('folder')} Browse for java.exe</button>
        <button class="btn ghost" id="rescan">${icon('restart')} Scan again</button>
      </div>
      <div class="hint" style="margin-top:6px">${req ? `Downloads are Eclipse Temurin (free, open-source Java), kept inside Spawnpoint so nothing else on your PC changes.` : ''}</div>`}
    <div class="section-title">Memory</div>
    <div class="card">
      <div class="row"><input type="range" id="wRam" min="1024" max="${maxRam}" step="512" value="${W.ramMax}" class="grow"/><span class="ram-val" id="wRamVal">${fmtMB(W.ramMax)}</span></div>
      <div class="hint" style="margin-top:8px">This PC has ${fmtMB(Math.round(total / 1024) * 1024)}. ${['forge', 'neoforge', 'fabric'].includes(W.type || W.importType) ? 'Modded servers usually want 6–8 GB.' : '4 GB is plenty for a few friends.'}</div>
    </div>`;
  if ($('#dirIn')) $('#dirIn').oninput = (e) => (W.dir = e.target.value.trim());
  if ($('#dirBrowse')) $('#dirBrowse').onclick = async () => {
    const d = await attempt(() => call('dialog:folder', { title: 'Choose a server folder', defaultPath: W.dir }));
    if (d) { W.dir = d; renderWizard(); }
  };
  $$('[data-java]', inner).forEach((el) => (el.onclick = () => { W.javaPath = el.dataset.java; W.javaManual = true; renderWizard(); }));
  if ($('#rescan')) $('#rescan').onclick = () => detectJava();
  if ($('#browseJava')) $('#browseJava').onclick = async () => {
    const j = await attempt(() => call('dialog:java'));
    if (j) { javaCache[j.path] = j; if (!W.runtimes.find((r) => r.path === j.path)) W.runtimes.push(j); W.javaPath = j.path; W.javaManual = true; renderWizard(); }
  };
  if ($('#dlJava')) $('#dlJava').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.innerHTML = `<span class="spinner"></span> Downloading Java ${req}…`;
    const j = await attempt(() => call('java:install', req), btn);
    if (j) { javaCache[j.path] = j; W.runtimes = [j, ...W.runtimes.filter((r) => r.path !== j.path)]; W.javaPath = j.path; toast(`Java ${req} is ready`, 'ok'); }
    renderWizard();
  };
  $('#wRam').oninput = (e) => { W.ramMax = +e.target.value; W.ramTouched = true; $('#wRamVal').textContent = fmtMB(W.ramMax); };
  const javaOk = !!W.javaPath && (!sel || javaFits(sel, req) || !req);
  const wrongButChosen = !!W.javaPath && sel && !javaFits(sel, req);
  wizFooter(inner, {
    nextOk: !!W.javaPath && (W.mode === 'import' || !!W.dir),
    extraLeft: wrongButChosen ? `<span class="small" style="color:var(--warn);margin-left:8px">${icon('alert', 'style="width:13px;height:13px;vertical-align:-2px"')} This Java may not work for this version</span>` : '',
  });
  void javaOk;
}

function wizInstall(inner) {
  const t = TYPES[W.type];
  const sel = (W.runtimes || []).find((r) => r.path === W.javaPath) || javaCache[W.javaPath];
  const loaderLabel = (W.loaders || []).find((l) => l.id === W.loader)?.label;
  inner.innerHTML = `
    <h2 class="wiz-h">${W.done ? 'Your server is ready' : W.installing ? 'Installing…' : 'Ready to install'}</h2>
    <p class="wiz-p">${W.done ? 'Start it from the dashboard. The first start takes a bit longer while Minecraft creates the world.' : W.installing ? 'Downloading and setting things up. This can take a few minutes for Forge and NeoForge.' : 'Check everything looks right, then install.'}</p>
    <div class="summary">
      <div>Server</div><div>${esc(t.name)} ${esc(W.mc)}${loaderLabel ? ` <span class="muted">· ${esc(loaderLabel.replace(/ \(.*\)$/, ''))}</span>` : ''}</div>
      <div>Folder</div><div class="mono">${esc(W.dir)}</div>
      <div>Java</div><div>${sel ? `Java ${sel.major} <span class="muted">(${esc(sel.vendor)})</span>` : `<span class="mono">${esc(W.javaPath)}</span>`}</div>
      <div>Memory</div><div>${fmtMB(W.ramMax)}</div>
    </div>
    ${!W.installing && !W.done ? `
      <label class="big-check"><input type="checkbox" id="eula" ${W.eula ? 'checked' : ''}/><div>I agree to the <a data-ext="https://aka.ms/MinecraftEULA">Minecraft End User License Agreement</a>. Every Minecraft server has to accept it.</div></label>` : ''}
    ${W.installing || W.log.length ? `
      <div style="margin-top:16px">${W.installing ? `<div class="small muted" id="wizBarText" style="margin-bottom:8px">Starting…</div><div class="bar indeterminate" style="margin-bottom:12px"><div id="wizBar"></div></div>` : ''}
      <div class="install-log" id="instLog">${W.log.map(esc).join('\n')}</div></div>` : ''}
    ${W.error ? `<div class="banner err" style="margin-top:14px">${icon('alert')}<div><b>Install failed.</b> ${esc(W.error)}</div></div>` : ''}`;
  const lg = $('#instLog');
  if (lg) lg.scrollTop = lg.scrollHeight;
  if ($('#eula')) $('#eula').onchange = (e) => { W.eula = e.target.checked; $('#wizNext').disabled = !W.eula; };
  if (W.done) {
    wizFooter(inner, { back: false, next: 'Go to dashboard', onNext: () => { closeWizard(); go('dashboard'); } });
    const f = $('.wiz-foot .right', inner);
    const startBtn = document.createElement('button');
    startBtn.className = 'btn lg';
    startBtn.innerHTML = `${icon('play')} Start it now`;
    startBtn.onclick = async () => { closeWizard(); go('console'); await startServer(); };
    f.prepend(startBtn);
    return;
  }
  wizFooter(inner, {
    back: !W.installing,
    next: W.installing ? null : W.error ? 'Try again' : 'Install',
    nextOk: W.eula,
    onNext: runInstall,
  });
  renderTask();
}

async function runInstall() {
  Object.assign(W, { installing: true, error: null, log: [] });
  renderWizard();
  try {
    S.config = await call('config:set', { ramMaxMB: W.ramMax, ramMinMB: Math.min(S.config.ramMinMB, W.ramMax), eulaAccepted: true, javaPath: W.javaPath });
    S.config = await call('install:run', { type: W.type, mcVersion: W.mc, loaderVersion: W.loader, dir: W.dir, javaPath: W.javaPath });
    W.done = true;
    S.props = null;
    await refreshProps();
  } catch (e) {
    W.error = e.message;
  }
  W.installing = false;
  renderWizard();
}

// --- import flow
function wizImportFolder(inner) {
  const ins = W.inspect;
  inner.innerHTML = `
    <h2 class="wiz-h">Use an existing server</h2>
    <p class="wiz-p">Point Spawnpoint at a folder that already has a Minecraft server in it. Nothing gets moved or deleted.</p>
    <div class="row"><input class="input mono" id="impDir" value="${esc(W.dir || '')}" placeholder="C:\\Users\\you\\my-server" ${REMOTE ? 'spellcheck="false"' : 'readonly'}/><button class="btn primary" id="impBrowse">${REMOTE ? `${icon('search')} Check folder` : `${icon('folder')} Choose folder`}</button></div>
    ${REMOTE ? '<div class="hint" style="margin-top:8px">Type the folder\'s full path on the PC.</div>' : ''}
    ${ins ? `
      <div class="card" style="margin-top:18px">
        ${!ins.jars.length && !ins.launchArgs ? `<div class="banner warn" style="margin:0">${icon('alert')}<div>There's no server .jar in this folder. Pick the folder that contains the server jar (and usually a <b>world</b> folder).</div></div>` : `
        <div class="form-grid">
          <div class="field"><label>Server type</label><select class="input" id="impType">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${k === W.importType ? 'selected' : ''}>${t.name}</option>`).join('')}</select></div>
          <div class="field"><label>Minecraft version</label><input class="input" id="impMc" value="${esc(W.importMc)}" placeholder="e.g. 1.21.4 (optional)"/><div class="hint">Used to pick the right Java.</div></div>
          <div class="field full"><label>Start with</label><select class="input mono" id="impLaunch">
            ${ins.launchArgs && ins.launchArgs[0] !== '-jar' ? `<option value="__script" selected>${esc(ins.launchArgs.join(' '))}  (from run.bat)</option>` : ''}
            ${ins.jars.map((j) => `<option value="${esc(j)}" ${ins.launchArgs?.[0] === '-jar' && ins.launchArgs[1] === j ? 'selected' : ''}>${esc(j)}</option>`).join('')}
          </select></div>
        </div>
        <div class="hint" style="margin-top:12px">${ins.hasWorld ? '✓ Found a world folder.' : 'No world folder yet. One is created on first start.'} ${ins.hasProperties ? '✓ Found server.properties.' : ''}</div>`}
      </div>` : ''}`;
  $('#impBrowse').onclick = async () => {
    const d = REMOTE ? $('#impDir').value.trim() : await attempt(() => call('dialog:folder', { title: 'Choose your server folder' }));
    if (!d) return;
    const r = await attempt(() => call('install:inspect', d));
    if (!r) return;
    Object.assign(W, { dir: d, inspect: r, importType: r.type, importMc: r.mcVersion || '', launchArgs: r.launchArgs });
    renderWizard();
  };
  const sync = () => {
    W.importType = $('#impType').value;
    W.importMc = $('#impMc').value.trim();
    const l = $('#impLaunch').value;
    W.launchArgs = l === '__script' ? ins.launchArgs : ['-jar', l];
  };
  if ($('#impType')) ['#impType', '#impMc', '#impLaunch'].forEach((s) => $(s).addEventListener('change', sync));
  if ($('#impMc')) $('#impMc').addEventListener('input', sync);
  wizFooter(inner, {
    back: false,
    nextOk: !!(ins && W.launchArgs),
    onNext: async () => {
      if ($('#impType')) sync();
      W.javaReq = W.importMc ? await call('versions:java', W.importMc).catch(() => null) : null;
      W.runtimes = null;
      W.type = W.importType;
      W.step = 2;
      renderWizard();
    },
  });
}

function wizImportFinish(inner) {
  const t = TYPES[W.importType];
  inner.innerHTML = `
    <h2 class="wiz-h">Almost done</h2>
    <p class="wiz-p">Spawnpoint will run this server from where it is.</p>
    <div class="summary">
      <div>Server</div><div>${esc(t.name)} ${esc(W.importMc || '')}</div>
      <div>Folder</div><div class="mono">${esc(W.dir)}</div>
      <div>Starts with</div><div class="mono">${esc(W.launchArgs.join(' '))}</div>
      <div>Memory</div><div>${fmtMB(W.ramMax)}</div>
    </div>
    <label class="big-check"><input type="checkbox" id="eula" ${W.eula ? 'checked' : ''}/><div>I agree to the <a data-ext="https://aka.ms/MinecraftEULA">Minecraft End User License Agreement</a>.</div></label>
    <div class="hint" style="margin-top:12px">If this server is also set up in another launcher (like Crafty), don't run it from both at the same time.</div>`;
  $('#eula').onchange = (e) => { W.eula = e.target.checked; $('#wizNext').disabled = !W.eula; };
  wizFooter(inner, {
    next: 'Finish', nextOk: W.eula,
    onNext: async (e) => {
      const r = await attempt(async () => {
        await call('config:set', { ramMaxMB: W.ramMax, ramMinMB: Math.min(S.config.ramMinMB, W.ramMax), eulaAccepted: true });
        return call('install:import', { dir: W.dir, type: W.importType, mcVersion: W.importMc, launchArgs: W.launchArgs, javaPath: W.javaPath });
      }, e.currentTarget);
      if (!r) return;
      S.config = r;
      await refreshProps();
      closeWizard();
      go('dashboard');
      toast('Server added', 'ok');
    },
  });
}

// ================================================================= 1.3: firewall, playit, perf, mods, background, discord

// ---------------------------------------------------------------- firewall (dashboard)
function firewallRow() {
  if (S.info.platform !== 'win32') return '';
  const f = S.firewall;
  if (S.firewallBusy) return `<div class="fw-line"><span class="spinner"></span><span>Waiting for Windows… click <b>Yes</b> on the permission prompt.</span></div>`;
  if (!f) return `<div class="fw-line muted"><span class="spinner"></span><span>Checking Windows Firewall…</span></div>`;
  if (f.error) return `<div class="fw-line muted">${icon('shield')}<span>Couldn't check Windows Firewall.${REMOTE ? '' : ' <a id="fwFix">Fix it anyway</a>'}</span></div>`;
  if (f.state === 'ok') return `<div class="fw-line ok">${icon('shieldCheck')}<span>Windows Firewall lets Java through${f.profile === 'Public' ? ' <span class="faint">(network set to Public)</span>' : ''}</span></div>`;
  const msg = f.state === 'blocked'
    ? '<b>Windows Firewall is blocking Java</b>, so other devices can’t join.'
    : 'No firewall rule for Java yet. Other devices may not be able to join.';
  if (REMOTE) return `<div class="fw-line ${f.state === 'blocked' ? 'err' : 'warn'}">${icon('alert')}<span>${msg} Fix it on the PC: Windows asks for permission there.</span></div>`;
  return `<div class="fw-line ${f.state === 'blocked' ? 'err' : 'warn'}">${icon('alert')}<span>${msg}</span><button class="btn sm ${f.state === 'blocked' ? 'primary' : ''}" id="fwFix">Fix firewall</button></div>`;
}
let fwCheckedAt = 0;
async function refreshFirewall(force) {
  if (S.info.platform !== 'win32' || (!force && Date.now() - fwCheckedAt < 60000)) return;
  fwCheckedAt = Date.now();
  try {
    S.firewall = await call('firewall:status');
  } catch (e) {
    S.firewall = { error: e.message };
  }
  const row = $('#fwRow');
  if (row) { row.innerHTML = firewallRow(); wireFirewall(row); }
}
function wireFirewall(root) {
  const b = $('#fwFix', root);
  if (!b) return;
  b.onclick = async () => {
    S.firewallBusy = true;
    $('#fwRow').innerHTML = firewallRow();
    try {
      S.firewall = await call('firewall:fix');
      toast('Windows Firewall now lets your server through', 'ok');
    } catch (e) {
      toast(e.message, 'err', 7000);
    }
    S.firewallBusy = false;
    const row = $('#fwRow');
    if (row) { row.innerHTML = firewallRow(); wireFirewall(row); }
  };
}

// ---------------------------------------------------------------- playit.gg (dashboard)
function playitPanel() {
  const p = S.playit || {};
  if (S.info.platform !== 'win32' && !p.linked) {
    return `<div class="pf-head"><b>playit.gg tunnel</b></div><div class="hint">Available in the Windows app.</div>`;
  }
  const head = (extra = '') => `<label class="row pf-toggle" ${p.linked ? '' : 'style="cursor:default"'}>
      ${p.linked ? `<span class="switch"><input type="checkbox" id="plToggle" ${p.enabled ? 'checked' : ''}/><span></span></span>` : `<span class="pl-logo">${icon('link')}</span>`}
      <span><b>playit.gg tunnel</b><span class="hint" style="display:block">No router setup needed${extra}</span></span></label>`;
  if (p.state === 'linking') {
    return `${head()}
      <div class="pf-status"><span class="spinner"></span><span>${p.linkStep === 'approve' ? 'Click <b>Approve</b> on the playit.gg page in your browser…' : REMOTE ? 'Open the playit.gg page, log in or sign up, then approve Spawnpoint…' : 'Log in or sign up on the playit.gg page that opened, then approve Spawnpoint…'}</span></div>
      <div class="row" style="margin-top:10px"><button class="btn sm ${REMOTE && p.linkStep !== 'approve' ? 'primary' : ''}" data-ext="${esc(p.linkUrl)}">${icon('external')} ${REMOTE ? 'Open playit.gg' : 'Open the page again'}</button><button class="btn sm ghost" id="plCancel">Cancel</button></div>`;
  }
  if (!p.linked) {
    return `${head()}
      <p class="hint" style="margin:0 0 10px">Gives friends an address like <span class="mono">name.joinmc.link</span>. Works even if port forwarding doesn't (CGNAT, strict routers). Needs a free playit.gg account.</p>
      ${p.error ? `<div class="pf-note err">${icon('alert')}<span>${esc(p.error)}</span></div>` : ''}
      <button class="btn sm primary" id="plLink" style="margin-top:6px">${icon('link')} Set up playit.gg</button>`;
  }
  let status;
  if (!p.enabled) status = `<div class="pf-status"><span class="dot"></span><span>Off. Turn it on to give friends a playit.gg address.</span></div>`;
  else if (p.running && p.address) status = `<div class="pf-status ok"><span class="dot running"></span><span>Tunnel online: <b class="mono sel">${esc(p.address)}</b></span></div>`;
  else if (p.running) status = `<div class="pf-status"><span class="spinner"></span><span>${esc(p.note || 'Starting the tunnel…')}</span></div>`;
  else status = `<div class="pf-status"><span class="dot"></span><span>Starts with the server${p.address ? `. Address: <b class="mono sel">${esc(p.address)}</b>` : ''}</span></div>`;
  return `${head()}
    ${status}
    ${p.enabled && p.error ? `<div class="pf-note err">${icon('alert')}<span>${esc(p.error)}</span></div>` : ''}
    ${p.enabled && p.note && p.address ? `<div class="pf-note warn">${icon('alert')}<span>${esc(p.note)}</span></div>` : ''}
    ${p.accountNote ? `<div class="pf-note warn">${icon('alert')}<span>${esc(p.accountNote)}</span></div>` : ''}
    <div class="row" style="margin-top:12px;flex-wrap:wrap">
      ${p.enabled && p.address ? `<button class="btn sm" data-copy="${esc(p.address)}">${icon('copy')} Copy address</button>` : ''}
      <button class="btn sm ghost" id="plManage">${icon('external')} playit.gg</button>
      <button class="btn sm ghost" id="plUnlink">Unlink</button>
    </div>`;
}
function rerenderPlayit() {
  const el = $('#plPanel');
  if (!el) return;
  el.innerHTML = playitPanel();
  wirePlayit(el);
}
function wirePlayit(root) {
  const set = (r) => { if (r) { S.playit = r; rerenderPlayit(); } };
  const link = $('#plLink', root);
  if (link) link.onclick = async () => {
    S.playit = { ...S.playit, state: 'linking', linkStep: 'visit' };
    rerenderPlayit();
    try {
      set(await call('playit:link'));
      toast('playit.gg is linked', 'ok');
    } catch (e) {
      if (!/cancelled/i.test(e.message)) toast(e.message, 'err', 7000);
      set(await call('playit:status').catch(() => null));
    }
  };
  const cancel = $('#plCancel', root);
  if (cancel) cancel.onclick = () => call('playit:cancelLink');
  const t = $('#plToggle', root);
  if (t) t.onchange = async () => set(await attempt(() => call('playit:enable', t.checked)));
  const m = $('#plManage', root);
  if (m) m.onclick = () => call('playit:openDashboard');
  const u = $('#plUnlink', root);
  if (u) u.onclick = async () => {
    const ok = await confirmBox({ title: 'Unlink playit.gg?', body: 'The tunnel stops and this PC forgets its playit.gg key. Your tunnel stays in your playit.gg account, so linking again later reuses it.', ok: 'Unlink', danger: true });
    if (ok) set(await attempt(() => call('playit:unlink')));
  };
  $$('[data-copy]', root).forEach((b) => (b.onclick = () => copy(b.dataset.copy)));
}

// ---------------------------------------------------------------- performance
function chartSVG(samples, key, { max, color, unit = '', fmt = (v) => v, maxLine = null, rangeMin }) {
  const W = 600, H = 150, pad = { l: 0, r: 0, t: 8, b: 4 };
  const now = Date.now();
  const from = now - rangeMin * 60000;
  const pts = samples.filter((s) => s.t >= from);
  const x = (t) => pad.l + ((t - from) / (now - from)) * (W - pad.l - pad.r);
  const y = (v) => H - pad.b - (Math.max(0, Math.min(max, v)) / max) * (H - pad.t - pad.b);
  const segs = [];
  let cur = [];
  for (const p of pts) {
    if (p[key] === null || p[key] === undefined) { if (cur.length) segs.push(cur); cur = []; continue; }
    cur.push(p);
  }
  if (cur.length) segs.push(cur);
  const paths = segs.map((seg) => {
    const line = seg.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
    const area = `${line} L${x(seg[seg.length - 1].t).toFixed(1)},${H - pad.b} L${x(seg[0].t).toFixed(1)},${H - pad.b} Z`;
    return `<path d="${area}" fill="${color}" opacity="0.12"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  }).join('');
  const grid = [0.25, 0.5, 0.75].map((f) => `<line x1="0" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#252b37" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('');
  const ml = maxLine !== null ? `<line x1="0" x2="${W}" y1="${y(maxLine)}" y2="${y(maxLine)}" stroke="#f87171" stroke-dasharray="4 4" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".6"/>` : '';
  const last = [...pts].reverse().find((p) => p[key] !== null && p[key] !== undefined);
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="chart">${grid}${ml}${paths}</svg>
    <div class="chart-axis"><span>${rangeMin} min ago</span><span>now</span></div>
    ${pts.length ? '' : '<div class="chart-empty">Start the server to see live data</div>'}
    <span class="chart-max">${fmt(max)}${unit}</span>${last ? '' : ''}</div>`;
}

function perfTiles() {
  const s = S.perf.samples;
  const last = [...s].reverse().find((x) => x.cpu !== null || x.memMB !== null) || {};
  const running = isRunning() || S.status.state === 'starting';
  const memPct = last.memMB ? Math.round((last.memMB / S.config.ramMaxMB) * 100) : null;
  const tpsClass = last.tps === null || last.tps === undefined ? '' : last.tps >= 19 ? 'good' : last.tps >= 15 ? 'meh' : 'bad';
  const tile = (label, value, sub, cls = '') => `<div class="card tile"><div class="tile-l">${label}</div><div class="tile-v ${cls}">${value}</div><div class="tile-s">${sub}</div></div>`;
  return `<div class="tiles">
    ${tile('CPU', running && last.cpu != null ? `${Math.round(last.cpu)}%` : '–', `of ${S.perf.cores || '?'} cores`)}
    ${tile('Memory', running && last.memMB ? fmtMB(last.memMB) : '–', running && memPct !== null ? `${memPct}% of ${fmtMB(S.config.ramMaxMB)} allowed` : `${fmtMB(S.config.ramMaxMB)} allowed`)}
    ${tile('TPS', running && last.tps != null ? last.tps.toFixed(1) : '–', last.mspt != null && running ? `${last.mspt} ms per tick` : running ? (last.tpsUnsupported ? 'not available on this version' : last.tps == null ? 'measuring…' : '20 is perfect') : '20 is perfect', tpsClass)}
    ${tile('Players', running ? String(S.status.players.length) : '–', S.status.maxPlayers ? `of ${S.status.maxPlayers}` : 'online')}
  </div>`;
}

function renderPerformance(view) {
  if (!installed()) return renderNeedsSetup(view);
  $('#pageActions').innerHTML = `<div class="tabs" style="margin:0">${[15, 60].map((m) => `<button class="tab ${S.perfRange === m ? 'active' : ''}" data-range="${m}">${m === 60 ? '1 hour' : '15 min'}</button>`).join('')}</div>`;
  $$('[data-range]').forEach((b) => (b.onclick = () => { S.perfRange = +b.dataset.range; renderPage(); }));
  view.innerHTML = `<div id="perfTiles">${perfTiles()}</div><div class="grid dash" id="perfCharts" style="margin-top:16px"></div>
    <p class="hint" style="margin-top:14px">TPS is how many times per second the server updates the world. 20 is perfect; below 15 players notice lag. If memory sits near the limit, raise it in Settings → Launcher.</p>`;
  drawPerfCharts();
  call('perf:get').then((p) => { S.perf = p; if (S.page === 'performance') { $('#perfTiles').innerHTML = perfTiles(); drawPerfCharts(); } }).catch(() => {});
}

function drawPerfCharts() {
  const el = $('#perfCharts');
  if (!el) return;
  const s = S.perf.samples || [];
  const r = S.perfRange;
  const maxP = Math.max(5, S.status.maxPlayers || 0, ...s.map((x) => x.players || 0));
  const card = (title, svg) => `<div class="card span-6"><div class="card-h"><h3>${title}</h3></div>${svg}</div>`;
  el.innerHTML = card('CPU', chartSVG(s, 'cpu', { max: 100, color: '#60a5fa', unit: '%', rangeMin: r }))
    + card('Memory', chartSVG(s, 'memMB', { max: Math.round(S.config.ramMaxMB * 1.1), color: '#a78bfa', fmt: (v) => fmtMB(Math.round(v)), maxLine: S.config.ramMaxMB, rangeMin: r }))
    + card('TPS', chartSVG(s, 'tps', { max: 20, color: '#34d399', rangeMin: r }))
    + card('Players', chartSVG(s, 'players', { max: maxP, color: '#fbbf24', rangeMin: r }));
}

// ---------------------------------------------------------------- mods
const fmtNum = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const modIcon = (url) => (url ? `<img class="mod-icon" src="${esc(url)}" alt="" loading="lazy"/>` : `<div class="mod-icon blank">${icon('puzzle')}</div>`);

function renderMods(view) {
  if (!installed()) return renderNeedsSetup(view);
  const type = installed().type;
  const supported = type !== 'vanilla';
  const word = type === 'paper' ? 'plugin' : 'mod';
  if (!supported && S.modsTab !== 'packs') S.modsTab = 'packs';
  $('#pageActions').innerHTML = supported ? `
    <button class="btn" id="modImport" title="A Modrinth .mrpack, or a server pack .zip from CurseForge, FTB or ATM">${icon('download')} Import modpack file</button>
    <button class="btn pc-only" id="modFolder">${icon('folder')} Open folder</button>` : `<button class="btn" id="modImport" title="A Modrinth .mrpack, or a server pack .zip from CurseForge, FTB or ATM">${icon('download')} Import modpack file</button>`;
  view.innerHTML = `
    ${!supported ? `<div class="banner info">${icon('info')}<div>Vanilla servers can't load mods or plugins. Pick a <b>modpack</b> below to switch over automatically, or <a id="toFabric">switch to Fabric</a> (your world is kept) and add mods one by one.</div></div>` : ''}
    ${S.modsChanged && !isStopped() ? `<div class="banner warn">${icon('alert')}<div class="grow">Restart the server to load your ${word} changes.</div><button class="btn sm" id="modRestart">${icon('restart')} Restart now</button></div>` : ''}
    <div class="row" style="margin-bottom:16px">
      <div class="tabs" style="margin:0">
        ${supported ? `<button class="tab ${S.modsTab === 'installed' ? 'active' : ''}" data-mtab="installed">Installed${S.mods ? ` (${S.mods.items.length})` : ''}</button>
        <button class="tab ${S.modsTab === 'browse' ? 'active' : ''}" data-mtab="browse">Browse ${word}s</button>` : ''}
        <button class="tab ${S.modsTab === 'packs' ? 'active' : ''}" data-mtab="packs">Modpacks</button>
      </div>
      <div class="grow"></div>
      <span class="small faint">${S.modsTab === 'packs' ? 'Modrinth · CurseForge server packs' : `from <a data-ext="https://modrinth.com">Modrinth</a> · for ${esc(TYPES[type].name)} ${esc(installed().mcVersion || '')}`}</span>
    </div>
    <div id="modBody"></div>`;
  $$('[data-mtab]', view).forEach((b) => (b.onclick = () => { S.modsTab = b.dataset.mtab; renderMods(view); }));
  if ($('#toFabric')) $('#toFabric').onclick = () => openWizard('new', true);
  if ($('#modRestart')) $('#modRestart').onclick = (e) => { S.modsChanged = false; restartServer(e.currentTarget); };
  if ($('#modFolder')) $('#modFolder').onclick = () => attempt(() => call('mods:openFolder'));
  $('#modImport').onclick = async () => {
    const f = await attempt(() => call('dialog:mrpack'));
    if (f) installPackFlow({ file: f });
  };
  const body = $('#modBody');
  if (S.modsTab === 'installed') renderInstalledMods(body, word);
  else if (S.modsTab === 'browse') renderModBrowse(body, word, 'mod');
  else renderModBrowse(body, word, 'modpack');
}

async function loadMods() {
  S.mods = await call('mods:list');
  return S.mods;
}

async function renderInstalledMods(body, word) {
  if (!S.mods) body.innerHTML = '<div class="empty"><span class="spinner"></span> Reading your ' + word + 's…</div>';
  const data = await attempt(loadMods);
  if (!data || !body.isConnected) return;
  const tabBtn = $('[data-mtab="installed"]');
  if (tabBtn) tabBtn.textContent = `Installed (${data.items.length})`;
  const ups = S.modUpdates || [];
  const upFor = (file) => ups.find((u) => u.file === file);
  body.innerHTML = `
    <div class="card" style="padding:8px">
      <div class="row" style="padding:8px 10px 12px">
        <div class="grow small muted">${data.items.length ? `${data.items.length} ${word}${data.items.length === 1 ? '' : 's'} in <span class="mono">${esc(data.folder)}/</span>` : ''}${data.offline ? ` <span style="color:var(--warn)">· Couldn't reach Modrinth, so names may be missing</span>` : ''}</div>
        ${ups.length ? `<button class="btn sm primary" id="modUpdAll">${icon('update')} Update all (${ups.length})</button>` : `<button class="btn sm" id="modCheck">${icon('update')} Check for updates</button>`}
      </div>
      ${data.items.length ? data.items.map((m) => {
        const up = upFor(m.file);
        return `<div class="mod-row ${m.enabled ? '' : 'off'}">
          ${modIcon(m.iconUrl)}
          <div class="grow" style="min-width:0">
            <div class="mod-title">${esc(m.title)} ${m.clientOnly ? '<span class="tag pre-restore" title="This mod only does something on players’ computers">client-only</span>' : ''} ${up ? `<span class="tag manual">update: ${esc(up.to)}</span>` : ''}</div>
            <div class="mod-sub">${m.versionNumber ? esc(m.versionNumber) + ' · ' : ''}<span class="mono">${esc(m.file)}</span></div>
          </div>
          <label class="switch" title="${m.enabled ? 'Enabled' : 'Disabled'}"><input type="checkbox" data-mtoggle="${esc(m.file)}" ${m.enabled ? 'checked' : ''}/><span></span></label>
          <button class="btn sm ghost icon" data-mremove="${esc(m.file)}" data-title="${esc(m.title)}" title="Remove">${icon('trash')}</button>
        </div>`;
      }).join('') : `<div class="empty" style="padding:40px">No ${word}s yet. Find some in <a id="toBrowse">Browse ${word}s</a>${installed().type !== 'paper' ? ' or install a modpack' : ''}.</div>`}
    </div>`;
  if ($('#toBrowse')) $('#toBrowse').onclick = () => { S.modsTab = 'browse'; renderPage(); };
  if ($('#modCheck')) $('#modCheck').onclick = async (e) => {
    const r = await attempt(() => call('mods:updates'), e.currentTarget);
    if (r) { S.modUpdates = r; toast(r.length ? `${r.length} update${r.length === 1 ? '' : 's'} available` : 'Everything is up to date', 'ok', 2500); renderInstalledMods(body, word); }
  };
  if ($('#modUpdAll')) $('#modUpdAll').onclick = async (e) => {
    const r = await attempt(() => call('mods:updateAll'), e.currentTarget);
    if (r) { S.modUpdates = []; S.modsChanged = true; toast(`Updated ${r.length} ${word}${r.length === 1 ? '' : 's'}`, 'ok'); renderPage(); }
  };
  $$('[data-mtoggle]', body).forEach((c) => (c.onchange = async () => {
    await attempt(() => call('mods:toggle', { file: c.dataset.mtoggle, enabled: c.checked }));
    S.modsChanged = true;
    renderPage();
  }));
  $$('[data-mremove]', body).forEach((b) => (b.onclick = async () => {
    const ok = await confirmBox({ title: `Remove ${b.dataset.title}?`, body: `<span class="mono">${esc(b.dataset.mremove)}</span> will be deleted from the ${esc(data.folder)} folder.`, ok: 'Remove', danger: true });
    if (!ok) return;
    await attempt(() => call('mods:remove', b.dataset.mremove));
    S.modsChanged = true;
    S.modUpdates = (S.modUpdates || []).filter((u) => u.file !== b.dataset.mremove);
    renderPage();
  }));
}

let modSearchTimer = null;
async function renderModBrowse(body, word, kind) {
  const q = S.modSearch;
  if (q.kind !== kind) Object.assign(q, { kind, query: '', results: null });
  const cfCard = kind !== 'modpack' ? '' : `
    <div class="card cf-card">
      <div class="cf-logo">CF</div>
      <div class="grow"><div style="font-weight:620">Got a pack from CurseForge, FTB or ATM?</div>
        <div class="hint" style="margin-top:3px">On the pack's CurseForge page open <b>Files</b>, click the version you want, and download the <b>Server Pack</b> (under Additional Files). Then import that .zip here. Spawnpoint sets up the right loader and version.</div></div>
      <div class="row" style="flex-shrink:0"><button class="btn sm ghost" data-ext="https://www.curseforge.com/minecraft/search?class=modpacks">${icon('external')} CurseForge</button>
        <button class="btn sm primary" id="cfImport">${icon('download')} Import server pack</button></div>
    </div>
    <div class="section-title" style="margin-top:18px">Modrinth server modpacks</div>`;
  body.innerHTML = cfCard + `
    <div class="row" style="margin-bottom:14px">
      <div style="position:relative" class="grow"><input class="input" id="modQ" placeholder="Search ${kind === 'modpack' ? 'server modpacks' : `${word}s`}…" value="${esc(q.query)}" style="padding-left:34px"/>
        <span style="position:absolute;left:11px;top:10px;width:16px;height:16px;color:var(--faint)">${icon('search')}</span></div>
      <select class="input" id="modSort" style="width:190px">${[['relevance', 'Most relevant'], ['downloads', 'Most downloaded'], ['updated', 'Recently updated'], ['newest', 'Newest']].map(([v, l]) => `<option value="${v}" ${q.index === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <div id="modResults"><div class="empty"><span class="spinner"></span></div></div>`;
  const run = async () => {
    const res = $('#modResults');
    if (!res) return;
    const r = await call('mods:search', { query: q.query, index: q.index, kind }).catch((e) => ({ error: e.message }));
    if (!res.isConnected) return;
    if (r.error) { res.innerHTML = `<div class="banner err">${icon('alert')}<div>${esc(r.error)}</div></div>`; return; }
    q.results = r;
    if (!S.mods && kind === 'mod') await loadMods().catch(() => {});
    const have = new Set((S.mods?.items || []).map((m) => m.projectId).filter(Boolean));
    res.innerHTML = r.hits.length ? `<div class="mod-grid">${r.hits.map((h) => `
      <div class="card mod-card">
        <div class="row" style="align-items:flex-start">${modIcon(h.iconUrl)}
          <div class="grow" style="min-width:0"><div class="mod-title">${esc(h.title)}</div><div class="mod-sub">by ${esc(h.author)} · ${fmtNum(h.downloads)} downloads</div></div></div>
        <p class="mod-desc">${esc(h.description)}</p>
        <div class="row">
          ${kind === 'modpack' ? `<span class="small faint grow">${esc(h.versions.slice(-1)[0] || '')}</span>` : '<span class="grow"></span>'}
          <button class="btn sm ghost" data-ext="https://modrinth.com/${kind === 'modpack' ? 'modpack' : word}/${esc(h.slug)}">${icon('external')}</button>
          ${have.has(h.projectId) ? `<button class="btn sm" disabled>${icon('check')} Installed</button>`
            : `<button class="btn sm primary" data-minstall="${esc(h.projectId)}" data-title="${esc(h.title)}">${icon('download')} Install</button>`}
        </div>
      </div>`).join('')}</div>` : `<div class="empty" style="padding:40px">Nothing found${q.query ? ` for “${esc(q.query)}”` : ''}.</div>`;
    $$('[data-minstall]', res).forEach((b) => (b.onclick = () => (kind === 'modpack' ? installPackFlow({ projectId: b.dataset.minstall }) : installMod(b))));
  };
  if ($('#cfImport')) $('#cfImport').onclick = async () => {
    const f = await attempt(() => call('dialog:mrpack'));
    if (f) installPackFlow({ file: f });
  };
  $('#modQ').oninput = (e) => { q.query = e.target.value; clearTimeout(modSearchTimer); modSearchTimer = setTimeout(run, 350); };
  $('#modSort').onchange = (e) => { q.index = e.target.value; run(); };
  if (kind !== 'modpack') $('#modQ').focus();
  run();
}

async function installMod(btn) {
  btn.innerHTML = '<span class="spinner"></span> Installing…';
  const r = await attempt(() => call('mods:install', btn.dataset.minstall), btn);
  if (!r) { btn.innerHTML = `${icon('download')} Install`; return; }
  const deps = r.filter((x) => x.dependency);
  toast(`Installed ${r[0].title}${deps.length ? ` + ${deps.map((d) => d.title).join(', ')}` : ''}`, 'ok', 4000);
  S.modsChanged = true;
  btn.innerHTML = `${icon('check')} Installed`;
  btn.className = 'btn sm';
  btn.disabled = true;
  loadMods().catch(() => {});
}

async function installPackFlow(src) {
  let pack;
  try {
    pack = await call('mods:readPack', src);
  } catch (e) {
    return toast(e.message, 'err', 6000);
  }
  const i = pack.info;
  const typeName = (t) => TYPES[t]?.name || t;
  const isServerPack = pack.kind === 'serverpack';
  if (i.clientPack) {
    return confirmBox({
      title: 'That’s the client pack',
      body: `<b>${esc(i.name || 'This pack')}</b> is the version for players’ launchers. It lists ${i.serverFiles} mods by ID, and CurseForge only lets approved apps download those.<br/><br/>On the pack’s CurseForge page, open <b>Files</b>, click the same version, and download the <b>Server Pack</b> under Additional Files instead. That one has the mods inside.`,
      ok: 'Open CurseForge',
    }).then((ok) => ok && call('shell:external', 'https://www.curseforge.com/minecraft/search?class=modpacks'));
  }
  if (!pack.supported) {
    return toast(isServerPack
      ? `Couldn't tell which mod loader ${i.name} uses. Set it with Settings → Launcher → Change version or type, then copy the pack's files in.`
      : `${i.name} uses ${i.loader || 'an unsupported loader'}, which Spawnpoint can't run yet.`, 'err', 9000);
  }
  if (!isStopped()) return toast('Stop the server before installing a modpack', 'err');
  const needSwitch = !pack.matches;
  const files = i.serverFiles;
  const body = `<b>${esc(i.name)}</b> ${esc(i.version || '')} · ${typeName(i.loader)} ${esc(i.mcVersion)}${i.loaderVersion ? ` <span class="faint">(${esc(i.loaderVersion)})</span>` : ''}<br/>
    ${isServerPack ? `${files ? `${files} mod${files === 1 ? '' : 's'}` : 'Mods'} and configs from the server pack.` : `${files} file${files === 1 ? '' : 's'} for the server${i.clientOnlyFiles ? ` (${i.clientOnlyFiles} client-only files are skipped)` : ''}.`}<br/><br/>
    ${needSwitch ? `Your server is <b>${typeName(pack.current?.type)} ${esc(pack.current?.mcVersion || '')}</b>, so it will be switched to <b>${typeName(i.loader)} ${esc(i.mcVersion)}</b>. Your world is kept, but <b>back it up first</b> if you're changing Minecraft version.<br/><br/>` : ''}
    ${isServerPack ? 'Your world and server.properties are kept.' : 'Existing files with the same names (configs, mods) are overwritten.'} Everyone joining needs the same modpack installed in their launcher.`;
  const answer = await confirmBox({
    title: `Install ${i.name}?`,
    body,
    ok: needSwitch ? 'Switch and install' : 'Install',
    ...(isServerPack ? { checkbox: 'Move my current mods to a backup folder first (recommended, so two packs don’t mix)', checked: true } : {}),
  });
  const ok = isServerPack ? answer.ok : answer;
  if (!ok) return;
  try {
    const r = await call('mods:installPack', { id: pack.id, switchServer: needSwitch, replaceMods: isServerPack ? answer.checked : true });
    S.config = r.config;
    S.mods = null;
    S.modUpdates = null;
    S.modsTab = 'installed';
    toast(`${r.name} installed${r.files ? ` (${r.files} ${isServerPack ? 'mods' : 'files'})` : ''}`, 'ok', 5000);
    renderAll();
  } catch (e) {
    toast(e.message, 'err', 8000);
  }
}

// ---------------------------------------------------------------- settings: background & restarts
async function renderBackgroundTab(body) {
  const c = S.config;
  const bg = c.background;
  const sc = c.schedule;
  const next = await call('schedule:next').catch(() => null);
  if (!body.isConnected) return;
  const tog = (id, on, title, desc) => `<label class="toggle-row"><div class="grow"><div class="t">${title}</div><div class="d">${desc}</div></div>
    <span class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}/><span></span></span></label>`;
  body.innerHTML = `
    <div class="section-title">Running in the background</div>
    <div class="toggles">
      ${tog('bgTray', bg.closeToTray, 'Keep running when closed', 'The X button hides Spawnpoint to the tray (by the clock). Right-click the tray icon to quit.')}
      ${tog('bgLogin', bg.startWithWindows, 'Start with Windows', 'Opens quietly in the tray when you sign in')}
      ${tog('bgAuto', bg.autoStartServer, 'Start the server automatically', 'Starts your Minecraft server whenever Spawnpoint opens')}
    </div>
    ${bg.startWithWindows && bg.autoStartServer ? `<div class="hint" style="margin-top:10px">${icon('check', 'style="width:13px;height:13px;vertical-align:-2px;color:var(--accent)"')} The server will come back on its own after the PC restarts.</div>` : ''}

    <div class="section-title">Daily restart</div>
    <div class="card">
      <label class="row" style="gap:12px;cursor:pointer"><span class="switch"><input type="checkbox" id="scOn" ${sc.enabled ? 'checked' : ''}/><span></span></span>
        <div class="grow"><div style="font-weight:600">Restart the server every day</div><div class="hint">Keeps long-running servers smooth. Players get warnings in chat 10, 5, 2 and 1 minutes before, then a countdown.</div></div></label>
      <div class="row" style="margin-top:16px;gap:18px;flex-wrap:wrap">
        <div class="field" style="width:160px"><label>At</label><input class="input" type="time" id="scTime" value="${esc(sc.time)}"/></div>
        <label class="row small" style="gap:10px;cursor:pointer;margin-top:18px"><span class="switch"><input type="checkbox" id="scBackup" ${sc.backup ? 'checked' : ''}/><span></span></span>Make a backup while it's down</label>
      </div>
      ${sc.enabled && next ? `<div class="hint" style="margin-top:12px">Next restart: <b style="color:var(--text)">${fmtDate(next)}</b> (only if the server is running then).</div>` : ''}
    </div>`;
  const save = async (patch) => {
    const r = await attempt(() => call('config:set', patch));
    if (r) S.config = r;
    renderBackgroundTab(body);
  };
  $('#bgTray').onchange = (e) => save({ background: { closeToTray: e.target.checked } });
  $('#bgLogin').onchange = (e) => save({ background: { startWithWindows: e.target.checked } });
  $('#bgAuto').onchange = (e) => save({ background: { autoStartServer: e.target.checked } });
  $('#scOn').onchange = (e) => save({ schedule: { enabled: e.target.checked } });
  $('#scTime').onchange = (e) => /^\d{2}:\d{2}$/.test(e.target.value) && save({ schedule: { time: e.target.value } });
  $('#scBackup').onchange = (e) => save({ schedule: { backup: e.target.checked } });
}

// ---------------------------------------------------------------- settings: remote access
const RA_KIND = { lan: 'Home network', tailscale: 'Tailscale · from anywhere', other: 'Other network' };

function raDevices(r) {
  if (!r.sessions.length) return `<div class="empty">No devices signed in yet.</div>`;
  return `<table class="table"><thead><tr><th>Device</th><th>Last used</th><th></th></tr></thead><tbody>
    ${r.sessions.map((d) => `<tr>
      <td><b style="font-weight:600">${esc(d.device)}</b>${d.current ? ' <span class="ra-tag lan">This browser</span>' : d.connected ? ' <span class="ra-tag lan">Connected now</span>' : ''}
        <div class="small faint" style="margin-top:2px">${esc(d.ip || '')} · signed in ${esc(fmtDate(d.createdAt))}</div></td>
      <td class="muted small">${d.connected ? 'Now' : esc(timeAgo(d.lastSeenAt))}</td>
      <td class="actions">${REMOTE ? (d.current ? '<button class="btn sm" id="raOutMe">Sign out</button>' : '') : `<button class="btn sm ghost" data-raout="${esc(d.id)}">Sign out</button>`}</td>
    </tr>`).join('')}</tbody></table>`;
}

function raFirewallRow() {
  const f = S.remoteFw;
  if (S.info.platform !== 'win32') return '';
  if (S.remoteFwBusy) return `<div class="fw-line"><span class="spinner"></span><span>Waiting for Windows… click <b>Yes</b> on the permission prompt.</span></div>`;
  if (!f) return `<div class="fw-line muted"><span class="spinner"></span><span>Checking Windows Firewall…</span></div>`;
  if (f.error) return `<div class="fw-line muted">${icon('shield')}<span>Couldn't check Windows Firewall. If your Mac can't connect, <a id="raFwFix">allow Spawnpoint through it</a>.</span></div>`;
  if (f.state === 'ok') return `<div class="fw-line ok">${icon('shieldCheck')}<span>Windows Firewall lets other computers connect</span></div>`;
  const msg = f.state === 'blocked'
    ? '<b>Windows Firewall is blocking Spawnpoint</b>, so other computers can’t connect.'
    : 'No firewall rule for Spawnpoint yet. If your Mac can’t connect, allow it.';
  return `<div class="fw-line ${f.state === 'blocked' ? 'err' : 'warn'}">${icon('alert')}<span>${msg}</span><button class="btn sm ${f.state === 'blocked' ? 'primary' : ''}" id="raFwFix">Allow through firewall</button></div>`;
}

async function refreshRemoteFirewall() {
  if (REMOTE || S.info.platform !== 'win32') return;
  try {
    S.remoteFw = await call('remote:firewall');
  } catch (e) {
    S.remoteFw = { error: e.message };
  }
  drawRemoteFirewall();
}
function drawRemoteFirewall() {
  const row = $('#raFw');
  if (!row) return;
  row.innerHTML = raFirewallRow();
  const b = $('#raFwFix', row);
  if (b) b.onclick = async () => {
    S.remoteFwBusy = true;
    drawRemoteFirewall();
    try {
      S.remoteFw = await call('remote:firewallFix');
      if (S.remoteFw.state === 'ok') toast('Windows Firewall now lets other computers reach Spawnpoint', 'ok');
    } catch (e) {
      toast(e.message, 'err', 7000);
    }
    S.remoteFwBusy = false;
    drawRemoteFirewall();
  };
}

async function renderRemoteTab(body) {
  const r = await attempt(() => call('remote:status'));
  if (!r || !body.isConnected) return;
  S.remote = r;

  if (REMOTE) {
    body.innerHTML = `
      <div class="banner ok">${icon('check')}<div>You're controlling <b>${esc(r.pcName)}</b> from this browser. To turn remote access off, change the password or the port, use Spawnpoint on the PC.</div></div>
      <div class="section-title">Signed-in devices</div>
      <div class="card" style="padding:8px 8px 4px">${raDevices(r)}</div>
      <div class="section-title">Tips</div>
      <div class="card"><ol class="ra-steps">
        <li>In Safari on a Mac, choose <b>File → Add to Dock</b> to open Spawnpoint like an app.</li>
        <li>This works while the PC is on and Spawnpoint is running on it (in the tray is fine).</li>
        <li>Choosing folders on the PC isn't possible from here, so type paths where you need them.</li>
      </ol></div>`;
    const out = $('#raOutMe');
    if (out) out.onclick = () => window.sp.signOut();
    return;
  }

  const on = r.enabled;
  let state = '';
  if (!r.hasPassword) state = `<div class="pf-status" style="margin-top:14px"><span class="dot"></span><span>Set a password below first, then turn this on.</span></div>`;
  else if (on && r.error) state = `<div class="fw-line err" style="margin-top:14px">${icon('alert')}<span>${esc(r.error)}</span></div>`;
  else if (on && r.running) state = `<div class="pf-status ok" style="margin-top:14px"><span class="dot running"></span><span>On, port ${r.port}${r.connected ? ` · ${r.connected} device${r.connected === 1 ? '' : 's'} connected` : ''}</span></div>`;

  const hasTs = r.urls.some((u) => u.kind === 'tailscale');
  body.innerHTML = `
    <div class="section-title">Control this PC from your Mac</div>
    <div class="card">
      <label class="row" style="gap:12px;cursor:${r.hasPassword ? 'pointer' : 'default'}"><span class="switch"><input type="checkbox" id="raOn" ${on ? 'checked' : ''} ${r.hasPassword ? '' : 'disabled'}/><span></span></span>
        <div class="grow"><div style="font-weight:600">Remote access</div><div class="hint">Open Spawnpoint in a web browser on your MacBook (or any computer, tablet or phone) and do everything you can here: start and stop, console, players, mods, settings and backups, without touching this PC.</div></div></label>
      ${state}
    </div>

    ${on && r.running ? `
    <div class="section-title">Open it on your Mac</div>
    <div class="card">
      ${r.urls.length ? r.urls.map((u) => `<div class="ra-url"><span class="ra-tag ${u.kind}">${RA_KIND[u.kind]}</span><span class="u grow sel">${esc(u.url)}</span><button class="btn sm" data-copy="${esc(u.url)}">${icon('copy')} Copy</button></div>`).join('')
        : `<div class="empty">This PC doesn't seem to be on a network right now.</div>`}
      <ol class="ra-steps" style="margin-top:14px">
        <li>On your MacBook, open Safari (or any browser) and go to ${r.urls[0] ? `<b class="mono">${esc(r.urls[0].url)}</b>` : 'the address above'}.</li>
        <li>Sign in with your password. It stays signed in for 30 days.</li>
        <li>Optional: in Safari choose <b>File → Add to Dock</b> to get a Spawnpoint icon on the Mac.</li>
      </ol>
      <div class="hint" style="margin-top:10px">${hasTs
        ? 'The Tailscale address works from anywhere, as long as Tailscale is on on both computers. The home network address only works on the same Wi-Fi.'
        : 'The home network address works when the Mac is on the same Wi-Fi as this PC. To use it from anywhere, install <a data-ext="https://tailscale.com/download">Tailscale</a> (free) on this PC and the Mac and sign in to the same account on both; a Tailscale address then appears here. Don’t forward this port on your router.'}</div>
      <div id="raFw" style="margin-top:12px"></div>
    </div>` : ''}

    <div class="section-title">Password</div>
    <div class="card">
      <form class="row" id="raPassForm" autocomplete="off">
        <input class="input" type="password" id="raPass" placeholder="${r.hasPassword ? 'New password' : 'Choose a password'}" autocomplete="new-password" style="max-width:320px"/>
        <button class="btn ${r.hasPassword ? '' : 'primary'}" type="submit">${icon('check')} ${r.hasPassword ? 'Change password' : 'Set password'}</button>
      </form>
      <div class="hint" style="margin-top:10px">At least 6 characters. You type it once on each computer.${r.hasPassword ? ' Changing it signs every device out.' : ''}</div>
    </div>

    <div class="section-title">Signed-in devices</div>
    <div class="card" style="padding:8px 8px 4px">${raDevices(r)}
      ${r.sessions.length > 1 ? `<div class="row" style="padding:8px 4px 6px"><button class="btn sm danger" id="raOutAll">Sign out everywhere</button></div>` : ''}</div>

    <div class="section-title">Port</div>
    <div class="card">
      <div class="row" style="align-items:flex-end;gap:12px">
        <div class="field" style="width:160px"><label>Port</label><input class="input" type="number" id="raPort" min="1024" max="65535" value="${esc(r.port)}"/></div>
        <button class="btn" id="raPortSave">Save</button>
      </div>
      <div class="hint" style="margin-top:10px">Leave it on 8585 unless another program on this PC uses that port.</div>
    </div>

    ${r.startWithWindows ? '' : `<div class="banner warn" style="margin-top:18px">${icon('alert')}<div class="grow">Remote access only works while Spawnpoint is running on this PC. Turn on <b>Start with Windows</b> so it comes back after the PC restarts, and keep the PC from going to sleep.
      <div style="margin-top:8px"><button class="btn sm" id="raBg">Turn on Start with Windows</button></div></div></div>`}`;

  const redraw = (st) => { if (st) { S.remote = st; renderRemoteTab(body); } };
  $('#raOn').onchange = async (e) => {
    const st = await attempt(() => call('remote:configure', { enabled: e.target.checked }));
    if (st?.enabled && st.running) toast('Remote access is on. Windows may ask about the firewall: allow it.', 'ok', 6000);
    redraw(st || S.remote);
  };
  $('#raPassForm').onsubmit = async (e) => {
    e.preventDefault();
    const pw = $('#raPass').value;
    const st = await attempt(() => call('remote:setPassword', pw), e.submitter);
    if (st) { $('#raPass').value = ''; toast(r.hasPassword ? 'Password changed. Other devices need to sign in again.' : 'Password set. Now turn on remote access.', 'ok', 4500); redraw(st); }
  };
  $('#raPortSave').onclick = async (e) => {
    const st = await attempt(() => call('remote:configure', { port: +$('#raPort').value }), e.currentTarget);
    if (st) { toast(`Port set to ${st.port}`, 'ok', 2500); redraw(st); }
  };
  $$('[data-raout]', body).forEach((b) => (b.onclick = async () => redraw(await attempt(() => call('remote:signOut', b.dataset.raout), b))));
  if ($('#raOutAll')) $('#raOutAll').onclick = async (e) => {
    const ok = await confirmBox({ title: 'Sign out everywhere?', body: 'Every browser that signed in to Spawnpoint has to enter the password again.', ok: 'Sign out everywhere', danger: true });
    if (ok) redraw(await attempt(() => call('remote:signOut', 'all'), e.currentTarget));
  };
  if ($('#raBg')) $('#raBg').onclick = async (e) => {
    const c = await attempt(() => call('config:set', { background: { startWithWindows: true, closeToTray: true } }), e.currentTarget);
    if (c) { S.config = c; toast('Spawnpoint now starts with Windows, in the tray', 'ok'); renderRemoteTab(body); }
  };
  $$('[data-copy]', body).forEach((b) => (b.onclick = () => copy(b.dataset.copy)));
  if (on && r.running) { drawRemoteFirewall(); refreshRemoteFirewall(); }
}

// ---------------------------------------------------------------- settings: discord
const DISCORD_EVENTS = [
  ['online', 'Server online', 'With the address to join'],
  ['offline', 'Server stopped', ''],
  ['crash', 'Crashes', ''],
  ['join', 'Player joins', ''],
  ['leave', 'Player leaves', ''],
  ['restart', 'Daily restart', ''],
];

function renderDiscordTab(body) {
  const d = S.config.discord;
  const bot = S.discordBot || { state: 'off' };
  const botState = { off: 'Not connected', connecting: 'Connecting…', online: 'Online', error: 'Error' }[bot.state];
  body.innerHTML = `
    <div class="section-title">Announcements</div>
    <div class="card">
      <div class="row" style="align-items:flex-start;gap:14px"><span class="pl-logo" style="color:#8b9cf7">${icon('discord')}</span>
        <div class="grow"><div style="font-weight:600">Post server updates to a Discord channel</div>
          <div class="hint">In Discord: <b>channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL</b>, then paste it here.</div></div></div>
      <div class="row" style="margin-top:14px"><input class="input mono" id="dcHook" placeholder="https://discord.com/api/webhooks/…" value="${esc(d.webhookUrl)}" spellcheck="false"/>
        <button class="btn" id="dcTest">Test</button><button class="btn primary" id="dcSave">Save</button></div>
      <div class="dc-events">${DISCORD_EVENTS.map(([k, label]) => `<label class="row small" style="gap:8px;cursor:pointer"><input type="checkbox" data-dcev="${k}" ${d.events[k] ? 'checked' : ''} style="accent-color:var(--accent-2)"/>${label}</label>`).join('')}</div>
    </div>

    <div class="section-title">Bot commands</div>
    <div class="card">
      <div class="row" style="gap:12px"><div class="grow"><div style="font-weight:600">Let friends control the server from Discord</div>
        <div class="hint">Adds <span class="mono">/status</span>, <span class="mono">/players</span> and <span class="mono">/start</span> for everyone, plus <span class="mono">/stop</span>, <span class="mono">/restart</span> and <span class="mono">/whitelist</span> for people with Manage Server. Works while Spawnpoint is open (it can sit in the tray).</div></div>
        <span class="chip ${bot.state === 'online' ? 'running' : bot.state === 'error' ? 'crashed' : bot.state === 'connecting' ? 'starting' : ''}">${botState}</span></div>
      ${bot.state === 'online' ? `
        <div class="kv" style="margin-top:16px"><div>Bot</div><div>${esc(bot.name)}</div><div>In servers</div><div>${bot.guilds?.length ? esc(bot.guilds.join(', ')) : '<span style="color:var(--warn)">None yet. Invite it below.</span>'}</div></div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-ext="${esc(bot.inviteUrl || '')}">${icon('external')} Invite to a Discord server</button>
          <button class="btn ghost" id="dcOff">Disconnect</button><button class="btn ghost" id="dcForget">Disconnect and forget token</button></div>` : `
        <ol class="steps-list">
          <li>Open the <a data-ext="https://discord.com/developers/applications">Discord Developer Portal</a> and click <b>New Application</b> (name it e.g. "Spawnpoint").</li>
          <li>Go to <b>Bot</b>, click <b>Reset Token</b>, and copy the token.</li>
          <li>Paste it here and click <b>Connect</b>. Then use <b>Invite</b> to add the bot to your server.</li>
        </ol>
        ${bot.error ? `<div class="banner err">${icon('alert')}<div>${esc(bot.error)}</div></div>` : ''}
        <div class="row"><input class="input mono" type="password" id="dcToken" placeholder="${d.hasBotToken ? 'Saved token (leave empty to reuse it)' : 'Bot token'}" autocomplete="off" spellcheck="false"/>
          <button class="btn primary" id="dcConnect">Connect</button></div>
        <div class="hint" style="margin-top:6px">The token is stored encrypted on this PC and never leaves it except to log in to Discord.</div>`}
    </div>`;
  const hook = $('#dcHook');
  $('#dcTest').onclick = (e) => attempt(async () => { await call('discord:testWebhook', hook.value.trim()); toast('Sent a test message to Discord', 'ok'); }, e.currentTarget);
  $('#dcSave').onclick = async (e) => {
    const url = hook.value.trim();
    if (url) {
      const ok = await attempt(() => call('discord:testWebhook', url), e.currentTarget);
      if (ok === undefined) return;
    }
    const r = await attempt(() => call('config:set', { discord: { webhookUrl: url } }));
    if (r) { S.config = r; toast(url ? 'Saved. Updates will be posted there.' : 'Announcements turned off', 'ok'); }
  };
  $$('[data-dcev]', body).forEach((c) => (c.onchange = async () => {
    const r = await attempt(() => call('config:set', { discord: { events: { [c.dataset.dcev]: c.checked } } }));
    if (r) S.config = r;
  }));
  if ($('#dcConnect')) $('#dcConnect').onclick = async (e) => {
    const b = e.currentTarget;
    b.innerHTML = '<span class="spinner"></span> Connecting…';
    const r = await attempt(() => call('discord:connect', $('#dcToken').value), b);
    if (r) { S.discordBot = r; S.config = await call('config:get'); toast('Bot connected', 'ok'); }
    renderDiscordTab(body);
  };
  if ($('#dcOff')) $('#dcOff').onclick = async () => { S.discordBot = await call('discord:disconnect', false); S.config = await call('config:get'); renderDiscordTab(body); };
  if ($('#dcForget')) $('#dcForget').onclick = async () => { S.discordBot = await call('discord:disconnect', true); S.config = await call('config:get'); renderDiscordTab(body); };
}

// ---------------------------------------------------------------- boot
async function refreshProps() {
  if (!S.config?.serverDir) return;
  S.props = await call('props:get').catch(() => S.props);
}

// ---------------------------------------------------------------- updates
function updateLine() {
  const u = S.update || {};
  switch (u.state) {
    case 'dev': return 'Running from source code, so updates are off.';
    case 'checking': return '<span class="spinner"></span> Checking for updates…';
    case 'downloading': return `<span class="spinner"></span> Downloading version ${esc(u.newVersion || '')}${u.percent ? ` · ${u.percent}%` : ''}…`;
    case 'ready': return `<span style="color:var(--accent)">Version ${esc(u.newVersion)} is ready to install.</span>`;
    case 'latest': return `You're on the latest version.${u.checkedAt ? ` <span class="faint">Checked ${timeAgo(u.checkedAt)}.</span>` : ''}`;
    case 'error': return `<span style="color:var(--warn)">${esc(u.error)}</span>`;
    default: return 'Checks for updates automatically.';
  }
}

function updateCard() {
  const u = S.update || {};
  return `<div class="row"><img src="logo.svg" style="width:42px;height:42px" alt=""/>
    <div class="grow"><div style="font-weight:620">Spawnpoint ${esc(u.version || S.info.version)}</div><div class="small muted" style="margin-top:4px" id="updLine">${updateLine()}</div></div>
    ${u.state === 'ready' ? `<button class="btn primary" data-upd="install">${icon('restart')} Restart and update</button>`
      : u.state === 'dev' ? '' : `<button class="btn" data-upd="check" ${u.state === 'checking' || u.state === 'downloading' ? 'disabled' : ''}>${icon('download')} Check for updates</button>`}
  </div>
  <div class="hint" style="margin-top:10px">New versions download in the background. If you don't restart straight away, the update installs next time you close Spawnpoint.</div>`;
}

async function installUpdate(btn) {
  if (!isStopped()) {
    const ok = await confirmBox({
      title: 'Restart to update?',
      body: 'Your Minecraft server will be stopped properly (the world is saved) and Spawnpoint will restart on the new version. Start the server again afterwards.',
      ok: 'Stop server and update',
    });
    if (!ok) return;
  }
  await attempt(() => call('update:install'), btn);
}

function wireUpdateButtons(root) {
  $$('[data-upd]', root).forEach((b) => (b.onclick = () => {
    if (b.dataset.upd === 'install') installUpdate(b);
    else attempt(() => call('update:check'), b);
  }));
}

function renderUpdate() {
  const u = S.update || {};
  const box = $('#updateBox');
  if (u.state === 'ready') {
    box.classList.remove('hidden');
    box.innerHTML = `<div class="upd-title">${icon('download')} Update ready</div>
      <div class="small muted">Version ${esc(u.newVersion)} has downloaded.</div>
      <button class="btn primary sm block" data-upd="install" style="margin-top:10px">${icon('restart')} Restart and update</button>`;
    wireUpdateButtons(box);
  } else if (u.state === 'downloading') {
    box.classList.remove('hidden');
    box.innerHTML = `<div class="small muted">Downloading update ${esc(u.newVersion || '')}…</div><div class="bar" style="margin-top:8px"><div style="width:${u.percent || 0}%"></div></div>`;
  } else {
    box.classList.add('hidden');
    box.innerHTML = '';
  }
  const card = $('#updCard');
  if (card) { card.innerHTML = updateCard(); wireUpdateButtons(card); }
}

function renderAll() {
  renderUpdate();
  renderNav();
  renderServerCard();
  renderPage();
  renderTask();
}

// Player heads come from mc-heads.net; hide the image if it can't load (offline, blocked).
document.addEventListener('error', (e) => {
  if (e.target?.classList?.contains('head')) e.target.style.visibility = 'hidden';
}, true);

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-ext]');
  if (a) { e.preventDefault(); call('shell:external', a.dataset.ext); }
});

async function boot() {
  const [info, config, status, port, update] = await Promise.all([call('app:info'), call('config:get'), call('server:status'), call('net:portStatus'), call('update:status')]);
  S.port = port;
  S.update = update;
  S.playit = await call('playit:status').catch(() => null);
  S.discordBot = await call('discord:status').catch(() => ({ state: 'off' }));
  call('perf:get').then((p) => (S.perf = p)).catch(() => {});
  S.info = info;
  S.config = config;
  S.busy = info.busy;
  const { lines, ...st } = status;
  S.status = st;
  lines.forEach((l) => LOG.push(l));
  await refreshProps();
  if (config.javaPath) call('java:detect').then((list) => { list.forEach((r) => (javaCache[r.path] = r)); if (S.page === 'dashboard') renderPage(); }).catch(() => {});

  window.sp.onLine(appendLine);
  window.sp.onState((st2) => {
    const prev = S.status;
    S.status = st2;
    renderServerCard();
    renderNav();
    const changed = prev.state !== st2.state || prev.restartPending !== st2.restartPending;
    if (S.page === 'dashboard') renderPage();
    else if (S.page === 'players' && (changed || prev.players?.join() !== st2.players?.join())) renderPage();
    else if (S.page === 'console' && changed) $('#cmd') && ($('#cmd').placeholder = st2.state === 'stopped' ? 'Start the server to send commands' : 'Type a command, e.g. say Hello, time set day, gamemode creative Steve');
    if (changed && st2.state === 'running') refreshProps();
    if (changed && st2.state === 'stopped' && st2.lastExit?.crashed && !st2.restartPending) toast('The server stopped unexpectedly. Check the console for the error.', 'err', 8000);
  });
  window.sp.onProgress((p) => { S.progress = p; renderTask(); });
  window.sp.onUpdate((u) => { S.update = u; renderUpdate(); });
  window.sp.onPlayit((p) => { S.playit = { ...p, enabled: S.playit?.enabled ?? S.config.playit?.enabled }; if (S.page === 'dashboard') rerenderPlayit(); });
  window.sp.onDiscordBot((b) => { S.discordBot = b; if (S.page === 'settings' && S.settingsTab === 'discord' && !$('#dcToken:focus')) renderPage(); });
  window.sp.onPerf((smp) => {
    S.perf.samples = [...(S.perf.samples || []), smp].slice(-720);
    if (S.page === 'performance') { $('#perfTiles').innerHTML = perfTiles(); drawPerfCharts(); }
  });
  window.sp.onPortStatus((p) => {
    S.port = { ...p, enabled: S.config.portForward?.enabled !== false };
    if (p.state === 'off' || p.state === 'opening') S.portCheck = null;
    if (S.page === 'dashboard') renderPage();
  });
  window.sp.onBusy((b) => { S.busy = b; if (!b) S.progress = null; renderTask(); });
  let raTimer = null;
  window.sp.onRemote?.(() => {
    if (S.page !== 'settings' || S.settingsTab !== 'remote' || $('#raPass')?.value || $('#raPass:focus') || $('#raPort:focus')) return;
    clearTimeout(raTimer);
    raTimer = setTimeout(() => { const b = $('#settingsBody'); if (b) renderRemoteTab(b); }, 400);
  });
  window.sp.onInstallLog((line) => {
    W.log.push(line);
    const lg = $('#instLog');
    if (lg) { lg.textContent += (lg.textContent ? '\n' : '') + line; lg.scrollTop = lg.scrollHeight; }
  });
  window.sp.onBackupsChanged(async () => {
    S.config = await call('config:get');
    if (S.page === 'backups') renderPage();
  });

  setInterval(() => {
    $$('[data-uptime]').forEach((el) => { if (S.status.startedAt) el.textContent = fmtDuration(Date.now() - S.status.startedAt); });
  }, 1000);

  renderAll();
  if (!config.installed) openWizard('new');
}

boot().catch((e) => {
  document.body.innerHTML = `<pre style="padding:30px;color:#f87171">Spawnpoint failed to start:\n${esc(e.stack || e.message)}</pre>`;
});
