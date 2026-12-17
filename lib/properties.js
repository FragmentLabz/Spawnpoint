// Read and write server.properties while keeping comments, order and unknown keys.
const fs = require('fs');
const path = require('path');

function unescapeValue(v) {
  return v.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, e) => {
    if (e[0] === 'u' && e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
    return { t: '\t', n: '\n', r: '\r', f: '\f' }[e] ?? e;
  });
}

function escapeValue(v) {
  let s = String(v)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  if (s.startsWith(' ')) s = '\\' + s;
  return s;
}

function parseLine(line) {
  const t = line.trimStart();
  if (!t || t[0] === '#' || t[0] === '!') return null;
  const m = /^((?:\\.|[^=:\s\\])+)\s*[=:\s]\s*(.*)$/.exec(t) || /^((?:\\.|[^=:\s\\])+)$/.exec(t);
  if (!m) return null;
  return { key: unescapeValue(m[1]), value: unescapeValue(m[2] || '') };
}

function file(dir) {
  return path.join(dir, 'server.properties');
}

function read(dir) {
  const out = {};
  let text = '';
  try {
    text = fs.readFileSync(file(dir), 'utf8');
  } catch {
    return { exists: false, values: out };
  }
  for (const line of text.split(/\r?\n/)) {
    const p = parseLine(line);
    if (p) out[p.key] = p.value;
  }
  return { exists: true, values: out };
}

function write(dir, patch) {
  let lines = [];
  try {
    lines = fs.readFileSync(file(dir), 'utf8').split(/\r?\n/);
  } catch {
    lines = ['#Minecraft server properties', `#Created by Spawnpoint ${new Date().toString()}`];
  }
  const remaining = { ...patch };
  lines = lines.map((line) => {
    const p = parseLine(line);
    if (p && Object.prototype.hasOwnProperty.call(remaining, p.key)) {
      const v = remaining[p.key];
      delete remaining[p.key];
      return `${p.key}=${escapeValue(v)}`;
    }
    return line;
  });
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [k, v] of Object.entries(remaining)) lines.push(`${k}=${escapeValue(v)}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file(dir), lines.join('\n') + '\n');
  return read(dir);
}

module.exports = { read, write, escapeValue, unescapeValue };
