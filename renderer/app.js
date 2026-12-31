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
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  menu: '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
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
  vanilla: { name: 'Vanilla', icon: 'cube', desc: 'The official server from Mojang. Pure Minecraft, no mods or plugins.', addons: null, snapshots: true },
  paper: { name: 'Paper', icon: 'send', desc: 'Fast, optimised server that runs Bukkit and Spigot plugins.', addons: 'plugins' },
  fabric: { name: 'Fabric', icon: 'layers', desc: 'Lightweight mod loader. Great for performance mods and vanilla+ packs.', addons: 'mods', snapshots: true },
  forge: { name: 'Forge', icon: 'hammer', desc: 'The classic mod loader, used by most older and big modpacks.', addons: 'mods' },
  neoforge: { name: 'NeoForge', icon: 'flame', desc: 'Modern fork of Forge that most new modpacks use.', addons: 'mods' },
};

const typeTile = (type, cls = '', style = '') => {
  const t = TYPES[type] || TYPES.vanilla;
  return `<div class="type-tile ${cls}" style="${style}">${icon(t.icon)}</div>`;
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
  playersTab: 'manage',
  crash: null,
  mods: null, // installed list
  modUpdates: null,
  modSearch: { query: '', index: 'relevance', results: null, kind: 'mod' },
  packSource: 'modrinth', // Modpacks tab: 'modrinth' or 'ftb'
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
  { id: 'mods', label: 'Mods', icon: 'puzzle', gap: true },
  { id: 'extras', label: 'Extras', icon: 'sparkles' },
  { id: 'files', label: 'Files', icon: 'folder' },
  { id: 'performance', label: 'Performance', icon: 'activity', gap: true },
  { id: 'backups', label: 'Backups', icon: 'archive' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
];

const installed = () => S.config?.installed;
const isRunning = () => S.status.state === 'running';
const isStopped = () => S.status.state === 'stopped';
function stateKey() {
  const st = S.status;
  if (st.state === 'stopped' && st.restartPending) return 'starting';
  if (st.state === 'stopped' && S.sleep?.state === 'asleep') return 'asleep';
  if (st.state === 'stopped' && st.lastExit?.crashed) return 'crashed';
  return st.state;
}
function stateLabel() {
  const st = S.status;
  if (st.state === 'stopped' && st.restartPending) return 'Restarting soon';
  return { running: 'Online', starting: 'Starting…', stopping: 'Stopping…', stopped: 'Offline', crashed: 'Crashed', asleep: 'Asleep' }[stateKey()];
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
      if (S.sleep?.state === 'asleep') return `<button class="btn primary ${size}" data-act="start">${icon('play')} Wake up</button>`;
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
    return `${p.gap ? '<div class="nav-gap"></div>' : ''}<button class="nav-item ${S.page === p.id ? 'active' : ''}" ${S.page === p.id ? 'aria-current="page"' : ''} data-page="${p.id}">${icon(p.icon)}<span>${p.label}</span>${count}</button>`;
  }).join('');
  $$('#nav [data-page]').forEach((b) => (b.onclick = () => go(b.dataset.page)));
  renderPhoneNav();
}

// Phones: a tab bar at the bottom instead of the sidebar (CSS shows it on narrow screens only).
const PHONE_TABS = ['dashboard', 'console', 'players', 'extras'];
function renderPhoneNav() {
  let bar = $('#phoneNav');
  if (!bar) {
    bar = document.createElement('nav');
    bar.id = 'phoneNav';
    bar.className = 'phone-nav';
    document.body.appendChild(bar);
  }
  const more = !PHONE_TABS.includes(S.page);
  bar.innerHTML = PHONE_TABS.map((id) => {
    const p = PAGES.find((x) => x.id === id);
    const n = id === 'players' && S.status.players?.length ? `<span class="pn-count">${S.status.players.length}</span>` : '';
    return `<button class="pn-item ${S.page === id ? 'active' : ''}" data-pn="${id}">${icon(p.icon)}<span>${p.label}</span>${n}</button>`;
  }).join('') + `<button class="pn-item ${more ? 'active' : ''}" id="pnMore">${icon('menu')}<span>More</span></button>`;
  $$('[data-pn]', bar).forEach((b) => (b.onclick = () => go(b.dataset.pn)));
  $('#pnMore', bar).onclick = openPhoneMore;
}

function openPhoneMore() {
  const root = $('#modalRoot');
  const rest = PAGES.filter((p) => !PHONE_TABS.includes(p.id));
  root.innerHTML = `<div class="modal-back sheet-back"><div class="sheet">
    <div class="sheet-pages">${rest.map((p) => `<button class="nav-item ${S.page === p.id ? 'active' : ''}" data-sheet="${p.id}">${icon(p.icon)}<span>${p.id === 'mods' && installed()?.type === 'paper' ? 'Plugins' : p.label}</span></button>`).join('')}</div>
    ${REMOTE ? `<div class="sheet-foot"><span class="small muted grow">Signed in to <b>${esc(window.sp.pcName || 'your PC')}</b></span><button class="btn sm ghost" id="sheetOut">Sign out</button></div>` : ''}
  </div></div>`;
  const close = () => (root.innerHTML = '');
  $('.sheet-back', root).onclick = (e) => e.target.classList.contains('sheet-back') && close();
  $$('[data-sheet]', root).forEach((b) => (b.onclick = () => { close(); go(b.dataset.sheet); }));
  if ($('#sheetOut')) $('#sheetOut').onclick = () => window.sp.signOut();
}

function renderServerCard() {
  const el = $('#serverCard');
  const n = S.status.players?.length || 0;
  const max = S.status.maxPlayers;
  const sub = isRunning() ? `Online, ${n}${max ? ` of ${max}` : ''} playing` : isAsleep() ? 'Asleep until someone joins' : installed() ? stateLabel() : 'Set one up to get started';
  el.innerHTML = `
    <div class="sc-id"><div class="dot ${stateKey()}"></div>
      <div class="grow"><div class="sc-name">${esc(serverTitle())}</div><div class="sc-sub">${esc(sub)}</div></div></div>
    <div class="sc-acts">${installed() ? controlButtons() : ''}</div>`;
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
  if (S.page === 'files' && page !== 'files' && F.open?.dirty && !confirm(`You haven't saved ${F.open.path}. Leave anyway?`)) return;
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
  $('#pageHead').classList.toggle('quiet', page.id === 'dashboard');
  view.className = 'view';
  view.onscroll = null;
  ({ dashboard: renderDashboard, console: renderConsole, players: renderPlayers, mods: renderMods, extras: renderExtras, files: renderFiles, performance: renderPerformance, settings: renderSettings, backups: renderBackups })[S.page](view);
}

// ---------------------------------------------------------------- the platform
let platSeen = new Set();
/** The server drawn as a floor with one tile per player slot. Everyone online is a block standing on it. */
function platformSVG({ slots, players, state }) {
  const n = Math.max(4, Math.min(30, slots), Math.min(30, players.length));
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const X = 40, Y = 21, H = 40; // half a tile across, half a tile deep, block height
  const at = (c, r) => [(c - r) * X, (c + r) * Y];
  const poly = (cls, pts) => `<polygon class="${cls}" points="${pts.map((p) => p.map((v) => +v.toFixed(1)).join()).join(' ')}"/>`;
  const box = (cx, cy, k, h, cls) => {
    const x = X * k, y = Y * k;
    return poly(`${cls}1`, [[cx - x, cy], [cx, cy + y], [cx, cy + y + h], [cx - x, cy + h]])
      + poly(`${cls}2`, [[cx + x, cy], [cx, cy + y], [cx, cy + y + h], [cx + x, cy + h]])
      + poly(`${cls}0`, [[cx, cy - y], [cx + x, cy], [cx, cy + y], [cx - x, cy]]);
  };
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (r * cols + c < n) cells.push({ c, r });
  // People gather in the middle first.
  const mid = [...cells].sort((a, b) => Math.hypot(a.c - (cols - 1) / 2, a.r - (rows - 1) / 2) - Math.hypot(b.c - (cols - 1) / 2, b.r - (rows - 1) / 2) || a.r - b.r || a.c - b.c);
  players.slice(0, n).forEach((name, i) => { mid[i].name = name; });
  const floor = cells.map(({ c, r }) => {
    const [x, y] = at(c, r);
    const sunk = state === 'crashed' && (c * 7 + r * 5) % 6 === 1 ? 16 : 0; // a few tiles give way
    return `<g style="--i:${c + r}">${box(x, y + sunk, 0.93, 9, 't').replace('class="t0"', `class="t0" style="animation-delay:${(c + r) * 0.11}s"`)}</g>`;
  }).join('');
  const blocks = cells.filter((k) => k.name).map(({ c, r, name }) => {
    const [x, y] = at(c, r);
    const k = 0.66, w = X * k, d = Y * k, top = y - H;
    const face = `<image class="head" href="https://mc-heads.net/avatar/${encodeURIComponent(name)}/56" width="1" height="1" preserveAspectRatio="none" transform="matrix(${w} ${d} 0 ${H} ${x - w} ${top})"/>`;
    return `<g class="${platSeen.has(name) ? '' : 'drop'}"><title>${esc(name)}</title>${box(x, top, k, H, 'b')}${face}</g>`;
  }).join('');
  if (state !== 'stopped' || !players.length) platSeen = new Set(players);
  const left = -(rows - 1) * X - X, width = (cols + rows) * X;
  return `<svg viewBox="${left} ${-Y - H - 14} ${width} ${(cols + rows) * Y + H + 34}" role="img" aria-label="${players.length} of ${esc(slots)} player spots taken">${floor}${blocks}</svg>`;
}

