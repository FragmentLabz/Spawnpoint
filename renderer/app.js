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

function confirmBox({ title, body, ok = 'Confirm', danger = false, cancel = 'Cancel' }) {
  return new Promise((resolve) => {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back"><div class="modal">
      <h3>${esc(title)}</h3><p>${body}</p>
      <div class="acts"><button class="btn ghost" data-r="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>
    </div></div>`;
    const done = (v) => { root.innerHTML = ''; document.removeEventListener('keydown', key); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
    document.addEventListener('keydown', key);
    root.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => done(b.dataset.r === '1')));
    $('.modal-back', root).onclick = (e) => e.target.classList.contains('modal-back') && done(false);
  });
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`Copied ${text}`, 'ok', 2000);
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
  page: 'dashboard',
  info: null,
  config: null,
  status: { state: 'stopped', players: [] },
  busy: null,
  progress: null,
  publicIp: null,
  port: null, // UPnP status from the main process
  portCheck: null, // {pending} | {result} | {error}
  update: null, // auto-update status from the main process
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
  renderNav();
  renderPage();
}

function renderPage() {
  const view = $('#view');
  const page = PAGES.find((p) => p.id === S.page);
  $('#pageTitle').textContent = page.label;
  $('#pageActions').innerHTML = '';
  view.className = 'view';
  view.onscroll = null;
  ({ dashboard: renderDashboard, console: renderConsole, players: renderPlayers, settings: renderSettings, backups: renderBackups })[S.page](view);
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

    <div class="card span-8">
      <div class="card-h"><h3>Connect</h3><div class="right"><span class="sub">port ${esc(port)}</span></div></div>
      <div class="connect-grid">
        <div>
          <div class="addr"><span class="lbl">LAN</span><span class="val grow">${lan ? esc(lanAddr) : 'No network'}</span>
            ${lanList.length > 1 ? `<button class="btn sm icon ghost" id="lanNext" title="Wrong address? Switch to this PC's other network (${esc(lanList.filter((x) => x !== lan).map((x) => `${x.address} · ${x.name}`).join(', '))})">${icon('restart')}</button>` : ''}
            ${lan ? `<button class="btn sm icon ghost" data-copy="${esc(lanAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          ${lan && lanList.length > 1 ? `<div class="hint" style="margin:6px 0 10px 2px">${esc(lan.name)}${lan.defaultRoute ? '' : ''} · not right? Press ↻ to try the next network, or run <span class="mono">ipconfig</span>.</div>` : ''}
          <div class="addr"><span class="lbl">Public</span><span class="val grow" id="pubIp">${pubIp ? esc(pubAddr) : '<a id="showPub">Show public address</a>'}</span>
            ${pubIp ? `<button class="btn sm icon ghost" data-copy="${esc(pubAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          <p class="hint" style="margin:12px 0 0">People on your Wi-Fi use the LAN address. Friends anywhere else use the public one, which only works once the port is open.</p>
        </div>
        <div class="pf">${portPanel(port)}</div>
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

    <div class="card span-12">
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
  $('#copyLog').onclick = () => navigator.clipboard.writeText(LOG.map((l) => l.text).join('\n')).then(() => toast('Log copied', 'ok', 2000));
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
    </div><div id="settingsBody"></div>`;
  $$('[data-tab]', view).forEach((b) => (b.onclick = () => { S.settingsTab = b.dataset.tab; renderSettings(view); }));
  const body = $('#settingsBody');
  if (S.settingsTab === 'server') renderPropsTab(body);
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
        <button class="btn ghost" id="openDir">${icon('folder')} Open folder</button>
      </div>
      <div class="hint" style="margin-top:10px">Changing version keeps your world, settings and player lists. Back up first if you're jumping a big version, since worlds can't be downgraded.</div>
    </div>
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
        <button class="btn ghost" id="browseJava">${icon('folder')} Browse for java.exe</button></div>`;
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
  $('#pageActions').innerHTML = `<button class="btn" id="openBk">${icon('folder')} Open folder</button><button class="btn primary" id="newBk">${icon('plus')} Back up now</button>`;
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
        <div class="field grow"><label>Backup folder</label><div class="row"><input class="input mono" readonly value="${esc(data.dir)}"/><button class="btn" id="bkDir">Change</button></div></div>
      </div>
      <div class="hint" style="margin-top:10px">Backups zip your world (overworld, Nether and End). They're safe to take while people are playing. The server pauses saving for a moment.</div>
    </div>
    <div class="card" style="padding:8px 8px 4px">
      ${data.items.length ? `<table class="table"><thead><tr><th>Backup</th><th>Type</th><th>Size</th><th></th></tr></thead><tbody>
        ${data.items.map((x) => `<tr><td><div style="font-weight:560">${fmtDate(x.mtime)}</div><div class="mono small faint">${esc(x.name)}</div></td>
          <td><span class="tag ${x.kind}">${x.kind === 'pre-restore' ? 'Before restore' : x.kind === 'auto' ? 'Automatic' : 'Manual'}</span></td>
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
    const d = await attempt(() => call('dialog:folder', { title: 'Choose where backups go', defaultPath: data.dir }));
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
    <div class="row"><input class="input mono" id="dirIn" value="${esc(W.dir)}" spellcheck="false"/><button class="btn" id="dirBrowse">${icon('folder')} Browse</button></div>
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
        <button class="btn ghost" id="browseJava">${icon('folder')} Browse for java.exe</button>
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
    <div class="row"><input class="input mono" id="impDir" value="${esc(W.dir || '')}" placeholder="C:\\Users\\you\\my-server" readonly/><button class="btn primary" id="impBrowse">${icon('folder')} Choose folder</button></div>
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
    const d = await attempt(() => call('dialog:folder', { title: 'Choose your server folder' }));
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
  window.sp.onPortStatus((p) => {
    S.port = { ...p, enabled: S.config.portForward?.enabled !== false };
    if (p.state === 'off' || p.state === 'opening') S.portCheck = null;
    if (S.page === 'dashboard') renderPage();
  });
  window.sp.onBusy((b) => { S.busy = b; if (!b) S.progress = null; renderTask(); });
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
