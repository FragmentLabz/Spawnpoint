// Whitelist, operators and bans. Uses server commands when the server is running,
// and edits the JSON files directly when it is stopped.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getJson } = require('./http');
const props = require('./properties');

const FILES = { whitelist: 'whitelist.json', ops: 'ops.json', bans: 'banned-players.json' };

function readList(dir, kind) {
  try {
    const arr = JSON.parse(fs.readFileSync(path.join(dir, FILES[kind]), 'utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeList(dir, kind, arr) {
  fs.writeFileSync(path.join(dir, FILES[kind]), JSON.stringify(arr, null, 2));
}

function lists(dir) {
  return {
    whitelist: readList(dir, 'whitelist').map((e) => ({ name: e.name, uuid: e.uuid })),
    ops: readList(dir, 'ops').map((e) => ({ name: e.name, uuid: e.uuid, level: e.level })),
    bans: readList(dir, 'bans').map((e) => ({ name: e.name, uuid: e.uuid, reason: e.reason, created: e.created })),
  };
}

function dashed(hex) {
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function offlineUuid(name) {
  const h = crypto.createHash('md5').update('OfflinePlayer:' + name).digest();
  h[6] = (h[6] & 0x0f) | 0x30;
  h[8] = (h[8] & 0x3f) | 0x80;
  return dashed(h.toString('hex'));
}

async function lookup(dir, name) {
  const online = props.read(dir).values['online-mode'] !== 'false';
  if (!online) return { name, uuid: offlineUuid(name) };
  try {
    const j = await getJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`);
    return { name: j.name, uuid: dashed(j.id) };
  } catch (e) {
    if (/^(204|404)/.test(e.message) || /Unexpected end of JSON/.test(e.message)) throw new Error(`There's no Minecraft account called "${name}"`);
    throw new Error(`Couldn't look up "${name}": ${e.message}`);
  }
}

const COMMANDS = {
  'whitelist-add': (n) => `whitelist add ${n}`,
  'whitelist-remove': (n) => `whitelist remove ${n}`,
  op: (n) => `op ${n}`,
  deop: (n) => `deop ${n}`,
  ban: (n, reason) => `ban ${n}${reason ? ' ' + reason : ''}`,
  pardon: (n) => `pardon ${n}`,
  kick: (n, reason) => `kick ${n}${reason ? ' ' + reason : ''}`,
};

/** Apply an action. `server` is the ServerManager; uses commands while it's running. */
async function act(dir, server, { action, name, reason }) {
  name = String(name || '').trim();
  if (!/^[A-Za-z0-9_.]{1,16}$/.test(name)) throw new Error('That doesn\'t look like a Minecraft username');
  if (!COMMANDS[action]) throw new Error('Unknown action');
  if (server.state === 'running') {
    server.send(COMMANDS[action](name, reason));
    await new Promise((r) => setTimeout(r, 800));
    return lists(dir);
  }
  if (action === 'kick') throw new Error('The server needs to be running to kick someone');

  const removeFrom = (kind) => writeList(dir, kind, readList(dir, kind).filter((e) => e.name.toLowerCase() !== name.toLowerCase()));
  const addTo = async (kind, extra) => {
    const list = readList(dir, kind);
    if (list.some((e) => e.name.toLowerCase() === name.toLowerCase())) return;
    const who = await lookup(dir, name);
    list.push({ uuid: who.uuid, name: who.name, ...extra });
    writeList(dir, kind, list);
  };
  const stamp = () => new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' +0000');

  switch (action) {
    case 'whitelist-add': await addTo('whitelist', {}); break;
    case 'whitelist-remove': removeFrom('whitelist'); break;
    case 'op': await addTo('ops', { level: 4, bypassesPlayerLimit: false }); break;
    case 'deop': removeFrom('ops'); break;
    case 'ban': await addTo('bans', { created: stamp(), source: 'Spawnpoint', expires: 'forever', reason: reason || 'Banned by an operator.' }); break;
    case 'pardon': removeFrom('bans'); break;
  }
  return lists(dir);
}

module.exports = { lists, act, offlineUuid };