// ---------------------------------------------------------------- dashboard
function renderDashboard(view) {
  const i = installed();
  if (!i) {
    view.innerHTML = `<div class="welcome"><div>
      <h2>Set up your server</h2>
      <p class="muted" style="margin:0 0 26px;max-width:44ch">Pick a server type and version, and Spawnpoint downloads and installs everything for you.</p>
      <div class="row" style="flex-wrap:wrap"><button class="btn primary lg" id="dashSetup">${icon('plus')} New server</button>
      <button class="btn lg" id="dashImport">${icon('import')} Use an existing folder</button></div></div>
      <div class="plat">${platformSVG({ slots: 20, players: [], state: 'stopped' })}</div></div>`;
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
  const loader = i.loaderVersion ? `${t.name === 'Paper' ? 'build' : 'loader'} ${i.loaderVersion}` : '';
  const lastBackup = S.config.lastBackupAt;
  const withPort = (ip) => `${ip}${port === '25565' ? '' : ':' + port}`;
  const lanAddr = lan ? withPort(lan.address) : '';
  // The router tells us its public IP when UPnP works, so no need to look it up.
  const routerIp = S.port?.state === 'open' && S.port.externalIp && !S.port.cgnat ? S.port.externalIp : null;
  const pubIp = S.publicIp || routerIp;
  const pubAddr = pubIp ? withPort(pubIp) : '';
  // The one address worth giving out: whichever reaches the most people right now.
  const best = S.playit?.enabled && S.playit.address ? { addr: S.playit.address, who: 'Friends anywhere join at' }
    : pubIp && (routerIp || S.portCheck?.result?.reachable) ? { addr: pubAddr, who: 'Friends anywhere join at' }
    : lan ? { addr: lanAddr, who: 'People on your Wi-Fi join at' } : null;

  view.innerHTML = `
  <section class="hero">
    <div>
      <h2 class="hero-state ${stateLabel().length > 9 ? 'long' : ''}">${esc(stateLabel())}</h2>
      <div class="hero-sub">
        ${motd ? `<div class="motd sel">${esc(motd.replace(/§./g, ''))}</div>` : ''}
        <div>${esc(serverTitle())}${loader ? `, ${esc(loader)}` : ''}${st.startedAt && st.state !== 'stopped' ? `, up <span data-uptime>${fmtDuration(Date.now() - st.startedAt)}</span>` : ''}</div>
      </div>
      ${best ? `<div class="join"><div class="join-l">${best.who}</div>
        <div class="join-row"><div class="val"><span>${esc(best.addr)}</span></div><button class="btn primary" data-copy="${esc(best.addr)}">${icon('copy')} Copy</button></div></div>` : ''}
    </div>
    <div class="plat ${stateKey()}">${platformSVG({ slots: +max || 20, players: isRunning() ? st.players || [] : [], state: stateKey() })}
      <div class="plat-cap">${isRunning() ? (n ? `${n} of ${esc(max)} spots taken` : `Nobody on yet, ${esc(max)} spots free`) : `Room for ${esc(max)}`}</div></div>
  </section>
  <div class="grid dash">
    ${crashCard()}

    <div class="card span-12">
      <div class="card-h"><h3>Ways to join</h3><div class="right"><span class="sub">Port ${esc(port)}</span></div></div>
      <div class="connect-grid three">
        <div>
          <div class="addr"><span class="lbl">Wi-Fi</span><span class="val grow">${lan ? esc(lanAddr) : 'No network'}</span>
            ${lanList.length > 1 ? `<button class="btn sm icon ghost" id="lanNext" title="Wrong address? Switch to this PC's other network (${esc(lanList.filter((x) => x !== lan).map((x) => `${x.address} · ${x.name}`).join(', '))})">${icon('restart')}</button>` : ''}
            ${lan ? `<button class="btn sm icon ghost" data-copy="${esc(lanAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          ${lan && lanList.length > 1 ? `<div class="hint" style="margin:6px 0 10px 2px">${esc(lan.name)}${lan.defaultRoute ? '' : ''} · not right? Press ↻ to try the next network, or run <span class="mono">ipconfig</span>.</div>` : ''}
          <div class="addr"><span class="lbl">Public</span><span class="val grow" id="pubIp">${pubIp ? esc(pubAddr) : '<a id="showPub">Show public address</a>'}</span>
            ${pubIp ? `<button class="btn sm icon ghost" data-copy="${esc(pubAddr)}" title="Copy">${icon('copy')}</button>` : ''}</div>
          ${S.playit?.enabled && S.playit.address ? `<div class="addr"><span class="lbl">playit.gg</span><span class="val grow">${esc(S.playit.address)}</span>
            <button class="btn sm icon ghost" data-copy="${esc(S.playit.address)}" title="Copy">${icon('copy')}</button></div>` : ''}
          <p class="hint" style="margin:12px 0 0">People on your Wi-Fi use the Wi-Fi address. Friends anywhere else use ${S.playit?.enabled && S.playit.address ? 'the playit address (or the public one once the port is open)' : 'the public one, which only works once the port is open'}.</p>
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
      <div class="card-h"><h3>Console</h3><div class="right"><button class="btn sm ghost" id="openConsole">Open console</button></div></div>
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
  wireCrash(view);
  const cc = $('.crash-card', view);
  if (cc) wireControls(cc);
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
      <div class="search" style="width:280px">${icon('search')}<input class="input" id="logFilter" placeholder="Filter log" value="${esc(S.filter)}"/></div>
      <label class="row small muted" style="gap:8px;margin-left:8px;cursor:pointer"><span class="switch"><input type="checkbox" id="autoscroll" ${S.autoscroll ? 'checked' : ''}/><span></span></span>Auto-scroll</label>
      <div style="margin-left:auto" class="row">
        <button class="btn sm ghost" id="copyLog">${icon('copy')} Copy</button>
        <button class="btn sm ghost" id="clearLog">${icon('trash')} Clear</button>
      </div>
    </div>
    <div class="log" id="log"></div>
    <div class="console-input">
      <div class="prompt"><span>/</span><input class="input" id="cmd" placeholder="${isRunning() || S.status.state === 'starting' ? 'Type a command, e.g. say Hello, time set day, gamemode creative Steve' : 'Start the server to send commands'}" autocomplete="off" spellcheck="false"/></div>
      <button class="btn primary" id="sendCmd">${icon('send')} Send</button>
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
  $('#pageActions').innerHTML = `<div class="tabs seg" style="margin:0"><button class="tab ${S.playersTab !== 'stats' ? 'active' : ''}" data-ptab="manage">${icon('users')} Manage</button><button class="tab ${S.playersTab === 'stats' ? 'active' : ''}" data-ptab="stats">${icon('trophy')} Stats</button></div>`;
  $$('[data-ptab]').forEach((b) => (b.onclick = () => { S.playersTab = b.dataset.ptab; renderPage(); }));
  if (S.playersTab === 'stats') return renderPlayerStats(view);
  view.innerHTML = '<div class="empty"><span class="spinner"></span></div>';
  const [lists, p] = await Promise.all([attempt(() => call('players:lists')), attempt(() => call('props:get'))]);
  if (S.page !== 'players' || S.playersTab === 'stats' || !lists) return;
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
          <div class="acts"><button class="btn sm" data-pact="${removeAct}" data-name="${esc(e.name)}">${removeLabel}</button></div></div>`).join('')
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
  view.innerHTML = `<div class="tabs settings-tabs">
      <button class="tab ${S.settingsTab === 'server' ? 'active' : ''}" data-tab="server">Server properties</button>
      <button class="tab ${S.settingsTab === 'launcher' ? 'active' : ''}" data-tab="launcher">Launcher</button>
      <button class="tab ${S.settingsTab === 'background' ? 'active' : ''}" data-tab="background">Background & restarts</button>
      <button class="tab ${S.settingsTab === 'discord' ? 'active' : ''}" data-tab="discord">Discord</button>
      <button class="tab ${S.settingsTab === 'remote' ? 'active' : ''}" data-tab="remote">Remote access</button>
    </div><div id="settingsBody"></div>`;
  $$('[data-tab]', view).forEach((b) => (b.onclick = () => { S.settingsTab = b.dataset.tab; renderSettings(view); }));
  const bar = $('.settings-tabs', view); // phones scroll this bar sideways
  bar.scrollLeft = $('.tab.active', bar).offsetLeft - bar.offsetLeft - 16;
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
      <div class="card"><table class="table props-table"><tbody>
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
      <div class="row">${typeTile(i.type)}<div class="grow"><div style="font-weight:500">${esc(serverTitle())}${i.loaderVersion ? ` <span class="muted" style="font-weight:400">· ${esc(i.loaderVersion)}</span>` : ''}</div>
        <div class="mono small faint sel" style="margin-top:4px;word-break:break-all">${esc(c.serverDir)}</div></div></div>
      <div class="row" style="margin-top:14px;flex-wrap:wrap">
        <button class="btn" id="reinstall">${icon('download')} Change version or type</button>
        ${i.type !== 'vanilla' ? `<button class="btn" id="toUpgrade">${icon('update')} Upgrade check</button>` : ''}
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
  if ($('#toUpgrade')) $('#toUpgrade').onclick = () => { S.modsTab = 'upgrade'; go('mods'); };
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
    <div class="card" style="margin-bottom:32px">
      <div class="row" style="gap:18px;flex-wrap:wrap">
        <label class="row" style="gap:12px;cursor:pointer"><span class="switch"><input type="checkbox" id="bkAuto" ${b.auto ? 'checked' : ''}/><span></span></span>
          <div><div style="font-weight:500">Automatic backups</div><div class="hint">Only while the server is running</div></div></label>
        <div class="field" style="width:150px"><label>Every</label><select class="input" id="bkEvery">${[1, 2, 3, 6, 12, 24].map((h) => `<option value="${h}" ${b.intervalHours === h ? 'selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`).join('')}</select></div>
        <div class="field" style="width:150px"><label>Keep newest</label><input class="input" type="number" id="bkKeep" min="1" max="200" value="${b.keep}"/></div>
        <div class="field grow"><label>Backup folder</label><div class="row"><input class="input mono" id="bkDirIn" ${REMOTE ? 'spellcheck="false"' : 'readonly'} value="${esc(data.dir)}"/><button class="btn" id="bkDir">${REMOTE ? 'Save' : 'Change'}</button></div></div>
      </div>
      <div class="hint" style="margin-top:10px">Backups zip your world (overworld, Nether and End). They're safe to take while people are playing. The server pauses saving for a moment.</div>
    </div>
    <div class="card">
      ${data.items.length ? `<table class="table"><thead><tr><th>Backup</th><th>Type</th><th>Size</th><th></th></tr></thead><tbody>
        ${data.items.map((x) => `<tr><td><div style="font-weight:500">${fmtDate(x.mtime)}</div><div class="mono small faint">${esc(x.name)}</div></td>
          <td><span class="tag ${x.kind}">${x.kind === 'pre-restore' ? 'Before restore' : x.kind === 'pre-reset' ? 'Before reset' : x.kind === 'pre-upgrade' ? 'Before upgrade' : x.kind === 'auto' ? 'Automatic' : 'Manual'}</span></td>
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
      <img src="logo.svg" class="brand-logo" alt=""/><b>${W.mode === 'new' ? (W.cancellable ? 'Change server' : 'New server') : 'Use an existing server'}</b>
      ${W.cancellable && !W.installing ? '<button class="btn ghost sm" id="wizCancel" style="margin-left:auto">Cancel</button>' : ''}
    </div>
    <div class="wiz-side"><div class="steps">${steps.map((s, i) => `<div class="step-pill ${i + 1 === W.step ? 'on' : i + 1 < W.step ? 'done' : ''}"><b>${i + 1 < W.step ? icon('check') : i + 1}</b>${s}</div>`).join('')}</div></div>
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
    <h2 class="wiz-h">${typeTile(W.type, '', 'display:inline-grid;width:38px;height:38px;vertical-align:-7px;margin-right:12px')}${t.name}: pick a version</h2>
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
    <div class="section-title">Java ${req ? `<span class="muted" style="font-weight:400;font-size:13.5px">needs Java ${req}${req >= 16 ? ' or newer' : ''}</span>` : ''}</div>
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
  const grid = [0.25, 0.5, 0.75].map((f) => `<line x1="0" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#2b2b2b" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('');
  const ml = maxLine !== null ? `<line x1="0" x2="${W}" y1="${y(maxLine)}" y2="${y(maxLine)}" stroke="#f4877b" stroke-dasharray="4 4" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".6"/>` : '';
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
  view.innerHTML = `<div id="perfTiles">${perfTiles()}</div><div class="grid dash" id="perfCharts"></div>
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
  el.innerHTML = card('CPU', chartSVG(s, 'cpu', { max: 100, color: '#f4f4f4', unit: '%', rangeMin: r }))
    + card('Memory', chartSVG(s, 'memMB', { max: Math.round(S.config.ramMaxMB * 1.1), color: '#f4f4f4', fmt: (v) => fmtMB(Math.round(v)), maxLine: S.config.ramMaxMB, rangeMin: r }))
    + card('TPS', chartSVG(s, 'tps', { max: 20, color: '#f4f4f4', rangeMin: r }))
    + card('Players', chartSVG(s, 'players', { max: maxP, color: '#f4f4f4', rangeMin: r }));
}

// ---------------------------------------------------------------- mods
const fmtNum = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const modIcon = (url) => (url ? `<img class="mod-icon" src="${esc(url)}" alt="" loading="lazy"/>` : `<div class="mod-icon blank">${icon('puzzle')}</div>`);

function renderMods(view) {
  if (!installed()) return renderNeedsSetup(view);
  const type = installed().type;
  const supported = type !== 'vanilla';
  const word = type === 'paper' ? 'plugin' : 'mod';
  const friendsOk = ['fabric', 'forge', 'neoforge'].includes(type);
  if (!supported && S.modsTab !== 'packs') S.modsTab = 'packs';
  if (S.modsTab === 'friends' && !friendsOk) S.modsTab = 'installed';
  $('#pageActions').innerHTML = supported ? `
    <button class="btn" id="modImport" title="A Modrinth .mrpack, or a server pack .zip from CurseForge or ATM">${icon('download')} Import modpack file</button>
    <button class="btn pc-only" id="modFolder">${icon('folder')} Open folder</button>` : `<button class="btn" id="modImport" title="A Modrinth .mrpack, or a server pack .zip from CurseForge or ATM">${icon('download')} Import modpack file</button>`;
  view.innerHTML = `
    ${!supported ? `<div class="banner info">${icon('info')}<div>Vanilla servers can't load mods or plugins. Pick a <b>modpack</b> below to switch over automatically, or <a id="toFabric">switch to Fabric</a> (your world is kept) and add mods one by one.</div></div>` : ''}
    ${S.modsChanged && !isStopped() ? `<div class="banner warn">${icon('alert')}<div class="grow">Restart the server to load your ${word} changes.</div><button class="btn sm" id="modRestart">${icon('restart')} Restart now</button></div>` : ''}
    <div class="tab-line">
      <div class="tabs">
        ${supported ? `<button class="tab ${S.modsTab === 'installed' ? 'active' : ''}" data-mtab="installed">Installed${S.mods ? ` (${S.mods.items.length})` : ''}</button>
        <button class="tab ${S.modsTab === 'browse' ? 'active' : ''}" data-mtab="browse">Browse ${word}s</button>` : ''}
        <button class="tab ${S.modsTab === 'packs' ? 'active' : ''}" data-mtab="packs">Modpacks</button>
        ${friendsOk ? `<button class="tab ${S.modsTab === 'friends' ? 'active' : ''}" data-mtab="friends">${icon('gift')} For friends</button>` : ''}
        ${supported ? `<button class="tab ${S.modsTab === 'upgrade' ? 'active' : ''}" data-mtab="upgrade">${icon('update')} Upgrade check</button>` : ''}
      </div>
      <div class="grow"></div>
      <span class="small faint">${S.modsTab === 'packs' ? 'Modrinth · FTB · CurseForge server packs' : S.modsTab === 'friends' || S.modsTab === 'upgrade' ? `${esc(TYPES[type].name)} ${esc(installed().mcVersion || '')}` : `from <a data-ext="https://modrinth.com">Modrinth</a> · for ${esc(TYPES[type].name)} ${esc(installed().mcVersion || '')}`}</span>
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
  else if (S.modsTab === 'friends') renderFriendsPack(body);
  else if (S.modsTab === 'upgrade') renderUpgrade(body);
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
    <div class="card">
      <div class="row" style="padding-bottom:12px">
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
      <div class="grow"><div style="font-weight:500">Got a pack from CurseForge or ATM?</div>
        <div class="hint" style="margin-top:3px">On the pack's CurseForge page open <b>Files</b>, click the version you want, and download the <b>Server Pack</b> (under Additional Files). Then import that .zip here. Spawnpoint sets up the right loader and version.</div></div>
      <div class="row" style="flex-shrink:0"><button class="btn sm ghost" data-ext="https://www.curseforge.com/minecraft/search?class=modpacks">${icon('external')} CurseForge</button>
        <button class="btn sm primary" id="cfImport">${icon('download')} Import server pack</button></div>
    </div>
    <div class="tabs" style="margin:18px 0 14px">
      <button class="tab ${S.packSource === 'modrinth' ? 'active' : ''}" data-psrc="modrinth">Modrinth</button>
      <button class="tab ${S.packSource === 'ftb' ? 'active' : ''}" data-psrc="ftb">FTB</button>
    </div>`;
  const isFtb = kind === 'modpack' && S.packSource === 'ftb';
  body.innerHTML = cfCard + `
    <div class="row" style="margin-bottom:14px">
      <div class="search grow">${icon('search')}<input class="input" id="modQ" placeholder="Search ${isFtb ? 'FTB packs' : kind === 'modpack' ? 'server modpacks' : `${word}s`}…" value="${esc(q.query)}"/></div>
      <select class="input" id="modSort" style="width:190px${isFtb ? ';display:none' : ''}">${[['relevance', 'Most relevant'], ['downloads', 'Most downloaded'], ['updated', 'Recently updated'], ['newest', 'Newest']].map(([v, l]) => `<option value="${v}" ${q.index === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <div id="modResults"><div class="empty"><span class="spinner"></span></div></div>`;
  const run = async () => {
    const res = $('#modResults');
    if (!res) return;
    const asked = q.query;
    const r = await (isFtb ? call('ftb:search', asked) : call('mods:search', { query: asked, index: q.index, kind })).catch((e) => ({ error: e.message }));
    if (!res.isConnected || asked !== q.query) return; // a newer search is on its way
    if (r.error) { res.innerHTML = `<div class="banner err">${icon('alert')}<div>${esc(r.error)}</div></div>`; return; }
    q.results = r;
    if (isFtb) {
      const mine = installed()?.pack?.source === 'ftb' ? installed().pack.packId : null;
      res.innerHTML = r.hits.length ? `<div class="mod-grid">${r.hits.map((h) => `
        <div class="card mod-card">
          <div class="row" style="align-items:flex-start">${modIcon(h.iconUrl)}
            <div class="grow" style="min-width:0"><div class="mod-title">${esc(h.title)}</div><div class="mod-sub">by ${esc(h.author)}</div></div></div>
          <p class="mod-desc">${esc(h.description)}</p>
          <div class="row"><span class="small faint grow">${esc(h.label)}</span>
            <button class="btn sm primary" data-ftb="${esc(h.id)}">${icon('download')} ${h.id === mine ? 'Update or reinstall' : 'Install'}</button></div>
        </div>`).join('')}</div>` : `<div class="empty" style="padding:40px">Nothing found${asked ? ` for “${esc(asked)}”` : ''}.</div>`;
      $$('[data-ftb]', res).forEach((b) => (b.onclick = () => installPackFlow({ ftbId: Number(b.dataset.ftb) })));
      return;
    }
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
  $$('[data-psrc]', body).forEach((b) => (b.onclick = () => { S.packSource = b.dataset.psrc; q.query = ''; renderModBrowse(body, word, kind); }));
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
  if (pack.kind === 'ftb') return installFtbFlow(pack);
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

async function installFtbFlow(pack) {
  const i = pack.info;
  const typeName = (t) => TYPES[t]?.name || t;
  const tight = i.recommendedMB && pack.ramMB < i.recommendedMB;
  const answer = await confirmBox({
    title: `Install ${i.name}?`,
    body: `<b>${esc(i.name)}</b> ${esc(i.version)} · ${esc(typeName(i.loader))} ${esc(i.mcVersion)}${i.serverFiles ? ` · ${i.serverFiles} mods` : ''}<br/><br/>
      ${pack.matches ? '' : `Your server will switch from <b>${esc(typeName(pack.current?.type))} ${esc(pack.current?.mcVersion || '')}</b> to <b>${esc(typeName(i.loader))} ${esc(i.mcVersion)}</b>. `}Your current mods move to a backup folder, and the pack's configs replace any with the same name. Your server.properties is kept.<br/><br/>
      ${pack.ramMB > S.config.ramMaxMB ? `Server memory goes up from ${fmtMB(S.config.ramMaxMB)} to <b>${fmtMB(pack.ramMB)}</b>. ` : ''}${tight ? `<span style="color:var(--warn)">FTB recommends ${fmtMB(i.recommendedMB)}, but this PC only has ${fmtMB(pack.totalMemMB)} in total, so it may struggle.</span> ` : ''}
      Everyone joining needs <b>${esc(i.name)} ${esc(i.version)}</b> in their launcher, such as the FTB App. This is a big download, so it can take a while.
      ${pack.hasWorld && pack.samePack ? '<br/><br/>Your world is kept. <b>Back it up first</b> in case the new version changes something.' : ''}`,
    ok: 'Install',
    ...(pack.hasWorld && !pack.samePack ? { checkbox: 'Start a new world. Recommended, because worlds from another pack often break. Your old one is kept in the server folder.', checked: true } : {}),
  });
  const ok = typeof answer === 'object' ? answer.ok : answer;
  if (!ok) return;
  try {
    const r = await call('mods:installPack', { id: pack.id, freshWorld: typeof answer === 'object' && answer.checked });
    S.config = r.config;
    S.mods = null;
    S.modUpdates = null;
    S.modsTab = 'installed';
    toast(`${r.name} installed. Start the server when you're ready. The first start can take several minutes.`, 'ok', 9000);
    renderAll();
  } catch (e) {
    toast(e.message, 'err', 10000);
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
    ${bg.startWithWindows && bg.autoStartServer ? `<div class="hint" style="margin-top:10px">${icon('check', 'style="width:13px;height:13px;vertical-align:-2px;color:var(--ok)"')} The server will come back on its own after the PC restarts.</div>` : ''}

    <div class="section-title">Daily restart</div>
    <div class="card">
      <label class="row" style="gap:12px;cursor:pointer"><span class="switch"><input type="checkbox" id="scOn" ${sc.enabled ? 'checked' : ''}/><span></span></span>
        <div class="grow"><div style="font-weight:500">Restart the server every day</div><div class="hint">Keeps long-running servers smooth. Players get warnings in chat 10, 5, 2 and 1 minutes before, then a countdown.</div></div></label>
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

// ---------------------------------------------------------------- 1.7: crash explainer
/** Plain text from the main process with **bold** and `code` → safe HTML. */
function md(s) {
  return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<span class="mono">$1</span>');
}

function crashCard() {
  const c = S.crash;
  if (!c) return '';
  const when = fmtTime(c.at);
  const sub = c.recovered ? `Crashed at ${when}, then started again` : S.status.restartPending ? `Crashed at ${when} · restarting automatically` : `Crashed at ${when}`;
  const done = S.crashDone || {};
  return `<div class="card span-12 crash-card ${c.recovered ? 'recovered' : ''}">
    <div class="crash-h">
      <div class="crash-ic">${icon('alert')}</div>
      <div class="grow"><div class="crash-title">${esc(c.title)}</div><div class="crash-sub">${esc(sub)}${c.reportFile ? ` · crash report <span class="mono">${esc(c.reportFile)}</span>` : ''}</div></div>
      <button class="btn sm ghost icon" id="crashX" title="Dismiss">${icon('x')}</button>
    </div>
    <div class="crash-detail">${md(c.detail)}</div>
    ${c.actions.length ? `<div class="row crash-acts">${c.actions.map((a, n) => `<button class="btn sm ${n === 0 && !done[n] ? 'primary' : ''}" data-cact="${n}" ${done[n] ? 'disabled' : ''}>${done[n] ? icon('check') : ''}${esc(a.label)}</button>`).join('')}
      ${Object.keys(done).length && isStopped() ? `<button class="btn sm" data-act="start">${icon('play')} Start the server</button>` : ''}</div>` : ''}
    ${c.evidence?.length ? `<details class="crash-ev"><summary>What the log said</summary><pre class="mono">${c.evidence.map(esc).join('\n')}</pre></details>` : ''}
  </div>`;
}

function wireCrash(root) {
  const x = $('#crashX', root);
  if (!x) return;
  x.onclick = () => { S.crashDone = {}; call('crash:dismiss'); };
  $$('[data-cact]', root).forEach((b) => (b.onclick = async () => {
    const n = +b.dataset.cact;
    const a = S.crash.actions[n];
    const markDone = () => { S.crashDone = { ...(S.crashDone || {}), [n]: true }; if (S.page === 'dashboard') renderPage(); };
    switch (a.kind) {
      case 'install': {
        const r = await attempt(() => call('crash:install', a.id), b);
        if (r) { S.mods = null; toast(`Installed ${r.map((x) => x.title).join(', ')}`, 'ok'); markDone(); }
        break;
      }
      case 'disable': {
        const r = await attempt(() => call('mods:toggle', { file: a.file, enabled: false }), b);
        if (r !== null) { S.mods = null; toast(`Turned off ${a.file}`, 'ok'); markDone(); }
        break;
      }
      case 'java': {
        const j = await attempt(() => call('java:install', a.major), b);
        if (j) { S.config = await call('config:set', { javaPath: j.path }); toast(`Now using Java ${a.major}`, 'ok'); markDone(); }
        break;
      }
      case 'updateMods': {
        const r = await attempt(() => call('mods:updates'), b);
        if (r) { S.modUpdates = r; S.modsTab = 'installed'; toast(r.length ? `${r.length} update${r.length === 1 ? '' : 's'} available` : 'Everything is already up to date', r.length ? 'ok' : 'info', 3000); go('mods'); }
        break;
      }
      case 'ram': case 'launcher': case 'version': S.settingsTab = 'launcher'; go('settings'); break;
      case 'props': S.settingsTab = 'server'; go('settings'); break;
      case 'backups': go('backups'); break;
      case 'mods': S.modsTab = 'installed'; go('mods'); break;
      default: go('console');
    }
  }));
}

// ---------------------------------------------------------------- 1.7: mod pack for friends
function fpResult(r) {
  return `<div class="fp-done">${icon('check')}<div class="grow"><b>${esc(r.name)}</b> is ready<div class="small muted">${fmtBytes(r.size)} · ${r.counts.linked + r.counts.bundled} mod${r.counts.linked + r.counts.bundled === 1 ? '' : 's'}${r.builtAt ? ` · made ${esc(fmtTime(r.builtAt))}` : ''}</div></div>
    <button class="btn sm primary" id="fpSave">${icon('download')} ${REMOTE ? 'Download' : 'Save file'}</button></div>`;
}

function saveDownload(url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = '';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function renderFriendsPack(body) {
  body.innerHTML = '<div class="empty"><span class="spinner"></span> Looking up your mods on Modrinth…</div>';
  const p = await attempt(() => call('friends:plan'));
  if (!p || !body.isConnected) return;
  if (!p.supported) {
    body.innerHTML = `<div class="card" style="max-width:640px"><div class="card-h"><h3>${icon('gift')} Nothing for friends to install</h3></div>
      <p class="muted" style="margin:0;line-height:1.55">${p.type === 'paper' ? 'Paper plugins only run on the server, so friends join with plain Minecraft.' : "This server doesn't use mods, so friends join with plain Minecraft."}</p></div>`;
    return;
  }
  const linked = p.items.filter((i) => i.status === 'linked');
  const bundled = p.items.filter((i) => i.status === 'bundled');
  const serverOnly = p.items.filter((i) => i.status === 'serverOnly');
  const group = (title, sub, items) => (items.length ? `<div class="fp-group"><div class="fp-gh">${title} <span class="sub">${items.length}</span></div><div class="fp-sub">${sub}</div>
    ${items.map((i) => `<div class="mod-row">${modIcon(i.iconUrl)}<div class="grow" style="min-width:0"><div class="mod-title">${esc(i.title)}</div><div class="mod-sub mono">${esc(i.file)}</div></div></div>`).join('')}</div>` : '');
  const last = S.friendsPack || (p.last ? { ...p.last } : null);
  body.innerHTML = `
    ${p.offline ? `<div class="banner warn">${icon('alert')}<div>Couldn't reach Modrinth, so the pack can't be made right now. ${esc(p.offline)}</div></div>` : ''}
    <div class="grid dash">
      <div class="card span-7">
        <div class="card-h"><h3>${icon('gift')} Mod pack for friends</h3></div>
        <p class="muted" style="margin:0 0 16px;line-height:1.55">Everyone who joins needs the same mods as the server. Spawnpoint puts them in one small file: friends import it into the Modrinth App or Prism Launcher and can join straight away.</p>
        <div class="field"><label>Pack name</label>
          <div class="row"><input class="input" id="fpName" value="${esc(p.name)}" maxlength="60" spellcheck="false"/><button class="btn primary" id="fpBuild" ${p.offline || !p.items.length ? 'disabled' : ''}>${icon('gift')} ${last ? 'Make it again' : 'Make the pack'}</button></div></div>
        <div id="fpResult" style="margin-top:14px">${last ? fpResult(last) : ''}</div>
      </div>
      <div class="card span-5">
        <div class="card-h"><h3>How friends use it</h3></div>
        <ol class="ra-steps">
          <li>Install the <a data-ext="https://modrinth.com/app">Modrinth App</a> or <a data-ext="https://prismlauncher.org">Prism Launcher</a>.</li>
          <li>Import the file: Modrinth App <b>+ → From file</b>, Prism <b>Add Instance → Import</b>.</li>
          <li>Play it, then join${p.address ? ` <b class="mono sel">${esc(p.address)}</b>` : ' the server'}.</li>
        </ol>
        ${p.bot ? `<div class="banner ok" style="margin:14px 0 0">${icon('discord')}<div>Friends can also type <b>/modpack</b> in your Discord to get the file.</div></div>`
          : `<div class="hint" style="margin-top:12px">Tip: with the Discord bot on (Settings → Discord), friends can type <b>/modpack</b> to get it themselves.</div>`}
      </div>
      <div class="card span-12">
        <div class="card-h"><h3>What's in it</h3><span class="sub">${linked.length + bundled.length} of ${p.items.length} mods</span></div>
        ${!p.items.length ? '<div class="empty">No mods are turned on.</div>' : ''}
        ${group('In the pack', 'Friends download these from Modrinth when they import it.', linked)}
        ${group('Copied into the pack', "Modrinth doesn't have these, so the files themselves go in the pack.", bundled)}
        ${group('Left out', 'These only run on the server; friends don’t need them.', serverOnly)}
      </div>
    </div>`;
  const wireSave = () => {
    const s = $('#fpSave');
    if (s) s.onclick = async () => {
      const r = await attempt(() => call('friends:save'), s);
      if (r?.url) saveDownload(r.url);
      else if (r?.saved) toast('Saved. Send it to your friends.', 'ok');
    };
  };
  wireSave();
  $('#fpBuild').onclick = async (e) => {
    const btn = e.currentTarget; // currentTarget is gone once the handler awaits
    const r = await attempt(() => call('friends:build', $('#fpName').value.trim()), btn);
    if (!r || !btn.isConnected) return;
    S.friendsPack = r;
    $('#fpResult').innerHTML = fpResult(r);
    btn.innerHTML = `${icon('gift')} Make it again`;
    wireSave();
  };
}

// ---------------------------------------------------------------- 1.7: upgrade checker
async function renderUpgrade(body) {
  body.innerHTML = '<div class="empty"><span class="spinner"></span> Finding newer Minecraft versions…</div>';
  const t = await attempt(() => call('upgrade:targets'));
  if (!t || !body.isConnected) return;
  if (!t.targets.length) {
    body.innerHTML = `<div class="banner ok">${icon('check')}<div>You're on the newest Minecraft release for ${esc(TYPES[t.type].name)} (${esc(t.current || '?')}).</div></div>`;
    return;
  }
  if (!t.targets.includes(S.upgradeTarget)) S.upgradeTarget = t.targets[0];
  body.innerHTML = `<div class="card">
    <div class="row" style="align-items:flex-end;gap:14px;flex-wrap:wrap">
      <div class="field" style="width:220px;margin:0"><label>Check an upgrade from ${esc(t.current)} to</label>
        <select class="input" id="upTarget">${t.targets.map((v) => `<option ${v === S.upgradeTarget ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      <div class="grow small muted" style="padding-bottom:9px">Spawnpoint asks Modrinth which of your ${installed().type === 'paper' ? 'plugins' : 'mods'} already have a version for it.</div>
    </div>
    <div id="upBody" style="margin-top:16px"></div></div>`;
  $('#upTarget').onchange = (e) => { S.upgradeTarget = e.target.value; check(); };
  const word = installed().type === 'paper' ? 'plugin' : 'mod';
  const check = async () => {
    const target = S.upgradeTarget;
    const ub = $('#upBody');
    ub.innerHTML = `<div class="empty"><span class="spinner"></span> Checking your ${word}s for ${esc(target)}…</div>`;
    const r = await attempt(() => call('upgrade:check', target));
    if (!r || !ub.isConnected || target !== S.upgradeTarget) return;
    const on = r.items.filter((i) => i.enabled);
    const ready = on.filter((i) => i.status === 'ready');
    const missing = on.filter((i) => i.status === 'missing');
    const unknown = on.filter((i) => i.status === 'unknown');
    let banner;
    if (!r.loaderOk) banner = `<div class="banner err">${icon('alert')}<div>${esc(TYPES[r.type].name)} isn't out for Minecraft ${esc(target)} yet, so you can't upgrade to it.</div></div>`;
    else if (!on.length) banner = `<div class="banner ok">${icon('check')}<div>No ${word}s to check. You can upgrade whenever you like.</div></div>`;
    else if (!missing.length) banner = `<div class="banner ok">${icon('check')}<div><b>All ${ready.length} ${word}${ready.length === 1 ? '' : 's'}</b> ${ready.length === 1 ? 'has' : 'have'} a version for ${esc(target)}.${unknown.length ? ` ${unknown.length} couldn't be checked (not on Modrinth).` : ''}</div></div>`;
    else banner = `<div class="banner warn">${icon('alert')}<div><b>${ready.length} of ${on.length}</b> ${word}s are ready for ${esc(target)}. Not yet: ${esc(missing.map((m) => m.title).join(', '))}. ${missing.length === 1 ? 'It' : 'They'} would be turned off, so you might want to wait.</div></div>`;
    const badge = (i) => (i.status === 'ready' ? `<span class="up-st ready">${icon('check')} ${i.same ? 'Already works' : 'Ready'}</span>` : i.status === 'missing' ? '<span class="up-st missing">Not yet</span>' : '<span class="up-st unknown" title="Not on Modrinth, so Spawnpoint can’t tell">Can’t check</span>');
    ub.innerHTML = `${banner}
      ${r.items.map((i) => `<div class="mod-row ${i.enabled ? '' : 'off'}">${modIcon(i.iconUrl)}
        <div class="grow" style="min-width:0"><div class="mod-title">${esc(i.title)}${i.enabled ? '' : ' <span class="tag">off</span>'}</div>
          <div class="mod-sub">${i.from ? esc(i.from) : `<span class="mono">${esc(i.file)}</span>`}${i.status === 'ready' && !i.same ? ` → <b style="color:var(--text)">${esc(i.to)}</b>` : ''}</div></div>
        ${badge(i)}</div>`).join('')}
      <div class="up-foot">
        <label class="row small muted" style="gap:8px;cursor:pointer"><input type="checkbox" id="upBackup" checked/> Back up the world first</label>
        <div class="grow"></div>
        ${!isStopped() ? '<span class="small muted">Stop the server to upgrade</span>' : ''}
        <button class="btn primary" id="upGo" ${!isStopped() || !r.loaderOk ? 'disabled' : ''}>${icon('update')} Upgrade to ${esc(target)}</button>
      </div>`;
    $('#upGo').onclick = async (e) => {
      const ok = await confirmBox({
        title: `Upgrade to Minecraft ${target}?`,
        body: `The server switches to ${esc(TYPES[r.type].name)} ${esc(target)}${ready.filter((x) => !x.same).length ? `, ${ready.filter((x) => !x.same).length} ${word}${ready.length === 1 ? '' : 's'} get updated` : ''}${missing.length ? `, and <b>${missing.length} ${word}${missing.length === 1 ? '' : 's'} get turned off</b> (${esc(missing.map((m) => m.title).join(', '))})` : ''}.${unknown.length ? ` ${unknown.length} that couldn't be checked stay as they are and might not work.` : ''}<br/><br/>A world opened in a newer Minecraft can't go back to an older one, so keep the backup.${r.type === 'fabric' || r.type === 'forge' || r.type === 'neoforge' ? ' Friends need the new versions too: make a new <b>mod pack for friends</b> afterwards.' : ''}`,
        ok: `Upgrade to ${target}`,
      });
      if (!ok) return;
      const res = await attempt(() => call('upgrade:run', { target, backup: $('#upBackup').checked }), e.currentTarget);
      if (!res) return;
      S.config = res.config;
      S.mods = null;
      S.modUpdates = [];
      S.friendsPack = null;
      toast(`Upgraded to Minecraft ${target}`, 'ok', 5000);
      renderServerCard();
      ub.innerHTML = `<div class="banner ok">${icon('check')}<div><b>Done: the server is now on ${esc(target)}.</b> ${res.updated.length} ${word}${res.updated.length === 1 ? '' : 's'} updated${res.disabled.length ? `, turned off: ${esc(res.disabled.join(', '))}` : ''}${res.failed.length ? `. Couldn't update: ${esc(res.failed.join('; '))}` : ''}. Start the server when you're ready.</div></div>`;
    };
  };
  check();
}

// ---------------------------------------------------------------- 1.7: player stats
const prettyId = (id) => String(id || '').replace(/^minecraft:/, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const fmtHours = (ms) => (ms >= 3600000 ? `${(ms / 3600000).toFixed(ms >= 360000000 ? 0 : 1)} h` : ms >= 60000 ? `${Math.round(ms / 60000)} min` : ms > 0 ? '<1 min' : '–');
const fmtCount = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n ?? '–'));

function dayBars(days, { height = 70 } = {}) {
  const max = Math.max(...days, 3600000); // at least an hour tall, so a few minutes doesn't fill the bar
  const today = new Date();
  return `<div class="bars" style="height:${height}px">${days.map((v, i) => {
    const d = new Date(today.getTime() - (13 - i) * 86400000);
    const label = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    return `<div class="bar" title="${esc(label)}: ${esc(fmtHours(v))}"><span style="height:${v ? Math.max(4, (v / max) * 100) : 0}%"></span></div>`;
  }).join('')}</div><div class="bars-x"><span>2 weeks ago</span><span>today</span></div>`;
}

const STAT_COLS = [
  ['name', 'Player', (p) => p.name.toLowerCase()],
  ['playMs', 'Playtime', (p) => p.playMs],
  ['lastSeen', 'Last seen', (p) => (p.online ? Infinity : p.lastSeen)],
  ['deaths', 'Deaths', (p) => p.stats?.deaths ?? -1],
  ['mobKills', 'Mob kills', (p) => p.stats?.mobKills ?? -1],
  ['mined', 'Blocks mined', (p) => p.stats?.mined ?? -1],
  ['distanceM', 'Distance', (p) => p.stats?.distanceM ?? -1],
];

async function renderPlayerStats(view, useCached = false) {
  let d = useCached && S.statsData;
  if (!d) {
    if (!S.statsData) view.innerHTML = '<div class="empty"><span class="spinner"></span></div>';
    d = await attempt(() => call('players:stats'));
    if (S.page !== 'players' || S.playersTab !== 'stats' || !d) return;
    S.statsData = d;
  }
  const sort = S.statsSort || { key: 'playMs', dir: -1 };
  const col = STAT_COLS.find((c) => c[0] === sort.key) || STAT_COLS[1];
  const list = [...d.players].sort((a, b) => { const x = col[2](a); const y = col[2](b); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
  const head = (n) => `<img class="head" src="https://mc-heads.net/avatar/${encodeURIComponent(n)}/40" alt=""/>`;
  const busiest = [...d.players].sort((a, b) => (b.weekMs || 0) - (a.weekMs || 0))[0];
  const tile = (label, value, sub) => `<div class="card tile"><div class="tile-l">${label}</div><div class="tile-v">${value}</div><div class="tile-s">${sub}</div></div>`;
  const cell = (p, key) => {
    const s = p.stats;
    switch (key) {
      case 'playMs': return `<b>${esc(fmtHours(p.playMs))}</b>`;
      case 'lastSeen': return p.online ? '<span class="chip running" style="font-size:11px">Online</span>' : p.lastSeen ? esc(timeAgo(p.lastSeen)) : '–';
      case 'deaths': return s ? fmtCount(s.deaths) : '–';
      case 'mobKills': return s ? fmtCount(s.mobKills) : '–';
      case 'mined': return s ? fmtCount(s.mined) : '–';
      case 'distanceM': return s ? (s.distanceM >= 1000 ? `${(s.distanceM / 1000).toFixed(s.distanceM >= 100000 ? 0 : 1)} km` : `${s.distanceM} m`) : '–';
      default: return '';
    }
  };
  const detail = (p) => {
    const s = p.stats;
    const facts = [
      s?.topMined && ['Mined most', `${prettyId(s.topMined.id)} <span class="faint">× ${fmtCount(s.topMined.n)}</span>`],
      s?.topKilled && ['Killed most', `${prettyId(s.topKilled.id)} <span class="faint">× ${fmtCount(s.topKilled.n)}</span>`],
      s?.topKilledBy && ['Killed most by', `${prettyId(s.topKilledBy.id)} <span class="faint">× ${fmtCount(s.topKilledBy.n)}</span>`],
      s && ['Jumps', fmtCount(s.jumps)],
      s && ['Items crafted', fmtCount(s.crafted)],
      p.sessions && ['Joined', `${p.sessions} time${p.sessions === 1 ? '' : 's'}`],
      p.firstSeen && ['First seen by Spawnpoint', esc(fmtDate(p.firstSeen))],
    ].filter(Boolean);
    return `<tr class="st-detail"><td colspan="${STAT_COLS.length}"><div class="st-detail-in">
      <div class="st-facts">${facts.map(([k, v]) => `<div><div class="tile-l">${k}</div><div>${v}</div></div>`).join('') || '<div class="muted">No stats saved for this player yet.</div>'}</div>
      <div class="st-days"><div class="tile-l" style="margin-bottom:8px">Last 2 weeks</div>${dayBars(p.days.length ? p.days : new Array(14).fill(0), { height: 54 })}</div>
    </div></td></tr>`;
  };
  view.innerHTML = `
    <div class="tiles">
      ${tile('Players', d.totals.players, 'have joined')}
      ${tile('Total playtime', esc(fmtHours(d.totals.playMs)), 'everyone together')}
      ${tile('This week', esc(fmtHours(d.totals.weekMs)), busiest?.weekMs ? `most: ${esc(busiest.name)}` : 'nobody yet')}
      ${tile('Online now', (S.status.players || []).length, isRunning() ? `of ${S.status.maxPlayers || '?'}` : 'server offline')}
    </div>
    <div class="grid dash">
      <div class="card span-12">
        <div class="card-h"><h3>Activity</h3><span class="sub">hours played per day, last 2 weeks</span></div>
        ${dayBars(d.totals.days)}
      </div>
      <div class="card span-12">
        ${list.length ? `<table class="table st-table"><thead><tr>${STAT_COLS.map(([k, label]) => `<th data-sort="${k}" class="${sort.key === k ? 'sorted' : ''}">${label}${sort.key === k ? (sort.dir < 0 ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead>
          <tbody>${list.map((p) => `<tr class="st-row ${S.statsOpen === p.name ? 'open' : ''}" data-p="${esc(p.name)}">
            <td><div class="row" style="gap:10px">${head(p.name)}<b style="font-weight:500">${esc(p.name)}</b>${p.online ? '<span class="dot running" style="width:7px;height:7px"></span>' : ''}</div></td>
            ${STAT_COLS.slice(1).map(([k]) => `<td>${cell(p, k)}</td>`).join('')}</tr>${S.statsOpen === p.name ? detail(p) : ''}`).join('')}</tbody></table>`
          : `<div class="empty" style="padding:40px">No stats yet. They show up once players have joined (Minecraft saves them every few minutes and when someone leaves).</div>`}
      </div>
    </div>
    <div class="hint" style="margin-top:12px">Playtime, deaths, kills and blocks come from Minecraft's own stats, so they include time from before Spawnpoint. “Last seen” and the activity chart start from when Spawnpoint began tracking.${d.unnamed ? ` ${d.unnamed} player${d.unnamed === 1 ? ' has' : 's have'} stats but no known name.` : ''}</div>`;
  $$('[data-sort]', view).forEach((th) => (th.onclick = () => {
    const k = th.dataset.sort;
    S.statsSort = { key: k, dir: sort.key === k ? -sort.dir : k === 'name' ? 1 : -1 };
    renderPlayerStats(view, true);
  }));
  $$('.st-row', view).forEach((tr) => (tr.onclick = () => { S.statsOpen = S.statsOpen === tr.dataset.p ? null : tr.dataset.p; renderPlayerStats(view, true); }));
}

// ---------------------------------------------------------------- 1.8: extras (sleep, live map, voice chat, chat bridge)
const isAsleep = () => S.status.state === 'stopped' && S.sleep?.state === 'asleep';

function extrasOpenUrl(port) {
  // From another computer, the map is at the same address that computer used for Spawnpoint.
  return REMOTE ? `http://${location.hostname}:${port}` : `http://127.0.0.1:${port}`;
}

function addrRow(label, url, kind = '') {
  return url ? `<div class="ra-url"><span class="ra-tag ${kind}">${label}</span><span class="u grow sel">${esc(url)}</span>
    <button class="btn sm" data-copy="${esc(url)}">${icon('copy')}</button></div>` : '';
}

function sleepCard(x) {
  const s = S.sleep || { enabled: false, minutes: 15 };
  const players = S.status.players?.length || 0;
  let line = '';
  if (isAsleep()) line = `<div class="pf-status" style="margin-top:14px;color:var(--sleep)"><span class="dot asleep"></span><span>Asleep. It wakes up when someone tries to join.</span><button class="btn sm primary" data-act="start" style="margin-left:auto">${icon('play')} Wake up now</button></div>`;
  else if (s.enabled && isRunning() && !players && s.emptySince) {
    const left = Math.max(0, s.minutes * 60000 - (Date.now() - s.emptySince));
    line = `<div class="pf-status" style="margin-top:14px"><span class="dot"></span><span>Nobody's on. Going to sleep in about ${esc(fmtDuration(left) || 'a moment')}.</span><button class="btn sm" id="slNow" style="margin-left:auto">Sleep now</button></div>`;
  } else if (s.enabled && isRunning()) line = `<div class="pf-status ok" style="margin-top:14px"><span class="dot running"></span><span>${players} playing, so it stays awake.</span></div>`;
  else if (s.enabled) line = `<div class="pf-status" style="margin-top:14px"><span class="dot"></span><span>On. It only sleeps after the server has been running with nobody on.</span></div>`;
  return `<div class="card span-6 ex-card">
    <div class="card-h"><h3>${icon('moon')} Sleep when empty</h3>
      <div class="right"><label class="switch"><input type="checkbox" id="slOn" ${s.enabled ? 'checked' : ''}/><span></span></label></div></div>
    <p class="ex-d">When nobody has been on for a while, the server stops to free up this PC. Friends still see it in their server list (as asleep), and it starts again the moment someone tries to join. They rejoin a minute later.</p>
    <div class="row" style="gap:10px"><span class="small muted">Sleep after</span>
      <select class="input" id="slMin" style="width:140px">${[...new Set([5, 10, 15, 30, 60, 120, s.minutes])].sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === s.minutes ? 'selected' : ''}>${m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${m / 60} hour${m === 60 ? '' : 's'}`}</option>`).join('')}</select>
      <span class="small muted">with nobody on</span></div>
    ${line}
    ${s.error ? `<div class="fw-line err" style="margin-top:12px">${icon('alert')}<span>${esc(s.error)}</span></div>` : ''}
    ${s.enabled && S.info.platform === 'win32' && !REMOTE ? `<div id="slFw" style="margin-top:12px"></div>` : ''}
  </div>`;
}

function bridgeCard() {
  const bot = S.discordBot || { state: 'off' };
  const br = bot.bridge || { state: 'off' };
  const on = S.config.discord.bridge?.enabled;
  const status = bot.state !== 'online' ? 'The Discord bot isn’t connected yet.'
    : !on ? 'Off.' : br.state === 'error' ? (br.error === 'intent' ? 'Needs one more switch in Discord’s Developer Portal.' : esc(br.error || 'Something went wrong.')) : 'On.';
  return `<div class="card span-6 ex-card">
    <div class="card-h"><h3>${icon('message')} Discord chat bridge</h3></div>
    <p class="ex-d">Minecraft chat, joins, deaths and advancements show up in a Discord channel, and messages in that channel show up in game.</p>
    <div class="pf-status ${on && br.state === 'on' && bot.state === 'online' ? 'ok' : ''}"><span class="dot ${on && br.state === 'on' && bot.state === 'online' ? 'running' : br.state === 'error' && on ? 'crashed' : ''}"></span><span>${status}</span></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="toBridge">${icon('discord')} ${on ? 'Bridge settings' : 'Set it up'}</button></div>
  </div>`;
}

function mapCard(x) {
  const m = x.map;
  let inner;
  if (!x.supported) inner = `<div class="banner info" style="margin:0">${icon('info')}<div>The live map needs Fabric, Forge, NeoForge or Paper. <a id="exSwitch">Switch to Fabric</a> (your world is kept).</div></div>`;
  else if (!m.installed) inner = `<div class="row"><button class="btn primary" data-exinstall="map">${icon('plus')} Add the live map</button><span class="small faint">Installs BlueMap from Modrinth</span></div>`;
  else if (!m.enabled) inner = `<div class="banner warn" style="margin:0">${icon('alert')}<div>BlueMap is turned off in Mods.</div></div>`;
  else if (!x.running) inner = `<div class="pf-status"><span class="dot"></span><span>${m.configured ? 'Start the server to see the map.' : 'Start the server once, and Spawnpoint finishes setting it up.'}</span></div>`;
  else if (!m.reachable) inner = `<div class="pf-status"><span class="spinner"></span><span>BlueMap is getting ready. The first time it draws the whole world, which can take a few minutes. <a id="exRefresh">Check again</a></span></div>`;
  else {
    inner = `<div class="map-wrap"><iframe class="map-frame" src="${esc(extrasOpenUrl(m.port))}" title="Live map" loading="lazy"></iframe></div>
      <div style="margin-top:14px">
        ${addrRow(REMOTE ? 'This computer' : 'On this PC', extrasOpenUrl(m.port), 'lan')}
        ${!REMOTE ? addrRow('Home Wi-Fi', m.urls.lan, 'lan') : ''}
        ${addrRow('Friends anywhere', m.urls.public || m.urls.playit, 'tailscale')}
      </div>
      ${!m.urls.public && !m.urls.playit ? `<div class="hint" style="margin-top:10px">${x.portForward.enabled ? (m.forward?.state === 'failed' ? `Your router wouldn't open port ${m.port}: ${esc(m.forward.error || '')}` : 'Friends outside your Wi-Fi get a link once the server port is open on the router.') : 'For friends outside your Wi-Fi, turn on <b>Open port automatically</b> on the dashboard, or use playit.gg.'}${m.playitError ? ` playit.gg: ${esc(m.playitError)}` : ''}</div>` : ''}
      <div class="row" style="margin-top:12px"><button class="btn sm" data-ext="${esc(extrasOpenUrl(m.port))}">${icon('external')} Open the map</button></div>`;
  }
  return `<div class="card span-12 ex-card">
    <div class="card-h"><h3>${icon('map')} Live map</h3>${m.installed ? `<div class="right"><span class="sub">BlueMap · port ${esc(m.port)}</span></div>` : ''}</div>
    <p class="ex-d">A 3D map of your world that anyone can open in a web browser, with players shown live. BlueMap downloads Minecraft's textures from Mojang the first time (covered by the Minecraft EULA you already accepted).</p>
    ${inner}
  </div>`;
}

function voiceCard(x) {
  const v = x.voice;
  let inner;
  if (!x.supported) inner = `<div class="banner info" style="margin:0">${icon('info')}<div>Voice chat needs Fabric, Forge, NeoForge or Paper.</div></div>`;
  else if (!v.installed) inner = `<div class="row"><button class="btn primary" data-exinstall="voice">${icon('plus')} Add voice chat</button><span class="small faint">Installs Simple Voice Chat from Modrinth</span></div>`;
  else if (!v.enabled) inner = `<div class="banner warn" style="margin:0">${icon('alert')}<div>Simple Voice Chat is turned off in Mods.</div></div>`;
  else {
    const fwd = !x.portForward.enabled ? null : v.forward?.state === 'open' ? 'ok' : v.forward?.state === 'failed' ? 'failed' : 'pending';
    inner = `
      <div class="kv" style="margin-bottom:12px"><div>Voice port</div><div><span class="mono">${v.sameAsGame ? 'same as the game' : `${esc(v.port)} (UDP)`}</span>${v.configured ? '' : ' <span class="faint">· set up when the server first starts</span>'}</div>
        <div>Friends at home</div><div>Works on your Wi-Fi straight away</div>
        <div>Friends anywhere</div><div>${v.playit ? `Through playit.gg: <span class="mono sel">${esc(v.playit)}</span>`
          : fwd === 'ok' ? `<span style="color:var(--ok)">Port ${esc(v.port)} is open on your router</span>`
          : fwd === 'failed' ? `<span style="color:var(--danger)">Your router wouldn't open port ${esc(v.port)} (UDP)</span>`
          : fwd === 'pending' ? 'Opens on your router while the server runs'
          : 'Turn on <b>Open port automatically</b> on the dashboard, or forward UDP port ' + esc(v.port) + ' yourself'}</div></div>
      ${v.playitError ? `<div class="hint">playit.gg: ${esc(v.playitError)}</div>` : ''}
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="row" style="gap:8px"><input class="input" type="number" id="vcPort" value="${esc(v.port)}" min="1024" max="65535" style="width:110px"/><button class="btn sm" id="vcPortSave">Change port</button></div>
        ${x.friendsPack ? `<button class="btn sm" id="toFriends">${icon('gift')} It's in the mod pack for friends</button>` : ''}
      </div>`;
  }
  return `<div class="card span-12 ex-card">
    <div class="card-h"><h3>${icon('mic')} Voice chat</h3>${v.installed ? '<div class="right"><span class="sub">Simple Voice Chat</span></div>' : ''}</div>
    <p class="ex-d">Talk to people near you in game, and hear them get quieter as they walk away. Everyone who wants to talk needs the Simple Voice Chat mod too${x.type === 'paper' ? ' (the Fabric or Forge version, in their launcher)' : ''}. Press <b>V</b> in game to set up your microphone.</p>
    ${inner}
  </div>`;
}

async function renderExtras(view) {
  if (!installed()) return renderNeedsSetup(view);
  if (!S.extras) view.innerHTML = '<div class="empty"><span class="spinner"></span></div>';
  const x = await attempt(() => call('extras:status'));
  if (S.page !== 'extras' || !x) return;
  S.extras = x;
  view.innerHTML = `<div class="grid dash">${sleepCard(x)}${bridgeCard()}${mapCard(x)}${voiceCard(x)}</div>`;
  wireControls(view);
  $$('[data-copy]', view).forEach((b) => (b.onclick = () => copy(b.dataset.copy)));
  $('#slOn').onchange = async (e) => {
    const r = await attempt(() => call('sleep:set', { enabled: e.target.checked }));
    if (r) { S.sleep = r; toast(r.enabled ? `The server will sleep after ${r.minutes} minutes with nobody on` : 'Sleep turned off', 'ok', 3000); }
    renderExtras(view);
  };
  $('#slMin').onchange = async (e) => { const r = await attempt(() => call('sleep:set', { minutes: +e.target.value })); if (r) S.sleep = r; renderExtras(view); };
  if ($('#slNow')) $('#slNow').onclick = async (e) => { const r = await attempt(() => call('sleep:now'), e.currentTarget); if (r) S.sleep = r; };
  if ($('#slFw')) drawSleepFirewall();
  $('#toBridge').onclick = () => { S.settingsTab = 'discord'; go('settings'); };
  if ($('#exSwitch')) $('#exSwitch').onclick = () => openWizard('new', true);
  if ($('#exRefresh')) $('#exRefresh').onclick = () => renderExtras(view);
  if ($('#toFriends')) $('#toFriends').onclick = () => { S.modsTab = 'friends'; go('mods'); };
  $$('[data-exinstall]', view).forEach((b) => (b.onclick = async () => {
    const r = await attempt(() => call('extras:install', b.dataset.exinstall), b);
    if (!r) return;
    S.mods = null;
    S.modsChanged = true;
    toast(`Installed ${r.installed.map((m) => m.title).join(', ')}. ${isStopped() ? 'Start the server to finish setting it up.' : 'Restart the server to load it.'}`, 'ok', 6000);
    renderExtras(view);
  }));
  if ($('#vcPortSave')) $('#vcPortSave').onclick = async (e) => {
    const r = await attempt(() => call('extras:setPort', { kind: 'voice', port: +$('#vcPort').value }), e.currentTarget);
    if (r) { toast(isStopped() ? 'Voice port changed' : 'Voice port changed. Restart the server to use it.', 'ok'); renderExtras(view); }
  };
  // BlueMap takes a little while after the server starts; look again by itself.
  if (x.map.enabled && x.running && !x.map.reachable) setTimeout(() => S.page === 'extras' && renderExtras(view), 8000);
}

async function drawSleepFirewall(force) {
  const row = $('#slFw');
  if (!row) return;
  if (force || !S.sleepFw) {
    row.innerHTML = '<div class="fw-line muted"><span class="spinner"></span><span>Checking Windows Firewall…</span></div>';
    try { S.sleepFw = await call('sleep:firewall'); } catch (e) { S.sleepFw = { error: e.message }; }
  }
  const f = S.sleepFw;
  if (!$('#slFw')) return;
  const msg = f.error ? "Couldn't check Windows Firewall. If friends can't wake the server, allow Spawnpoint through it."
    : f.state === 'ok' ? null
    : f.state === 'blocked' ? '<b>Windows Firewall is blocking Spawnpoint</b>, so friends can’t wake the server.'
    : 'While the server sleeps, Spawnpoint answers on its port. Allow it through Windows Firewall so friends can wake it.';
  $('#slFw').innerHTML = !msg ? `<div class="fw-line ok">${icon('shieldCheck')}<span>Windows Firewall lets friends wake the server</span></div>`
    : `<div class="fw-line ${f.state === 'blocked' ? 'err' : 'warn'}">${icon('alert')}<span>${msg}</span><button class="btn sm" id="slFwFix">Allow</button></div>`;
  const b = $('#slFwFix');
  if (b) b.onclick = async () => {
    b.disabled = true;
    b.innerHTML = '<span class="spinner"></span>';
    try { S.sleepFw = await call('sleep:firewallFix'); toast('Done', 'ok'); } catch (e) { toast(e.message, 'err', 7000); }
    drawSleepFirewall();
  };
}

/** The chat bridge section of Settings → Discord. */
function bridgeSettings(bot) {
  const b = S.config.discord.bridge || {};
  const br = bot.bridge || {};
  if (bot.state !== 'online') return `<div class="card"><div class="muted small">Connect the bot above first. The chat bridge uses it.</div></div>`;
  const portal = bot.appId ? `https://discord.com/developers/applications/${bot.appId}/bot` : 'https://discord.com/developers/applications';
  return `<div class="card">
    <label class="row" style="gap:12px;cursor:pointer"><span class="switch"><input type="checkbox" id="brOn" ${b.enabled ? 'checked' : ''}/><span></span></span>
      <div class="grow"><div style="font-weight:500">Link Minecraft chat with a Discord channel</div>
        <div class="hint">Chat, joins, deaths and advancements go to the channel. What people write in the channel shows up in game as <span class="mono">[Discord] name: message</span>.</div></div></label>
    <div class="row" style="margin-top:14px;gap:10px"><div class="field" style="margin:0;width:340px"><label>Channel</label>
      <select class="input" id="brChan"><option value="">Loading channels…</option></select></div></div>
    ${b.enabled && br.error === 'intent' ? `<div class="banner warn" style="margin:14px 0 0">${icon('alert')}<div class="grow">Discord needs one more switch before the bot can read the channel:
      <ol class="steps-list" style="margin:8px 0 0"><li>Open your bot in the <a data-ext="${esc(portal)}">Developer Portal</a> (Bot page).</li><li>Under <b>Privileged Gateway Intents</b>, turn on <b>Message Content Intent</b> and click <b>Save Changes</b>.</li><li>Come back and press <b>Try again</b>.</li></ol>
      <div style="margin-top:8px"><button class="btn sm" id="brRetry">Try again</button></div></div></div>` : ''}
    ${b.enabled && br.state === 'error' && br.error !== 'intent' ? `<div class="banner err" style="margin:14px 0 0">${icon('alert')}<div>${esc(br.error || 'The bridge stopped working.')}</div></div>` : ''}
    ${b.enabled && br.state === 'on' ? `<div class="pf-status ok" style="margin-top:14px"><span class="dot running"></span><span>Bridge is on.</span></div>` : ''}
  </div>`;
}

async function wireBridgeSettings(body) {
  const sel = $('#brChan', body);
  if (!sel) return;
  const chans = await call('discord:channels').catch(() => []);
  if (!sel.isConnected) return;
  const cur = S.config.discord.bridge?.channelId;
  sel.innerHTML = chans.length
    ? `<option value="">Choose a channel…</option>${chans.map((c) => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>#${esc(c.name)} · ${esc(c.guild)}</option>`).join('')}`
    : '<option value="">No channels yet. Invite the bot to your Discord first.</option>';
  const apply = async (patch) => {
    const bot = await attempt(() => call('discord:bridge', patch));
    S.config = await call('config:get');
    if (bot) S.discordBot = bot;
    renderDiscordTab(body);
  };
  sel.onchange = () => apply({ channelId: sel.value || null });
  $('#brOn', body).onchange = (e) => {
    if (e.target.checked && !sel.value) { e.target.checked = false; return toast('Choose a channel first', 'err'); }
    apply({ enabled: e.target.checked, channelId: sel.value || null });
  };
  const retry = $('#brRetry', body);
  if (retry) retry.onclick = async () => {
    retry.innerHTML = '<span class="spinner"></span> Reconnecting…';
    await attempt(() => call('discord:bridge', { enabled: false }));
    await apply({ enabled: true });
  };
}

// ---------------------------------------------------------------- 1.9: file & config editor
function promptBox({ title, body = '', value = '', ok = 'OK', placeholder = '' }) {
  return new Promise((resolve) => {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back"><div class="modal">
      <h3>${esc(title)}</h3>${body ? `<p>${body}</p>` : ''}
      <input class="input" id="promptIn" value="${esc(value)}" placeholder="${esc(placeholder)}" spellcheck="false" style="margin-top:12px"/>
      <div class="acts"><button class="btn ghost" data-r="0">Cancel</button><button class="btn primary" data-r="1">${esc(ok)}</button></div>
    </div></div>`;
    const input = $('#promptIn', root);
    const done = (v) => { root.innerHTML = ''; document.removeEventListener('keydown', key); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') done(null); if (e.key === 'Enter') done(input.value.trim() || null); };
    document.addEventListener('keydown', key);
    root.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => done(b.dataset.r === '1' ? input.value.trim() || null : null)));
    setTimeout(() => { input.focus(); const dot = value.lastIndexOf('.'); input.setSelectionRange(0, dot > 0 ? dot : value.length); }, 30);
  });
}

const FILE_ICON = (e) => (e.type === 'dir' ? 'folder' : /\.(jar|zip|mrpack|gz)$/i.test(e.name) ? 'archive' : /\.(json|toml|ya?ml|properties|cfg|conf|ini|snbt|txt|md|log|mcmeta|mcfunction)$/i.test(e.name) ? 'file' : 'file');

function fileShortcuts() {
  const t = installed()?.type;
  return [
    ['server.properties', 'server.properties', 'file'],
    ['config', 'config', 'dir'],
    [t === 'paper' ? 'plugins' : 'mods', t === 'paper' ? 'plugins' : 'mods', 'dir'],
    ['datapacks', 'world/datapacks', 'dir'],
    ['logs', 'logs', 'dir'],
  ];
}

const F = { dir: '', open: null, listing: null };

async function renderFiles(view, { keepEditor = false } = {}) {
  if (!installed()) return renderNeedsSetup(view);
  view.className = 'view flush';
  if (!keepEditor || !$('.files-wrap', view)) {
    view.innerHTML = `<div class="files-wrap">
      <div class="files-side">
        <div class="files-tools">
          <div class="crumbs" id="fCrumbs"></div>
          <div class="row" style="gap:6px">
            <button class="btn sm ghost icon" id="fNewFile" title="New file">${icon('plus')}</button>
            <button class="btn sm ghost icon" id="fNewDir" title="New folder">${icon('folder')}</button>
            <button class="btn sm" id="fUpload" title="${REMOTE ? 'Upload files from this computer' : 'Add files from this PC'}">${icon('import')} ${REMOTE ? 'Upload' : 'Add files'}</button>
          </div>
        </div>
        <div class="files-chips">${fileShortcuts().map(([label, p, kind]) => `<button class="fchip" data-fgo="${esc(p)}" data-fkind="${kind}">${icon(kind === 'dir' ? 'folder' : 'file')}${esc(label)}</button>`).join('')}</div>
        <div class="files-list" id="fList"><div class="empty"><span class="spinner"></span></div></div>
      </div>
      <div class="files-main" id="fEditor"></div>
    </div>`;
    $$('[data-fgo]', view).forEach((b) => (b.onclick = () => (b.dataset.fkind === 'dir' ? openDir(b.dataset.fgo) : openFile(b.dataset.fgo))));
    $('#fNewDir').onclick = async () => {
      const name = await promptBox({ title: 'New folder', ok: 'Create', placeholder: 'Folder name' });
      if (name && (await attempt(() => call('files:mkdir', { rel: F.dir, name }))) !== null) openDir(F.dir);
    };
    $('#fNewFile').onclick = async () => {
      const name = await promptBox({ title: 'New file', ok: 'Create', placeholder: 'e.g. notes.txt' });
      if (!name) return;
      const rel = F.dir ? `${F.dir}/${name}` : name;
      const r = await attempt(() => call('files:write', { rel, text: '', create: true }));
      if (r) { await openDir(F.dir); openFile(rel); }
    };
    $('#fUpload').onclick = async (e) => {
      const r = await attempt(() => call('files:upload', { rel: F.dir }), e.currentTarget);
      if (!r) return;
      if (r.added.length) toast(`Added ${r.added.join(', ')}`, 'ok');
      if (r.skipped.length) toast(`Skipped ${r.skipped.join(', ')}: a file with that name is already there. Rename or delete it first.`, 'err', 8000);
      openDir(F.dir);
    };
    drawEditor();
  }
  await openDir(F.dir, { quiet: true });
}

async function openDir(rel, { quiet = false } = {}) {
  const list = $('#fList');
  if (!list) return;
  let r;
  try {
    r = await call('files:list', rel);
  } catch (e) {
    if (!quiet) toast(e.message, 'err');
    if (rel) return openDir('', { quiet: true }); // the folder is gone (e.g. no datapacks yet): back to the top
    list.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  F.dir = r.path;
  F.listing = r;
  const parts = r.path ? r.path.split('/') : [];
  $('#fCrumbs').innerHTML = `<button class="crumb" data-crumb="">${icon('folder')}server</button>${parts.map((p, i) => `<span class="faint">/</span><button class="crumb" data-crumb="${esc(parts.slice(0, i + 1).join('/'))}">${esc(p)}</button>`).join('')}`;
  $$('[data-crumb]').forEach((b) => (b.onclick = () => openDir(b.dataset.crumb)));
  list.innerHTML = (r.path ? `<div class="frow up" data-up="1">${icon('arrowLeft')}<span class="grow">..</span></div>` : '')
    + (r.entries.length ? r.entries.map((e) => {
      const rel2 = r.path ? `${r.path}/${e.name}` : e.name;
      return `<div class="frow ${F.open?.path === rel2 ? 'active' : ''} ${e.type === 'file' && !e.editable ? 'dim' : ''}" data-frow="${esc(rel2)}" data-ftype="${e.type}" title="${esc(e.name)}">
        ${icon(FILE_ICON(e))}<span class="fname grow">${esc(e.name)}</span>
        <span class="fmeta">${e.type === 'file' ? esc(fmtBytes(e.size)) : ''}</span>
        <span class="facts">
          ${e.type === 'file' ? `<button class="btn sm ghost icon" data-fdl="${esc(rel2)}" title="Download">${icon('download')}</button>` : ''}
          <button class="btn sm ghost icon" data-fren="${esc(rel2)}" data-name="${esc(e.name)}" title="Rename">${icon('pencil')}</button>
          <button class="btn sm ghost icon" data-fdel="${esc(rel2)}" data-name="${esc(e.name)}" data-type="${e.type}" title="Delete">${icon('trash')}</button>
        </span></div>`;
    }).join('') : '<div class="empty">This folder is empty</div>');
  if ($('[data-up]', list)) $('[data-up]', list).onclick = () => openDir(parts.slice(0, -1).join('/'));
  $$('[data-frow]', list).forEach((row) => (row.onclick = (ev) => {
    if (ev.target.closest('button')) return;
    if (row.dataset.ftype === 'dir') openDir(row.dataset.frow);
    else openFile(row.dataset.frow);
  }));
  $$('[data-fdl]', list).forEach((b) => (b.onclick = async () => {
    const res = await attempt(() => call('files:download', b.dataset.fdl), b);
    if (res?.url) saveDownload(res.url);
  }));
  $$('[data-fren]', list).forEach((b) => (b.onclick = async () => {
    const name = await promptBox({ title: `Rename ${b.dataset.name}`, value: b.dataset.name, ok: 'Rename' });
    if (!name || name === b.dataset.name) return;
    if ((await attempt(() => call('files:rename', { rel: b.dataset.fren, name }))) === null) return;
    if (F.open?.path === b.dataset.fren) { F.open = null; drawEditor(); }
    openDir(F.dir);
  }));
  $$('[data-fdel]', list).forEach((b) => (b.onclick = async () => {
    const ok = await confirmBox({ title: `Delete ${b.dataset.name}?`, body: `${b.dataset.type === 'dir' ? 'This folder and everything in it go' : 'It goes'} to the Recycle Bin on the PC, so you can get ${b.dataset.type === 'dir' ? 'them' : 'it'} back from there.`, ok: 'Delete', danger: true });
    if (!ok) return;
    if ((await attempt(() => call('files:delete', b.dataset.fdel), b)) === null) return;
    if (F.open?.path === b.dataset.fdel || F.open?.path?.startsWith(b.dataset.fdel + '/')) { F.open = null; drawEditor(); }
    toast(`Moved ${b.dataset.name} to the Recycle Bin`, 'ok', 2500);
    openDir(F.dir);
  }));
}

async function openFile(rel) {
  if (F.open?.dirty) {
    const ok = await confirmBox({ title: 'Discard your changes?', body: `You haven't saved <span class="mono">${esc(F.open.path)}</span>.`, ok: 'Discard', danger: true });
    if (!ok) return;
  }
  let r;
  try {
    r = await call('files:read', rel);
  } catch (e) {
    return toast(e.message, 'err', 6000);
  }
  F.open = { ...r, orig: r.text, dirty: false };
  const dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
  if (dir !== F.dir) await openDir(dir, { quiet: true });
  else $$('[data-frow]').forEach((row) => row.classList.toggle('active', row.dataset.frow === rel));
  drawEditor();
}

function drawEditor() {
  const ed = $('#fEditor');
  if (!ed) return;
  const f = F.open;
  if (!f) {
    ed.innerHTML = `<div class="files-empty">${icon('file')}<div>Choose a file to edit it</div><div class="small faint">Configs (.toml, .json, .properties, .yml…) open here. Other files can be downloaded.</div></div>`;
    return;
  }
  const lines = f.text.split('\n').length;
  ed.innerHTML = `
    <div class="ed-head">
      <div class="grow" style="min-width:0"><div class="ed-path mono">${esc(f.path)}<span class="ed-dirty" id="edDirty" ${f.dirty ? '' : 'hidden'}> ●</span></div>
        <div class="small faint" id="edInfo">${lines} line${lines === 1 ? '' : 's'} · ${esc(fmtBytes(f.size))} · saved ${esc(timeAgo(f.mtime))}</div></div>
      <button class="btn sm ghost" id="edRevert" ${f.dirty ? '' : 'disabled'}>${icon('undo')} Undo changes</button>
      <button class="btn sm primary" id="edSave" ${f.dirty ? '' : 'disabled'}>${icon('check')} Save</button>
    </div>
    ${!isStopped() ? `<div class="ed-note">${icon('info')}<span>The server is running. Most settings only take effect after a restart.</span>${isRunning() ? `<button class="btn sm" data-act="restart">${icon('restart')} Restart</button>` : ''}</div>` : ''}
    <div class="ed-body"><pre class="ed-gutter" id="edGutter" aria-hidden="true"></pre><textarea id="edText" class="ed-text" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off"></textarea></div>`;
  wireControls(ed);
  const ta = $('#edText');
  const gutter = $('#edGutter');
  ta.value = f.text;
  const numbers = () => { const n = ta.value.split('\n').length; gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); };
  numbers();
  ta.onscroll = () => { gutter.scrollTop = ta.scrollTop; };
  const markDirty = () => {
    f.text = ta.value;
    f.dirty = f.text !== f.orig;
    $('#edDirty').hidden = !f.dirty;
    $('#edSave').disabled = !f.dirty;
    $('#edRevert').disabled = !f.dirty;
  };
  ta.oninput = () => { numbers(); markDirty(); };
  ta.onkeydown = (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      document.execCommand('insertText', false, '  '); // keeps the browser's undo history
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (f.dirty) save();
    }
  };
  $('#edRevert').onclick = () => { ta.value = f.orig; numbers(); markDirty(); };
  const save = async () => {
    if (/\.json$/i.test(f.path)) {
      try { JSON.parse(ta.value); } catch (err) {
        const ok = await confirmBox({ title: 'This JSON has a mistake', body: `${esc(err.message)}<br/><br/>Minecraft or the mod may refuse to load it. Save anyway?`, ok: 'Save anyway', danger: true });
        if (!ok) return;
      }
    }
    const btn = $('#edSave');
    const r = await attempt(() => call('files:write', { rel: f.path, text: ta.value, expectedMtime: f.mtime, crlf: f.crlf, bom: f.bom }), btn);
    if (!r) return;
    Object.assign(f, { orig: ta.value, text: ta.value, dirty: false, mtime: r.mtime, size: r.size });
    markDirty();
    $('#edInfo').textContent = `${ta.value.split('\n').length} lines · ${fmtBytes(r.size)} · saved just now`;
    toast(`Saved ${f.path.split('/').pop()}`, 'ok', 2000);
    if (f.path === 'server.properties') refreshProps();
  };
  $('#edSave').onclick = save;
}

// ---------------------------------------------------------------- settings: remote access
const RA_KIND = { lan: 'Home network', tailscale: 'Tailscale · from anywhere', other: 'Other network' };

function raDevices(r) {
  if (!r.sessions.length) return `<div class="empty">No devices signed in yet.</div>`;
  return `<table class="table"><thead><tr><th>Device</th><th>Last used</th><th></th></tr></thead><tbody>
    ${r.sessions.map((d) => `<tr>
      <td><b style="font-weight:500">${esc(d.device)}</b>${d.current ? ' <span class="ra-tag lan">This browser</span>' : d.connected ? ' <span class="ra-tag lan">Connected now</span>' : ''}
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
      <div class="card">${raDevices(r)}</div>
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
        <div class="grow"><div style="font-weight:500">Remote access</div><div class="hint">Open Spawnpoint in a web browser on your MacBook (or any computer, tablet or phone) and do everything you can here: start and stop, console, players, mods, settings and backups, without touching this PC.</div></div></label>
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
    <div class="card">${raDevices(r)}
      ${r.sessions.length > 1 ? `<div class="row" style="padding-top:12px"><button class="btn sm danger" id="raOutAll">Sign out everywhere</button></div>` : ''}</div>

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
      <div class="row" style="align-items:flex-start;gap:14px"><span class="pl-logo">${icon('discord')}</span>
        <div class="grow"><div style="font-weight:500">Post server updates to a Discord channel</div>
          <div class="hint">In Discord: <b>channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL</b>, then paste it here.</div></div></div>
      <div class="row" style="margin-top:14px"><input class="input mono" id="dcHook" placeholder="https://discord.com/api/webhooks/…" value="${esc(d.webhookUrl)}" spellcheck="false"/>
        <button class="btn" id="dcTest">Test</button><button class="btn primary" id="dcSave">Save</button></div>
      <div class="dc-events">${DISCORD_EVENTS.map(([k, label]) => `<label class="row small" style="gap:8px;cursor:pointer"><input type="checkbox" data-dcev="${k}" ${d.events[k] ? 'checked' : ''} style="accent-color:var(--accent-2)"/>${label}</label>`).join('')}</div>
    </div>

    <div class="section-title">Bot commands</div>
    <div class="card">
      <div class="row" style="gap:12px"><div class="grow"><div style="font-weight:500">Let friends control the server from Discord</div>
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
    </div>

    <div class="section-title">Chat bridge</div>
    ${bridgeSettings(bot)}`;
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
  wireBridgeSettings(body);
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
    case 'ready': return `<span style="color:var(--ok)">Version ${esc(u.newVersion)} is ready to install.</span>`;
    case 'latest': return `You're on the latest version.${u.checkedAt ? ` <span class="faint">Checked ${timeAgo(u.checkedAt)}.</span>` : ''}`;
    case 'error': return `<span style="color:var(--warn)">${esc(u.error)}</span>`;
    default: return 'Checks for updates automatically.';
  }
}

function updateCard() {
  const u = S.update || {};
  return `<div class="row"><img src="logo.svg" style="width:42px;height:42px" alt=""/>
    <div class="grow"><div style="font-weight:500">Spawnpoint ${esc(u.version || S.info.version)}</div><div class="small muted" style="margin-top:4px" id="updLine">${updateLine()}</div></div>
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
  S.crash = await call('crash:last').catch(() => null);
  S.sleep = await call('sleep:status').catch(() => null);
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

  });
  window.sp.onProgress((p) => { S.progress = p; renderTask(); });
  window.sp.onSleep?.((s) => {
    S.sleep = s;
    renderServerCard();
    if (S.page === 'dashboard') renderPage();
    else if (S.page === 'extras' && !$('#slMin:focus')) renderPage();
  });
  window.sp.onCrash?.((c) => {
    const isNew = c && (!S.crash || S.crash.at !== c.at);
    S.crash = c;
    if (isNew) S.crashDone = {};
    if (isNew && !c.recovered && S.page !== 'dashboard') toast(`Server crashed: ${c.title}. See the dashboard.`, 'err', 9000);
    if (S.page === 'dashboard') renderPage();
  });
  window.sp.onUpdate((u) => { S.update = u; renderUpdate(); });
  window.sp.onPlayit((p) => { S.playit = { ...p, enabled: S.playit?.enabled ?? S.config.playit?.enabled }; if (S.page === 'dashboard') rerenderPlayit(); });
  window.sp.onDiscordBot((b) => { S.discordBot = b; if (S.page === 'settings' && S.settingsTab === 'discord' && !$('#dcToken:focus') && !$('#brChan:focus')) renderPage(); else if (S.page === 'extras') renderPage(); });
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
  document.body.innerHTML = `<pre style="padding:30px;color:#f4877b">Spawnpoint failed to start:\n${esc(e.stack || e.message)}</pre>`;
});
