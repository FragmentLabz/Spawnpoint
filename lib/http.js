// Small HTTP helpers built on the global fetch (Node 18+/Electron).
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const UA = 'Spawnpoint/1.0 (Minecraft server launcher for Windows)';

async function getJson(url, { timeoutMs = 20000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${new URL(url).host}`);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`Timed out contacting ${new URL(url).host}`);
    throw e;
  } finally {
    clearTimeout(t);
  }
}

async function getText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${new URL(url).host}`);
  return res.text();
}

/**
 * Download a URL to a file, reporting progress as (receivedBytes, totalBytes).
 * Writes to <dest>.part first so a failed download never leaves a broken file.
 */
async function download(url, dest, onProgress = () => {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status} ${res.statusText} (${url})`);
  const total = Number(res.headers.get('content-length')) || 0;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const part = dest + '.part';
  let received = 0;
  let lastEmit = 0;
  const body = Readable.fromWeb(res.body);
  body.on('data', (chunk) => {
    received += chunk.length;
    const now = Date.now();
    if (now - lastEmit > 100) {
      lastEmit = now;
      onProgress(received, total);
    }
  });
  await pipeline(body, fs.createWriteStream(part));
  onProgress(received, total || received);
  fs.renameSync(part, dest);
  return dest;
}

module.exports = { UA, getJson, getText, download };
