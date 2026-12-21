// Minimal UPnP IGD client: find the router, open/close a port, read its external IP.
// No dependencies: SSDP discovery over UDP, then SOAP calls over HTTP.
const dgram = require('dgram');
const os = require('os');

const SSDP_ADDR = '239.255.255.250';
const SSDP_PORT = 1900;
const SEARCH_TARGETS = [
  'urn:schemas-upnp-org:device:InternetGatewayDevice:1',
  'urn:schemas-upnp-org:device:InternetGatewayDevice:2',
  'urn:schemas-upnp-org:service:WANIPConnection:1',
  'urn:schemas-upnp-org:service:WANPPPConnection:1',
];

const UPNP_ERRORS = {
  402: 'the router rejected the request (invalid arguments)',
  501: 'the router failed to open the port',
  606: 'the router requires authorisation for port forwarding',
  714: 'no such port mapping',
  715: "the router doesn't allow wildcard addresses",
  716: "the router doesn't allow wildcard ports",
  718: 'this port is already forwarded to another device on your network',
  724: 'the router needs the internal and external ports to match',
  725: 'the router only supports permanent mappings',
  726: 'the router needs a specific remote host',
  727: 'the router needs a specific external port',
  728: "the router's port mapping table is full",
};

class UpnpError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

/** IPv4 LAN addresses to search from (one socket each, so the right adapter is used). */
function lanAddresses() {
  const out = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal || /^169\.254\./.test(a.address)) continue;
      if (require('./netinfo').VIRTUAL.test(name)) continue;
      out.push(a.address);
    }
  }
  return out;
}

/**
 * Send SSDP M-SEARCH from every LAN address and collect router description URLs.
 * @returns [{location, localAddress}]
 */
function discover({ timeoutMs = 2500, localAddresses = lanAddresses(), target = { address: SSDP_ADDR, port: SSDP_PORT } } = {}) {
  return new Promise((resolve) => {
    const found = new Map();
    const sockets = [];
    let pending = localAddresses.length;
    if (!pending) return resolve([]);
    const finish = () => {
      sockets.forEach((s) => {
        try { s.close(); } catch { /* already closed */ }
      });
      resolve([...found.values()]);
    };
    const timer = setTimeout(finish, timeoutMs);
    for (const local of localAddresses) {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      sockets.push(sock);
      sock.on('error', () => {
        if (--pending === 0 && !found.size) {
          clearTimeout(timer);
          finish();
        }
      });
      sock.on('message', (msg) => {
        const text = msg.toString();
        const loc = /^location:\s*(.+)$/im.exec(text);
        if (loc && !found.has(loc[1].trim())) found.set(loc[1].trim(), { location: loc[1].trim(), localAddress: local });
      });
      sock.bind(0, local, () => {
        try {
          sock.setMulticastInterface?.(local);
        } catch { /* not multicast target (tests) */ }
        for (const st of SEARCH_TARGETS) {
          const m = Buffer.from(
            `M-SEARCH * HTTP/1.1\r\nHOST: ${SSDP_ADDR}:${SSDP_PORT}\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`,
          );
          sock.send(m, target.port, target.address);
        }
      });
    }
  });
}

const tag = (xml, name) => {
  const m = new RegExp(`<(?:\\w+:)?${name}>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'i').exec(xml);
  return m ? m[1].trim() : null;
};

async function fetchText(url, opts = {}, timeoutMs = 5000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    return { status: res.status, text: await res.text() };
  } finally {
    clearTimeout(t);
  }
}

/** Read a router's description and find its WAN connection service. */
async function describe({ location, localAddress }) {
  const { text } = await fetchText(location);
  const base = tag(text, 'URLBase') || location;
  const services = [...text.matchAll(/<(?:\w+:)?service>([\s\S]*?)<\/(?:\w+:)?service>/gi)].map((m) => ({
    serviceType: tag(m[1], 'serviceType'),
    controlURL: tag(m[1], 'controlURL'),
  }));
  const svc = services.find((s) => /WANIPConnection/i.test(s.serviceType || ''))
    || services.find((s) => /WANPPPConnection/i.test(s.serviceType || ''));
  if (!svc || !svc.controlURL) return null;
  const host = new URL(location).hostname;
  const name = tag(text, 'friendlyName') || tag(text, 'modelName') || host;
  return { controlURL: new URL(svc.controlURL, base).href, serviceType: svc.serviceType, localAddress, routerName: name, routerIp: host };
}

async function soap(gw, action, args = {}) {
  const body = Object.entries(args).map(([k, v]) => `<${k}>${String(v).replace(/[<&>]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' }[c]))}</${k}>`).join('');
  const envelope = `<?xml version="1.0"?>\r\n<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${gw.serviceType}">${body}</u:${action}></s:Body></s:Envelope>`;
  const { status, text } = await fetchText(gw.controlURL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPAction: `"${gw.serviceType}#${action}"` },
    body: envelope,
  });
  if (status >= 400 || /<(?:\w+:)?Fault>/i.test(text)) {
    const code = parseInt(tag(text, 'errorCode') || '0', 10);
    const desc = UPNP_ERRORS[code] || tag(text, 'errorDescription') || `HTTP ${status}`;
    throw new UpnpError(desc, code || status);
  }
  return text;
}

/** True for addresses that can't be reached from the internet (private, CGNAT, link-local). */
function isPrivateIp(ip) {
  const p = String(ip).split('.').map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true;
  return p[0] === 10 || p[0] === 127 || p[0] === 0
    || (p[0] === 172 && p[1] >= 16 && p[1] <= 31)
    || (p[0] === 192 && p[1] === 168)
    || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) // carrier-grade NAT
    || (p[0] === 169 && p[1] === 254);
}

