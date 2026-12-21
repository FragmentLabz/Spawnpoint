// Sleep when empty: while the real server is stopped to save the PC's memory and CPU, Spawnpoint
// listens on the Minecraft port itself and speaks just enough of the protocol to:
//   - show the server in the multiplayer list as "asleep" (status ping), and
//   - wake it up when someone tries to join (they get "waking up, rejoin in a minute").
// Protocol: https://minecraft.wiki/w/Java_Edition_protocol (handshake, status, login start/disconnect).
const net = require('net');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const MAX_PACKET = 4096;

function readVarInt(buf, offset) {
  let value = 0;
  let shift = 0;
  let pos = offset;
  for (;;) {
    if (pos >= buf.length) return null; // need more bytes
    const b = buf[pos++];
    value |= (b & 0x7f) << shift;
    if (!(b & 0x80)) return { value, size: pos - offset };
    shift += 7;
    if (shift > 35) throw new Error('VarInt too big');
  }
}

function writeVarInt(n) {
  const out = [];
  let v = n >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v) b |= 0x80;
    out.push(b);
  } while (v);
  return Buffer.from(out);
}

function writeString(s) {
  const b = Buffer.from(s, 'utf8');
  return Buffer.concat([writeVarInt(b.length), b]);
}

function readString(buf, offset) {
  const len = readVarInt(buf, offset);
  if (!len) return null;
  const start = offset + len.size;
  if (start + len.value > buf.length) return null;
  return { value: buf.subarray(start, start + len.value).toString('utf8'), size: len.size + len.value };
}

function packet(id, ...parts) {
  const body = Buffer.concat([writeVarInt(id), ...parts]);
  return Buffer.concat([writeVarInt(body.length), body]);
}

/** A data: URL for server-icon.png, if the server has one (shown in the multiplayer list). */
function faviconFor(serverDir) {
  try {
    const png = fs.readFileSync(path.join(serverDir, 'server-icon.png'));
    return png.length < 64 * 1024 ? `data:image/png;base64,${png.toString('base64')}` : null;
  } catch {
    return null;
  }
}

class WakeListener extends EventEmitter {
  /**
   * @param getInfo () => ({ motd, maxPlayers, serverDir, allowed(name) -> true | 'reason' })
   */
  constructor({ getInfo }) {
    super();
    this.getInfo = getInfo;
    this.server = null;
    this.port = null;
    this.sockets = new Set();
  }

  get listening() {
    return !!this.server;
  }

  start(port) {
    if (this.server && this.port === port) return Promise.resolve();
    return this.stop().then(() => new Promise((resolve, reject) => {
      const srv = net.createServer((sock) => this.handle(sock));
      srv.once('error', (e) => {
        reject(e.code === 'EADDRINUSE' ? new Error(`Port ${port} is still in use, so players can't wake the server.`) : e);
      });
      srv.listen(port, '0.0.0.0', () => {
        this.server = srv;
        this.port = port;
        srv.on('error', () => {});
        resolve();
      });
    }));
  }

  /** Stop listening and drop any open connections, so the real server can take the port. */
  stop() {
    const srv = this.server;
    this.server = null;
    this.port = null;
    for (const s of this.sockets) s.destroy();
    this.sockets.clear();
    if (!srv) return Promise.resolve();
    return new Promise((r) => srv.close(() => r()));
  }

  handle(sock) {
    this.sockets.add(sock);
    sock.setTimeout(10000, () => sock.destroy());
    sock.on('close', () => this.sockets.delete(sock));
    sock.on('error', () => {});
    let buf = Buffer.alloc(0);
    let state = 'handshake';
    let protocol = 0;
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > MAX_PACKET * 2) return sock.destroy();
      // Very old clients (before 1.7) send a "legacy ping" starting with 0xFE; just hang up.
      if (state === 'handshake' && buf[0] === 0xfe) return sock.destroy();
      try {
        for (;;) {
          const len = readVarInt(buf, 0);
          if (!len) return;
          if (len.value > MAX_PACKET) return sock.destroy();
          if (buf.length < len.size + len.value) return;
          const body = buf.subarray(len.size, len.size + len.value);
          buf = buf.subarray(len.size + len.value);
          const id = readVarInt(body, 0);
          if (!id) return sock.destroy();
          const data = body.subarray(id.size);
          if (state === 'handshake') {
            if (id.value !== 0x00) return sock.destroy();
            const pv = readVarInt(data, 0);
            const host = readString(data, pv.size);
            const next = readVarInt(data, pv.size + host.size + 2);
            protocol = pv.value;
            state = next.value === 1 ? 'status' : 'login';
          } else if (state === 'status') {
            if (id.value === 0x00) sock.write(packet(0x00, writeString(JSON.stringify(this.statusJson(protocol)))));
            else if (id.value === 0x01) {
              sock.end(packet(0x01, data.subarray(0, 8)));
              this.emit('ping');
              return;
            }
          } else if (state === 'login') {
            if (id.value !== 0x00) return sock.destroy();
            const name = readString(data, 0)?.value?.slice(0, 16) || 'Someone';
            const ok = this.getInfo().allowed?.(name) ?? true;
            const reason = ok === true
              ? { text: '', extra: [{ text: 'The server was asleep and is waking up now.\n\n', color: 'green' }, { text: 'Rejoin in about a minute.', color: 'gray' }] }
              : { text: typeof ok === 'string' ? ok : "You can't wake this server up.", color: 'red' };
            sock.end(packet(0x00, writeString(JSON.stringify(reason))));
            if (ok === true) this.emit('wake', { name });
            return;
          }
        }
      } catch {
        sock.destroy();
      }
    });
  }

  statusJson(protocol) {
    const info = this.getInfo();
    const motd = String(info.motd || 'A Minecraft Server').replace(/§./g, '').split('\n')[0].slice(0, 59);
    const out = {
      version: { name: 'Asleep', protocol: protocol || 767 },
      players: { max: Number(info.maxPlayers) || 20, online: 0, sample: [] },
      description: { text: '', extra: [{ text: `${motd}\n`, color: 'white' }, { text: 'Zzz... asleep. Join to wake it up!', color: 'gray', italic: true }] },
      enforcesSecureChat: false,
    };
    const icon = info.serverDir ? faviconFor(info.serverDir) : null;
    if (icon) out.favicon = icon;
    return out;
  }
}

module.exports = { WakeListener, readVarInt, writeVarInt, writeString, readString, packet };
