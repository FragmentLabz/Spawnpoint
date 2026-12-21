// Crash explainer: reads the end of the log (and the crash report, if Minecraft wrote one) after the
// server stops unexpectedly, and says in plain words what went wrong, with a fix to click where there is one.
//
// analyze() returns { kind, title, detail, mod, actions, evidence }:
//   mod      { id, name, file } of the mod most likely at fault, when we can tell
//   actions  [{ kind: 'install'|'disable'|'updateMods'|'ram'|'java'|'backups'|'console'|'version', ... label }]
//   evidence a few log lines that show it, for the "details" toggle
// title and detail are plain text; detail may use **bold** and `code` (the UI and Discord both render that).
const fs = require('fs');
const path = require('path');

// Things that aren't mods, so a stack trace mentioning them isn't evidence against anyone.
const NOT_MODS = new Set(['minecraft', 'java', 'fabricloader', 'fabric-loader', 'forge', 'neoforge', 'fml', 'mixinextras', 'mixin', 'quilt_loader']);

/** Newest crash report written since `since` (ms), as text (capped). */
function latestCrashReport(serverDir, since) {
  const dir = path.join(serverDir, 'crash-reports');
  let best = null;
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!/\.txt$/i.test(f)) continue;
      const st = fs.statSync(path.join(dir, f));
      if (st.mtimeMs >= since - 5000 && (!best || st.mtimeMs > best.mtime)) best = { file: path.join(dir, f), mtime: st.mtimeMs };
    }
  } catch {
    return null;
  }
  if (!best) return null;
  try {
    const buf = fs.readFileSync(best.file);
    return { file: best.file, text: buf.subarray(0, 300 * 1024).toString('utf8') };
  } catch {
    return null;
  }
}

const clean = (s) => String(s || '').trim();

/**
 * @param o.lines       log lines (strings) from this run, oldest first
 * @param o.crashReport crash report text, or null
 * @param o.mods        { modId: { file, name, enabled } } from jarinfo.indexFolder (empty for vanilla/paper)
 * @param o.type        server type
 * @param o.mcVersion   Minecraft version
 * @param o.exitCode    process exit code
 */
