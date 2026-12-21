/* Spawnpoint remote control: loaded before app.js when the UI is opened in a web browser.
 * Gives app.js the same window.sp it has in the app window, but over HTTP to the PC:
 * calls go to POST /api/call, live updates arrive on /api/events (Server-Sent Events).
 * Also shows the sign-in screen, reconnects after the PC restarts Spawnpoint, and handles the
 * few things that belong on this computer (opening links, picking a modpack file to upload). */
'use strict';
(() => {
  const listeners = new Map(); // channel -> Set(fn)
  let info = { name: 'your PC' };
  let clientId = null;
  let bootId = null;
  let es = null;
  let downSince = 0;
  let signedOutShown = false;

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const domReady = new Promise((r) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r()));

  function emit(channel, payload) {
    for (const fn of listeners.get(channel) || []) {
      try { fn(payload); } catch (e) { console.error(e); }
    }
  }
  const on = (channel) => (fn) => {
    if (!listeners.has(channel)) listeners.set(channel, new Set());
    listeners.get(channel).add(fn);
    return () => listeners.get(channel).delete(fn);
  };

  async function post(url, body, { raw = false } = {}) {
    let r;
    try {
      r = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: raw ? { 'X-Spawnpoint': '1' } : { 'Content-Type': 'application/json', 'X-Spawnpoint': '1' },
        body: raw ? body : JSON.stringify(body || {}),
      });
    } catch {
      throw new Error(`Can't reach ${info.name}. Check that the PC is on and Spawnpoint is running.`);
    }
    const j = await r.json().catch(() => ({ ok: false, error: `${info.name} answered ${r.status}` }));
    if (r.status === 401 && j.signedOut) {
      signedOut();
      throw new Error('You were signed out. Sign in again.');
    }
    return j;
  }

  // ---------------------------------------------------------------- sign in

  function loginScreen({ error = '', again = false } = {}) {
    return new Promise((resolve) => {
      domReady.then(() => {
        document.querySelector('.remote-login')?.remove();
        const el = document.createElement('div');
        el.className = 'remote-login';
        el.innerHTML = `<form class="rl-card" autocomplete="on">
            <img src="logo.svg" alt="" class="rl-logo"/>
            <h1>Spawnpoint</h1>
            <p class="rl-sub">${again ? 'You were signed out.' : 'Remote control for'} <b>${esc(info.name)}</b></p>
            <input type="text" name="username" autocomplete="username" value="spawnpoint-${esc(info.name)}" hidden/>
            <input class="input" type="password" name="password" id="rlPass" placeholder="Password" autocomplete="current-password" required autofocus/>
            <div class="rl-err" id="rlErr">${esc(error)}</div>
            <button class="btn primary block" id="rlGo" type="submit">Sign in</button>
            <p class="rl-hint">Set or change this password in Spawnpoint on the PC, under <b>Settings → Remote access</b>.</p>
          </form>`;
        document.body.appendChild(el);
        const pass = $('#rlPass');
        setTimeout(() => pass.focus(), 50);
        el.querySelector('form').onsubmit = async (e) => {
          e.preventDefault();
          const btn = $('#rlGo');
          btn.disabled = true;
          $('#rlErr').textContent = '';
          try {
            const j = await post('/api/login', { password: pass.value });
            if (!j.ok) throw new Error(j.error);
            el.remove();
            resolve();
          } catch (err) {
            $('#rlErr').textContent = err.message;
            pass.select();
          } finally {
            btn.disabled = false;
          }
        };
      });
    });
  }

  function signedOut() {
    if (signedOutShown) return;
    signedOutShown = true;
    es?.close();
    loginScreen({ again: true }).then(() => location.reload());
  }

  async function session() {
    const r = await fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' });
    return r.json();
  }

  // ---------------------------------------------------------------- live updates

  function banner(text) {
    domReady.then(() => {
      let b = $('#remoteDown');
      if (!text) return b?.remove();
      if (!b) {
        b = document.createElement('div');
        b.id = 'remoteDown';
        b.className = 'remote-down';
        document.body.appendChild(b);
      }
      b.innerHTML = `<span class="spinner"></span><span>${text}</span>`;
    });
  }

  function connectEvents() {
    return new Promise((resolve) => {
      es = new EventSource('/api/events');
      es.addEventListener('hello', (e) => {
        const h = JSON.parse(e.data);
        clientId = h.clientId;
        // Spawnpoint restarted on the PC (an update, say), or we were away long enough to miss
        // things: start fresh so everything on screen is current.
        if ((bootId && h.bootId !== bootId) || (downSince && Date.now() - downSince > 3000)) return location.reload();
        bootId = h.bootId;
        downSince = 0;
        banner(null);
        resolve();
      });
      es.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.c === 'app:quitting') {
          downSince = Date.now();
          banner(`Spawnpoint on ${esc(info.name)} is closing or restarting. This page reconnects when it's back.`);
        }
        emit(m.c, m.p);
      };
      es.onerror = async () => {
        if (!downSince) downSince = Date.now();
        if (es.readyState === EventSource.CLOSED) {
          // Refused outright: usually signed out. Otherwise try again shortly.
          const s = await session().catch(() => null);
          if (s && !s.authed) return signedOut();
          setTimeout(() => { es.close(); connectEvents(); }, 3000);
        }
        if (Date.now() - downSince > 1500) banner(`Can't reach ${esc(info.name)}. Reconnecting… (is the PC on, with Spawnpoint running?)`);
      };
    });
  }

  // ---------------------------------------------------------------- startup

  const ready = (async () => {
    let s;
    for (;;) {
      s = await session().catch(() => null);
      if (s) break;
      banner("Can't reach the PC. Retrying…");
      await new Promise((r) => setTimeout(r, 3000));
    }
    banner(null);
    info = s;
    bootId = s.bootId;
    document.title = `Spawnpoint · ${s.name}`;
    if (!s.authed) await loginScreen();
    await connectEvents();
    domReady.then(addBadge);
  })();

  function addBadge() {
    const box = document.querySelector('.side-bottom');
    if (!box || $('#remoteBadge')) return;
    const el = document.createElement('div');
    el.id = 'remoteBadge';
    el.className = 'remote-badge';
    el.innerHTML = `<span class="rb-dot"></span><span class="grow">Remote · <b>${esc(info.name)}</b></span><button class="rb-out" title="Sign out of this browser">Sign out</button>`;
    el.querySelector('.rb-out').onclick = () => window.sp.signOut();
    box.prepend(el);
  }

  // ---------------------------------------------------------------- things done on this computer

  /** Open this computer's file picker (must run inside a click). Resolves to the chosen File objects. */
  function pickFiles({ accept = '', multiple = false } = {}) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      if (accept) input.accept = accept;
      input.multiple = multiple;
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const done = (list) => {
        if (settled) return;
        settled = true;
        input.remove();
        window.removeEventListener('focus', onFocus);
        resolve(list);
      };
      // Some browsers don't fire "cancel"; when the window gets focus back with no file, it was cancelled.
      const onFocus = () => setTimeout(() => { if (!input.files?.length) done([]); }, 800);
      input.addEventListener('cancel', () => done([]));
      input.addEventListener('change', () => done([...(input.files || [])]));
      window.addEventListener('focus', onFocus);
      input.click();
    });
  }

  /** Pick a modpack on this computer and upload it to the PC. Resolves to its path there, or null. */
  async function pickAndUpload() {
    const [f] = await pickFiles({ accept: '.mrpack,.zip' });
    return f ? upload(f) : null;
  }

  function upload(file, kind = '') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/upload?name=${encodeURIComponent(file.name)}${kind ? `&kind=${kind}` : ''}`);
      xhr.setRequestHeader('X-Spawnpoint', '1');
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => emit('task:progress', { text: `Sending ${file.name} to ${info.name}`, got: e.loaded, total: e.lengthComputable ? e.total : file.size });
      const finish = () => emit('task:progress', null);
      xhr.onload = () => {
        finish();
        let j = null;
        try { j = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
        if (xhr.status === 401) { signedOut(); return reject(new Error('You were signed out. Sign in again.')); }
        if (!j?.ok) return reject(new Error(j?.error || `Upload failed (${xhr.status})`));
        resolve(j.data);
      };
      xhr.onerror = () => { finish(); reject(new Error(`Couldn't send the file to ${info.name}`)); };
      xhr.send(file);
    });
  }

  // ---------------------------------------------------------------- window.sp

  async function call(channel, ...args) {
    // These run here, synchronously inside the click, so the browser allows the new tab / file picker.
    if (channel === 'shell:external') {
      if (/^https?:\/\//.test(args[0] || '')) window.open(args[0], '_blank', 'noopener,noreferrer');
      return undefined;
    }
    if (channel === 'playit:openDashboard') {
      window.open('https://playit.gg/account/tunnels', '_blank', 'noopener,noreferrer');
      return undefined;
    }
    if (channel === 'dialog:mrpack') {
      const picked = pickAndUpload();
      await ready;
      return picked;
    }
    if (channel === 'files:upload') {
      // File manager: pick on this computer, upload each, then move it into the server folder.
      const picked = pickFiles({ multiple: true });
      await ready;
      const out = { added: [], skipped: [] };
      for (const f of await picked) {
        const tmp = await upload(f, 'file');
        const r = await call('files:place', { rel: args[0]?.rel || '', name: f.name, upload: tmp });
        if (r.added) out.added.push(r.added);
        else out.skipped.push(r.skipped);
      }
      return out;
    }
    await ready;
    const j = await post('/api/call', { channel, args, clientId });
    if (!j.ok) throw new Error(j.error);
    return j.data;
  }

  window.sp = {
    remote: true,
    get pcName() { return info.name; },
    call,
    signOut: async () => {
      await post('/api/logout').catch(() => {});
      location.reload();
    },
    onLine: on('server:line'),
    onState: on('server:state'),
    onProgress: on('task:progress'),
    onBusy: on('task:busy'),
    onInstallLog: on('install:log'),
    onBackupsChanged: on('backups:changed'),
    onQuitting: on('app:quitting'),
    onPortStatus: on('net:portStatus'),
    onUpdate: on('update:status'),
    onPerf: on('perf:sample'),
    onPlayit: on('playit:status'),
    onDiscordBot: on('discord:bot'),
    onRemote: on('remote:status'),
    onCrash: on('server:crash'),
    onSleep: on('sleep:status'),
  };
})();
