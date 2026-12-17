// Version lists and download URLs for every supported server type.
const { getJson } = require('./http');

const MOJANG_MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const FABRIC_META = 'https://meta.fabricmc.net/v2';
const PAPER_FILL = 'https://fill.papermc.io/v3/projects/paper';
const PAPER_V2 = 'https://api.papermc.io/v2/projects/paper';
const FORGE_META = 'https://files.minecraftforge.net/net/minecraftforge/forge';
const FORGE_MAVEN = 'https://maven.minecraftforge.net/net/minecraftforge/forge';
const NEO_API = 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge';
const NEO_MAVEN = 'https://maven.neoforged.net/releases/net/neoforged/neoforge';

const cache = new Map();
async function cached(key, fn, ttlMs = 10 * 60 * 1000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Compare version strings like 1.21.4, 1.21.4-pre1, 26.1, 47.3.0. Returns >0 if a is newer. */
function compareVersions(a, b) {
  const split = (v) => {
    const [main, ...rest] = String(v).split(/[-+]/);
    return { nums: main.split('.').map((n) => parseInt(n, 10) || 0), pre: rest.length > 0 };
  };
  const A = split(a);
  const B = split(b);
  const len = Math.max(A.nums.length, B.nums.length);
  for (let i = 0; i < len; i++) {
    const d = (A.nums[i] || 0) - (B.nums[i] || 0);
    if (d) return d;
  }
  if (A.pre !== B.pre) return A.pre ? -1 : 1;
  return String(a).localeCompare(String(b));
}

const isReleaseLike = (v) => /^\d+(\.\d+)+$/.test(v);

// ---------- Mojang (vanilla + Java requirement for everything) ----------

async function mojangManifest() {
  return cached('mojang', () => getJson(MOJANG_MANIFEST));
}

async function mojangVersionJson(id) {
  const m = await mojangManifest();
  const entry = m.versions.find((v) => v.id === id);
  if (!entry) throw new Error(`Minecraft ${id} isn't in Mojang's version list`);
  return cached('mojang:' + id, () => getJson(entry.url), 24 * 60 * 60 * 1000);
}

/** Best guess when Mojang's data can't be reached. */
function guessJava(mc) {
  const [a, b = 0, c = 0] = String(mc).split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  if (a >= 26) return 25; // year-based versions (26.1+)
  if (a === 1) {
    if (b > 20 || (b === 20 && c >= 5)) return 21;
    if (b >= 18) return 17;
    if (b === 17) return 16;
  }
  return 8;
}

async function requiredJava(mc) {
  if (!mc) return null;
  try {
    const j = await mojangVersionJson(mc);
    return j.javaVersion?.majorVersion || guessJava(mc);
  } catch {
    return guessJava(mc);
  }
}

// ---------- per-type version lists ----------

async function listVanilla({ snapshots }) {
  const m = await mojangManifest();
  return m.versions
    .filter((v) => snapshots || v.type === 'release')
    .map((v) => ({ id: v.id, label: v.type === 'release' ? v.id : `${v.id} (${v.type})` }));
}

async function listPaper() {
  return cached('paper', async () => {
    let versions;
    try {
      const j = await getJson(PAPER_FILL);
      versions = Object.values(j.versions || {}).flat();
    } catch {
      const j = await getJson(PAPER_V2);
      versions = j.versions || [];
    }
    return [...new Set(versions)]
      .sort((a, b) => compareVersions(b, a))
      .map((id) => ({ id, label: isReleaseLike(id) ? id : `${id} (pre-release)` }));
  });
}

async function paperDownload(mc) {
  try {
    let build;
    try {
      // Newest first; prefer a STABLE build over experimental ones.
      const builds = await getJson(`${PAPER_FILL}/versions/${mc}/builds`);
      build = builds.find((b) => b.channel === 'STABLE') || builds[0];
    } catch {
      build = await getJson(`${PAPER_FILL}/versions/${mc}/builds/latest`);
    }
    if (!build) throw new Error(`Paper has no builds for ${mc} yet`);
    const dl = build.downloads['server:default'] || Object.values(build.downloads)[0];
    return { url: dl.url, build: String(build.id) };
  } catch (fillErr) {
    try {
      const j = await getJson(`${PAPER_V2}/versions/${mc}/builds`);
      const last = j.builds[j.builds.length - 1];
      return {
        url: `${PAPER_V2}/versions/${mc}/builds/${last.build}/downloads/${last.downloads.application.name}`,
        build: String(last.build),
      };
    } catch {
      throw fillErr;
    }
  }
}

async function listFabric({ snapshots }) {
  const game = await cached('fabric:game', () => getJson(`${FABRIC_META}/versions/game`));
  return game.filter((g) => snapshots || g.stable).map((g) => ({ id: g.version, label: g.stable ? g.version : `${g.version} (snapshot)` }));
}

async function fabricLoaders() {
  const loaders = await cached('fabric:loader', () => getJson(`${FABRIC_META}/versions/loader`));
  return loaders.map((l, i) => ({ id: l.version, label: `${l.version}${i === 0 ? ' (latest)' : ''}${l.stable ? '' : ' (beta)'}` }));
}

async function fabricServerUrl(mc, loader) {
  const installers = await cached('fabric:installer', () => getJson(`${FABRIC_META}/versions/installer`));
  const inst = installers.find((i) => i.stable) || installers[0];
  return `${FABRIC_META}/versions/loader/${mc}/${loader}/${inst.version}/server/jar`;
}

async function forgeData() {
  return cached('forge', async () => {
    const [meta, promos] = await Promise.all([
      getJson(`${FORGE_META}/maven-metadata.json`),
      getJson(`${FORGE_META}/promotions_slim.json`).catch(() => ({ promos: {} })),
    ]);
    return { meta, promos: promos.promos || {} };
  });
}

async function listForge() {
  const { meta } = await forgeData();
  return Object.keys(meta)
    .filter((mc) => compareVersions(mc, '1.6.4') >= 0)
    .sort((a, b) => compareVersions(b, a))
    .map((id) => ({ id, label: id }));
}

async function forgeLoaders(mc) {
  const { meta, promos } = await forgeData();
  const full = (meta[mc] || []).slice();
  const rec = promos[`${mc}-recommended`];
  const latest = promos[`${mc}-latest`];
  // Each entry looks like "1.20.1-47.3.0" (sometimes with a trailing "-1.7.10" style suffix)
  const items = full.map((f) => ({ full: f, short: f.slice(mc.length + 1) }));
  items.sort((a, b) => compareVersions(b.short, a.short));
  const tag = (s) => {
    const base = s.split('-')[0];
    if (rec && base === rec) return ' (recommended)';
    if (latest && base === latest) return ' (latest)';
    return '';
  };
  const out = items.map((i) => ({ id: i.full, label: i.short + tag(i.short) }));
  // Put the recommended build first, since that is what most modpacks expect.
  const recIdx = out.findIndex((o) => o.label.includes('(recommended)'));
  if (recIdx > 0) out.unshift(...out.splice(recIdx, 1));
  return out;
}

function forgeInstallerUrl(full) {
  return `${FORGE_MAVEN}/${full}/forge-${full}-installer.jar`;
}

/** NeoForge version "21.1.77" -> Minecraft "1.21.1"; "21.0.5" -> "1.21"; "26.1.0.3" -> "26.1". */
function neoToMc(v) {
  const p = v.split('-')[0].split('.');
  const major = parseInt(p[0], 10);
  if (major < 25) return `1.${p[0]}${p[1] && p[1] !== '0' ? '.' + p[1] : ''}`;
  return `${p[0]}.${p[1]}${p.length > 3 && p[2] !== '0' ? '.' + p[2] : ''}`;
}

async function neoAll() {
  return cached('neoforge', async () => {
    const j = await getJson(NEO_API);
    return (j.versions || []).filter((v) => !/^0\./.test(v));
  });
}

async function listNeoForge() {
  const all = await neoAll();
  const mcs = [...new Set(all.map(neoToMc))];
  return mcs.sort((a, b) => compareVersions(b, a)).map((id) => ({ id, label: id }));
}

async function neoLoaders(mc) {
  const all = await neoAll();
  const list = all.filter((v) => neoToMc(v) === mc).sort((a, b) => compareVersions(b, a));
  const firstStable = list.find((v) => !v.includes('beta'));
  const ordered = firstStable ? [firstStable, ...list.filter((v) => v !== firstStable)] : list;
  return ordered.map((v, i) => ({ id: v, label: `${v}${v.includes('beta') ? ' (beta)' : i === 0 ? ' (latest)' : ''}` }));
}

function neoInstallerUrl(v) {
  return `${NEO_MAVEN}/${v}/neoforge-${v}-installer.jar`;
}

async function list(type, opts = {}) {
  switch (type) {
    case 'vanilla': return listVanilla(opts);
    case 'paper': return listPaper(opts);
    case 'fabric': return listFabric(opts);
    case 'forge': return listForge(opts);
    case 'neoforge': return listNeoForge(opts);
    default: throw new Error('Unknown server type ' + type);
  }
}

async function loaders(type, mc) {
  switch (type) {
    case 'fabric': return fabricLoaders();
    case 'forge': return forgeLoaders(mc);
    case 'neoforge': return neoLoaders(mc);
    default: return [];
  }
}

module.exports = {
  list,
  loaders,
  requiredJava,
  mojangVersionJson,
  paperDownload,
  fabricServerUrl,
  forgeInstallerUrl,
  neoInstallerUrl,
  compareVersions,
  neoToMc,
  guessJava,
};