function analyze({ lines = [], crashReport = null, mods = {}, type = null, mcVersion = null, exitCode = null } = {}) {
  const log = lines.slice(-1500).join('\n');
  const all = crashReport ? `${log}\n${crashReport}` : log;
  const modFor = (id, fallbackName) => {
    const key = clean(id).toLowerCase();
    const m = mods[key];
    return { id: key, name: m?.name || fallbackName || key, file: m?.file || null };
  };
  const nameOf = (id, fallbackName) => modFor(id, fallbackName).name;
  const evidence = (re, n = 6) => {
    const out = [];
    for (const l of all.split('\n')) {
      if (re.test(l)) out.push(l.trim());
      if (out.length >= n) break;
    }
    return out;
  };
  const disable = (m) => (m?.file ? [{ kind: 'disable', file: m.file, label: `Turn off ${m.name}` }] : []);
  const result = (o) => ({ actions: [], mod: null, evidence: [], ...o });
  let m;

  // ---- the port is taken (another server, or a second copy of this one)
  if (/FAILED TO BIND TO PORT|Address already in use|BindException/i.test(log)) {
    const port = (/Perhaps a server is already running on that port\?|port[^\d]{0,20}(\d{2,5})/i.exec(log) || [])[1];
    return result({
      kind: 'port',
      title: 'The server port is already in use',
      detail: `Another program is using ${port ? `port ${port}` : 'the server port'}, usually another Minecraft server (or a second copy of this one) that's still running. Close it, or change **Server port** in Settings.`,
      actions: [{ kind: 'props', label: 'Open server settings' }],
      evidence: evidence(/BIND|Address already in use|already running/i),
    });
  }

  // ---- wrong Java
  if ((m = /class file version (\d+)(?:\.\d+)?/.exec(all)) && /UnsupportedClassVersionError|more recent version of the Java/.test(all)) {
    const major = parseInt(m[1], 10) - 44;
    return result({
      kind: 'java',
      title: `This server needs Java ${major}`,
      detail: `Something in the server was built for Java ${major}, but it's running on an older Java. Spawnpoint can download Java ${major} and use it.`,
      actions: [{ kind: 'java', major, label: `Use Java ${major}` }],
      evidence: evidence(/UnsupportedClassVersionError|class file version/),
    });
  }
  if ((m = /requires (?:version )?([^\n]*?) of (?:'Java' \()?java\)?,? but only the wrong version is present: (\d+)/i.exec(all))) {
    const want = parseInt((/(\d+)/.exec(m[1]) || [])[1], 10);
    return result({
      kind: 'java',
      title: want ? `This server needs Java ${want}` : 'This server needs a newer Java',
      detail: `A mod needs Java ${m[1].trim()}, but the server runs on Java ${m[2]}.`,
      actions: want ? [{ kind: 'java', major: want, label: `Use Java ${want}` }] : [{ kind: 'launcher', label: 'Open Java settings' }],
      evidence: evidence(/of java|Java \d/i),
    });
  }

  // ---- out of memory
  if (/Could not reserve enough space for (?:object heap|\d+KB object heap)|Invalid maximum heap size/i.test(all)) {
    return result({
      kind: 'ram',
      title: "Java couldn't get the memory it was given",
      detail: 'The server is set to use more memory (RAM) than Java can take on this PC. Lower **Max memory** in Settings → Launcher.',
      actions: [{ kind: 'ram', label: 'Change memory' }],
      evidence: evidence(/heap/i),
    });
  }
  if (/java\.lang\.OutOfMemoryError/.test(all)) {
    return result({
      kind: 'ram',
      title: 'The server ran out of memory',
      detail: 'Minecraft used all the memory (RAM) it was allowed. Give it more in Settings → Launcher. Big modpacks usually want 6–8 GB.',
      actions: [{ kind: 'ram', label: 'Give it more memory' }],
      evidence: evidence(/OutOfMemoryError/),
    });
  }

  // ---- Fabric: missing or wrong-version dependencies, incompatible mods
  const FABRIC_ID = String.raw`(?:mod )?(?:'([^']+)' \(([^)]+)\)|'?([\w.\-]+)'?)`;
  const missing = new RegExp(String.raw`Mod '([^']+)' \(([^)]+)\)[^\n]*? requires [^\n]*? of ${FABRIC_ID},? which is missing`, 'g');
  const found = [];
  while ((m = missing.exec(all))) found.push({ mod: modFor(m[2], m[1]), depId: clean(m[4] || m[5]).toLowerCase(), depName: m[3] || null });
  // Fabric also prints the fix ("Install fabric-api, version 0.92.0 or later.")
  const installs = [...all.matchAll(/- Install ([\w.\-]+), (?:any version|version [^\n]*?)\./g)].map((x) => x[1].toLowerCase());
  const deps = [...new Set([...found.map((f) => f.depId), ...installs])].filter((d) => d && !NOT_MODS.has(d));
  if (deps.length) {
    const who = found.find((f) => f.depId === deps[0]);
    const names = deps.map((d) => found.find((f) => f.depId === d)?.depName || prettyId(d));
    return result({
      kind: 'missingDep',
      title: deps.length === 1 ? `${who ? who.mod.name : 'A mod'} needs ${names[0]}` : `Some mods need ${listWords(names)}`,
      detail: `${deps.length === 1 ? `${names[0]} isn't installed` : `These aren't installed: ${listWords(names)}`}. ${deps.length === 1 ? 'Install it' : 'Install them'} and start the server again.`,
      mod: who?.mod || null,
      actions: deps.map((d, i) => ({ kind: 'install', id: d, label: `Install ${names[i]}` })),
      evidence: evidence(/which is missing|- Install /),
    });
  }
  const wrong = new RegExp(String.raw`Mod '([^']+)' \(([^)]+)\)[^\n]*? requires (version [^\n]*?|any version) of ${FABRIC_ID},? but only the wrong version is present: ([^!\n]+)!`, 'g');
  const wrongs = [];
  while ((m = wrong.exec(all))) wrongs.push({ mod: modFor(m[2], m[1]), want: m[3].replace(/^version /, ''), depId: clean(m[5] || m[6]).toLowerCase(), depName: m[4] || null, have: clean(m[7]) });
  if (wrongs.length) {
    const mcWrong = wrongs.filter((w) => w.depId === 'minecraft');
    if (mcWrong.length) {
      const w = mcWrong[0];
      return result({
        kind: 'wrongMc',
        title: mcWrong.length === 1 ? `${w.mod.name} isn't made for Minecraft ${w.have}` : `${mcWrong.length} mods aren't made for Minecraft ${w.have}`,
        detail: `${mcWrong.length === 1 ? `${w.mod.name} needs Minecraft ${w.want}` : `${listWords(mcWrong.map((x) => x.mod.name))} need a different Minecraft version`}. Update ${mcWrong.length === 1 ? 'it' : 'them'} (there may be a version for ${w.have}) or turn ${mcWrong.length === 1 ? 'it' : 'them'} off.`,
        mod: w.mod,
        actions: [{ kind: 'updateMods', label: 'Check for mod updates' }, ...mcWrong.flatMap((x) => disable(x.mod)).slice(0, 3)],
        evidence: evidence(/but only the wrong version is present/),
      });
    }
    const loaderWrong = wrongs.find((w) => w.depId === 'fabricloader' || w.depId === 'fabric-loader');
    if (loaderWrong) {
      return result({
        kind: 'loader',
        title: `${loaderWrong.mod.name} needs a newer Fabric`,
        detail: `It needs Fabric loader ${loaderWrong.want}, but the server has ${loaderWrong.have}. Use **Change version or type** in Settings → Launcher and pick the newest loader (your world is kept).`,
        mod: loaderWrong.mod,
        actions: [{ kind: 'version', label: 'Change Fabric version' }, ...disable(loaderWrong.mod)],
        evidence: evidence(/but only the wrong version is present/),
      });
    }
    const w = wrongs.find((x) => !NOT_MODS.has(x.depId)) || wrongs[0];
    const depName = w.depName || nameOf(w.depId) || prettyId(w.depId);
    return result({
      kind: 'depVersion',
      title: `${w.mod.name} needs a different version of ${depName}`,
      detail: `It needs ${depName} ${w.want}, but ${w.have} is installed. Updating your mods usually fixes this.`,
      mod: w.mod,
      actions: [{ kind: 'updateMods', label: 'Check for mod updates' }, ...disable(w.mod)],
      evidence: evidence(/but only the wrong version is present/),
    });
  }
  if ((m = new RegExp(String.raw`Mod '([^']+)' \(([^)]+)\)[^\n]*? is incompatible with [^\n]*?${FABRIC_ID}`).exec(all))) {
    const a = modFor(m[2], m[1]);
    const b = modFor(m[4] || m[5], m[3]);
    return result({
      kind: 'conflict',
      title: `${a.name} doesn't work with ${b.name}`,
      detail: `These two mods can't be installed together. Turn one of them off.`,
      mod: a,
      actions: [...disable(a), ...disable(b)],
      evidence: evidence(/is incompatible with/),
    });
  }

  // ---- Forge / NeoForge: missing or wrong dependencies
  const forgeDeps = [...all.matchAll(/Mod ID: '([\w.\-]+)', Requested by: '([\w.\-]+)', Expected range: '([^']*)', Actual version: '([^']*)'/g)];
  if (forgeDeps.length) {
    const miss = forgeDeps.filter((x) => /MISSING/i.test(x[4]));
    if (miss.length) {
      const ids = [...new Set(miss.map((x) => x[1].toLowerCase()))].filter((d) => !NOT_MODS.has(d));
      const by = modFor(miss[0][2]);
      if (ids.length) {
        return result({
          kind: 'missingDep',
          title: ids.length === 1 ? `${by.name} needs ${prettyId(ids[0])}` : `Some mods need ${listWords(ids.map(prettyId))}`,
          detail: `${ids.length === 1 ? `${prettyId(ids[0])} isn't installed` : `These aren't installed: ${listWords(ids.map(prettyId))}`}. Install ${ids.length === 1 ? 'it' : 'them'} and start the server again.`,
          mod: by,
          actions: ids.map((d) => ({ kind: 'install', id: d, label: `Install ${prettyId(d)}` })),
          evidence: evidence(/Mod ID: '/),
        });
      }
    }
    const x = forgeDeps.find((d) => d[1] === 'minecraft') || forgeDeps[0];
    const by = modFor(x[2]);
    const isMc = x[1] === 'minecraft';
    return result({
      kind: isMc ? 'wrongMc' : 'depVersion',
      title: isMc ? `${by.name} isn't made for Minecraft ${x[4]}` : `${by.name} needs a different version of ${prettyId(x[1])}`,
      detail: isMc
        ? `It needs Minecraft ${x[3]}. Update it (there may be a version for ${x[4]}) or turn it off.`
        : `It needs ${prettyId(x[1])} ${x[3]}, but ${x[4]} is installed. Updating your mods usually fixes this.`,
      mod: by,
      actions: [{ kind: 'updateMods', label: 'Check for mod updates' }, ...disable(by)],
      evidence: evidence(/Mod ID: '/),
    });
  }

  // ---- the same mod twice
  if ((m = /Mod ID:? '([\w.\-]+)' from mod files:?\s*([^\n]+(?:\n\s*-\s*[^\n]+)*)/.exec(all)) || (m = /[Dd]uplicate mods?[^\n]*?'([\w.\-]+)'/.exec(all))) {
    const mod = modFor(m[1]);
    const files = m[2] ? [...m[2].matchAll(/([^\s,\\/]+\.jar)/g)].map((x) => x[1]) : [];
    return result({
      kind: 'duplicate',
      title: `${mod.name} is installed twice`,
      detail: `There are two copies of ${mod.name}${files.length ? ` (${files.join(' and ')})` : ''}. Turn off the older one.`,
      mod,
      actions: files.slice(1).map((f) => ({ kind: 'disable', file: f, label: `Turn off ${f}` })).concat(files.length ? [] : [{ kind: 'mods', label: 'Open mods' }]),
      evidence: evidence(/[Dd]uplicate|from mod files/),
    });
  }

  // From here on we may need to guess which mod is involved.
  const suspect = findSuspect(all, crashReport, mods, modFor);

  // ---- a client-only mod on the server
  if (/invalid dist DEDICATED_SERVER|environment type SERVER|Cannot load class net\.minecraft\.client|net\/minecraft\/client\/[\w/$]+(?![\w/$]*\.class)|NoClassDefFoundError: net\/minecraft\/client|ClassNotFoundException: net\.minecraft\.client/.test(all)) {
    return result({
      kind: 'clientOnly',
      title: suspect ? `${suspect.name} only works on players' computers` : 'A client-only mod is on the server',
      detail: suspect
        ? `${suspect.name} is a client-side mod (graphics, menus, minimaps…). It can't run on a server. Turn it off here; players can still use it themselves.`
        : 'One of the mods only works on players’ computers (graphics, menus, minimaps…) and can’t run on a server. Look for one like that in Mods and turn it off.',
      mod: suspect,
      actions: suspect ? disable(suspect) : [{ kind: 'mods', label: 'Open mods' }],
      evidence: evidence(/DEDICATED_SERVER|environment type SERVER|net[./]minecraft[./]client/),
    });
  }

  // ---- mixin failures (a mod clashing with Minecraft or another mod)
  if (/Mixin(?:ApplyError|TransformerError| apply (?:for mod|failed))|InvalidInjectionException|InvalidMixinException/.test(all)) {
    const mm = /Mixin apply for mod ([\w.\-]+) failed/.exec(all) || /from mod ([\w.\-]+)/.exec(all);
    const mod = mm && !NOT_MODS.has(mm[1].toLowerCase()) ? modFor(mm[1]) : suspect;
    return result({
      kind: 'mixin',
      title: mod ? `${mod.name} clashed with the game or another mod` : 'A mod clashed with the game or another mod',
      detail: `${mod ? mod.name : 'A mod'} couldn't hook into Minecraft. This usually means it's outdated or doesn't work with another mod. Update your mods, or turn it off.`,
      mod,
      actions: [{ kind: 'updateMods', label: 'Check for mod updates' }, ...disable(mod)],
      evidence: evidence(/Mixin|InvalidInjection/),
    });
  }

  // ---- froze and was stopped by the watchdog
  if ((m = /A single server tick took ([\d.]+) seconds/.exec(all)) || /ServerHangWatchdog|Watching Server/.test(all)) {
    const secs = m ? Math.round(parseFloat(m[1])) : null;
    return result({
      kind: 'watchdog',
      title: 'The server froze and stopped itself',
      detail: `${secs ? `One tick took ${secs} seconds` : 'The server stopped responding'}, so Minecraft shut it down to protect the world. It's usually a lag spike: a huge farm, lots of entities, or a mod.${suspect ? ` The crash report points at **${suspect.name}**.` : ''} If it keeps happening, try turning off the newest mods.`,
      mod: suspect,
      actions: suspect ? disable(suspect) : [],
      evidence: evidence(/single server tick|Watchdog/),
    });
  }

  // ---- world files
  if (/Exception reading [^\n]*level\.dat|Failed to load level|Couldn't load level|Failed to read level|Corrupted/i.test(all) && /level|chunk|region/i.test(all)) {
    return result({
      kind: 'world',
      title: 'The world looks damaged',
      detail: "Minecraft couldn't read part of the world files. Restoring the latest backup usually fixes it (Spawnpoint backs up the current world first).",
      actions: [{ kind: 'backups', label: 'Restore a backup' }],
      evidence: evidence(/level\.dat|Failed to load|Corrupt/i),
    });
  }

  // ---- anything else: the headline exception and our best guess at the mod
  const desc = crashReport && (/^Description: (.+)$/m.exec(crashReport) || [])[1];
  const ex = (/^(?:Caused by: )?((?:java|net|com|org|dev|me|io)\.[\w.$]+(?:Exception|Error)(?:: [^\n]{0,160})?)$/m.exec(crashReport || log) || [])[1];
  if (!desc && !ex && !suspect) {
    return result({
      kind: 'unknown',
      title: 'The server stopped unexpectedly',
      detail: `It exited${exitCode !== null && exitCode !== undefined ? ` with code ${exitCode}` : ''} without saying why. The console may show more.`,
      actions: [{ kind: 'console', label: 'Open console' }],
      evidence: lines.slice(-5).map(clean),
    });
  }
  return result({
    kind: 'exception',
    title: suspect ? `The server crashed, probably because of ${suspect.name}` : 'The server crashed',
    detail: `${desc ? `Minecraft says: “${desc}”. ` : ''}${ex ? `The error was \`${ex}\`. ` : ''}${suspect ? `If it happens again, try turning ${suspect.name} off or updating it.` : 'If it happens again, check for mod updates, or turn off the mods you added most recently.'}`,
    mod: suspect,
    actions: [...(Object.keys(mods).length ? [{ kind: 'updateMods', label: 'Check for mod updates' }] : []), ...disable(suspect), { kind: 'console', label: 'Open console' }],
    evidence: [desc && `Description: ${desc}`, ex].filter(Boolean),
  });
}

/** Best guess at the mod behind a crash: the crash report's "Suspected Mods", then jars in the stack trace. */
function findSuspect(all, crashReport, mods, modFor) {
  let m;
  if (crashReport && (m = /Suspected Mods?: ([^\n]+)/.exec(crashReport)) && !/NONE|Unknown/i.test(m[1])) {
    const first = /([^,(]+?) \(([\w.\-]+)\)/.exec(m[1]);
    if (first && !NOT_MODS.has(first[2].toLowerCase())) return modFor(first[2], first[1].trim());
  }
  if ((m = /Failure message: (.+?) \(([\w.\-]+)\) has failed to load correctly/.exec(all))) return modFor(m[2], m[1]);
  if ((m = /-- MOD ([\w.\-]+) --/.exec(all)) && !NOT_MODS.has(m[1].toLowerCase())) return modFor(m[1]);
  // Stack frames end in ~[sodium-fabric-0.5.8.jar:?] — the first one that's an installed mod.
  const byFile = new Map(Object.entries(mods).map(([id, v]) => [v.file.replace(/\.disabled$/i, '').toLowerCase(), { id, ...v }]));
  for (const x of all.matchAll(/\[([^[\]:/\\]+\.jar)(?::[^\]]*)?\]/g)) {
    const hit = byFile.get(x[1].toLowerCase());
    if (hit) return { id: hit.id, name: hit.name, file: hit.file };
  }
  return null;
}

function prettyId(id) {
  const known = { 'fabric-api': 'Fabric API', fabric: 'Fabric API', architectury: 'Architectury API', cloth_config: 'Cloth Config', 'cloth-config': 'Cloth Config', geckolib: 'GeckoLib', kotlinforforge: 'Kotlin for Forge', fabric_language_kotlin: 'Fabric Language Kotlin', 'fabric-language-kotlin': 'Fabric Language Kotlin', balm: 'Balm', yet_another_config_lib_v3: 'YetAnotherConfigLib', yacl: 'YetAnotherConfigLib', owo: 'oωo', 'owo-lib': 'oωo', puzzleslib: 'Puzzles Lib', forgeconfigapiport: 'Forge Config API Port', collective: 'Collective', curios: 'Curios API', trinkets: 'Trinkets', cardinal_components: 'Cardinal Components' };
  return known[id] || id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
function listWords(a) {
  return a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
}

module.exports = { analyze, latestCrashReport, prettyId };