/**
 * Keeps one TCP port forwarded while the server runs.
 * Emits status objects via onStatus: {state: 'off'|'opening'|'open'|'failed'|'closing', ...}
 */
class PortForwarder {
  constructor({ onStatus = () => {}, discoverOpts = {} } = {}) {
    this.onStatus = onStatus;
    this.discoverOpts = discoverOpts;
    this.gw = null;
    this.mapping = null; // {port, internalClient, lease}
    this.renewTimer = null;
    this.status = { state: 'off' };
    this.busy = Promise.resolve();
    this.extras = new Map(); // `${proto}:${port}` -> { port, proto, label, state, error } (voice chat, live map)
    this.wantedExtras = [];
  }

  setStatus(s) {
    this.status = { ...s, at: Date.now() };
    this.onStatus(this.status);
  }

  async findGateway() {
    if (this.gw) return this.gw;
    const found = await discover(this.discoverOpts);
    for (const f of found) {
      try {
        const gw = await describe(f);
        if (gw) {
          this.gw = gw;
          return gw;
        }
      } catch { /* try the next one */ }
    }
    throw new UpnpError(
      "Couldn't find a router that supports UPnP. It may be turned off in your router's settings (look for \"UPnP\"), or you're on a network that blocks it.",
      'NO_GATEWAY',
    );
  }

  async externalIp() {
    const gw = await this.findGateway();
    const xml = await soap(gw, 'GetExternalIPAddress');
    return tag(xml, 'NewExternalIPAddress');
  }

  /** Serialise open/close so a quick stop/start can't race. */
  run(fn) {
    this.busy = this.busy.then(fn, fn);
    return this.busy;
  }

  open(port) {
    return this.run(async () => {
      port = Number(port) || 25565;
      if (this.mapping?.port === port && this.status.state === 'open') return this.status;
      if (this.mapping && this.mapping.port !== port) await this.removeMapping().catch(() => {});
      this.setStatus({ state: 'opening', port });
      // Two tries: if a router we found earlier stops answering (restarted, new IP), search again once.
      for (let attempt = 0; attempt < 2; attempt++) {
        const hadGateway = !!this.gw;
        try {
          await this.addMapping(port);
          break;
        } catch (e) {
          const network = !(e instanceof UpnpError);
          if (network || e.code === 'NO_GATEWAY') this.gw = null;
          if (network && hadGateway && attempt === 0) continue;
          const error = network ? "Your router stopped answering. It may have restarted, or UPnP was turned off." : e.message;
          this.setStatus({ state: 'failed', port, error, code: network ? 'NETWORK' : e.code });
          break;
        }
      }
      if (this.status.state === 'open') await this.syncExtras();
      return this.status;
    });
  }

  /**
   * Extra ports to forward while the main one is open, e.g. [{ port: 24454, proto: 'UDP', label: 'voice chat' }].
   * Applied now if the main port is open, otherwise the next time it opens.
   */
  setExtras(list) {
    this.wantedExtras = (list || []).filter((x) => x && Number(x.port)).map((x) => ({ port: Number(x.port), proto: x.proto === 'UDP' ? 'UDP' : 'TCP', label: x.label || 'Spawnpoint' }));
    return this.run(() => (this.status.state === 'open' ? this.syncExtras() : null));
  }

  async syncExtras() {
    const want = new Map(this.wantedExtras.map((x) => [`${x.proto}:${x.port}`, x]));
    for (const [key, x] of [...this.extras]) {
      if (want.has(key)) continue;
      this.extras.delete(key);
      await soap(this.gw, 'DeletePortMapping', { NewRemoteHost: '', NewExternalPort: x.port, NewProtocol: x.proto }).catch(() => {});
    }
    for (const [key, x] of want) {
      if (this.extras.get(key)?.state === 'open') continue;
      try {
        await this.addExtra(x, this.mapping?.lease ?? 3600);
        this.extras.set(key, { ...x, state: 'open' });
      } catch (e) {
        this.extras.set(key, { ...x, state: 'failed', error: e.message });
      }
    }
    this.setStatus({ ...this.status, extras: [...this.extras.values()] });
  }

  addExtra(x, lease) {
    const add = (l) => soap(this.gw, 'AddPortMapping', {
      NewRemoteHost: '', NewExternalPort: x.port, NewProtocol: x.proto, NewInternalPort: x.port,
      NewInternalClient: this.gw.localAddress, NewEnabled: 1,
      NewPortMappingDescription: `Spawnpoint ${x.label} ${x.port}`, NewLeaseDuration: l,
    });
    return add(lease).catch((e) => (e.code === 725 ? add(0) : Promise.reject(e)));
  }

  async addMapping(port) {
    const gw = await this.findGateway();
    let lease = 3600;
    const add = (l) => soap(gw, 'AddPortMapping', {
      NewRemoteHost: '',
      NewExternalPort: port,
      NewProtocol: 'TCP',
      NewInternalPort: port,
      NewInternalClient: gw.localAddress,
      NewEnabled: 1,
      NewPortMappingDescription: `Spawnpoint Minecraft ${port}`,
      NewLeaseDuration: l,
    });
    try {
      await add(lease);
    } catch (e) {
      if (e.code !== 725) throw e;
      lease = 0; // router only allows permanent mappings; we remove it on stop
      await add(lease);
    }
    this.mapping = { port, internalClient: gw.localAddress, lease };
    let external = null;
    try {
      external = await this.externalIp();
    } catch { /* optional */ }
    clearInterval(this.renewTimer);
    if (lease) this.renewTimer = setInterval(() => this.renew(), (lease / 2) * 1000);
    this.setStatus({
      state: 'open',
      port,
      externalIp: external,
      internalClient: gw.localAddress,
      router: gw.routerName,
      cgnat: external ? isPrivateIp(external) : false,
    });
  }

  async renew() {
    if (!this.mapping || !this.gw) return;
    const { port, lease } = this.mapping;
    for (const x of this.extras.values()) if (x.state === 'open') this.addExtra(x, lease).catch(() => {});
    try {
      await soap(this.gw, 'AddPortMapping', {
        NewRemoteHost: '', NewExternalPort: port, NewProtocol: 'TCP', NewInternalPort: port,
        NewInternalClient: this.gw.localAddress, NewEnabled: 1,
        NewPortMappingDescription: `Spawnpoint Minecraft ${port}`, NewLeaseDuration: lease,
      });
    } catch (e) {
      this.setStatus({ ...this.status, state: 'failed', error: `Renewing the port failed: ${e.message}` });
    }
  }

  async removeMapping() {
    clearInterval(this.renewTimer);
    this.renewTimer = null;
    const m = this.mapping;
    this.mapping = null;
    for (const x of this.extras.values()) {
      if (this.gw) await soap(this.gw, 'DeletePortMapping', { NewRemoteHost: '', NewExternalPort: x.port, NewProtocol: x.proto }).catch(() => {});
    }
    this.extras.clear();
    if (m && this.gw) {
      await soap(this.gw, 'DeletePortMapping', { NewRemoteHost: '', NewExternalPort: m.port, NewProtocol: 'TCP' });
    }
  }

  close() {
    return this.run(async () => {
      if (!this.mapping) {
        if (this.status.state !== 'off') this.setStatus({ state: 'off' });
        return;
      }
      this.setStatus({ ...this.status, state: 'closing' });
      try {
        await this.removeMapping();
      } catch { /* the lease will expire on its own */ }
      this.setStatus({ state: 'off' });
    });
  }
}

module.exports = { PortForwarder, discover, describe, isPrivateIp, lanAddresses, UpnpError };
