// Windows Firewall: check whether Java can accept connections, and fix it in one click.
// Fixing needs admin, so it runs a small PowerShell script elevated (Windows shows a UAC prompt).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const GROUP = 'Spawnpoint';
const psQuote = (s) => `'${String(s).replace(/'/g, "''")}'`;

function runPowerShell(script, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, timeout: timeoutMs, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message).trim().split(/\r?\n/)[0]));
        resolve(stdout.trim());
      });
  });
}

/**
 * @returns {state: 'ok'|'blocked'|'missing'|'unsupported', allow, block, portRules, profile}
 *  ok      - an allow rule exists for this java.exe or the port, and nothing blocks it
 *  blocked - a block rule exists (usually from dismissing the "Allow access" pop-up)
 *  missing - no rule yet; Windows will ask the first time the server starts
 */
async function status(javaPath, port) {
  if (process.platform !== 'win32') return { state: 'unsupported' };
  if (!javaPath) return { state: 'missing', reason: 'no-java' };
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
$j = ${psQuote(javaPath)}
$rules = @(Get-NetFirewallApplicationFilter -Program $j | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' -and $_.Enabled -eq 'True' })
$allow = @($rules | Where-Object { $_.Action -eq 'Allow' }).Count
$block = @($rules | Where-Object { $_.Action -eq 'Block' }).Count
$ports = @(Get-NetFirewallRule -Group ${psQuote(GROUP)} | Where-Object { $_.Enabled -eq 'True' -and $_.Action -eq 'Allow' } | Get-NetFirewallPortFilter | Where-Object { $_.LocalPort -eq '${Number(port) || 25565}' }).Count
$profile = (Get-NetConnectionProfile | Select-Object -First 1).NetworkCategory
@{ allow = $allow; block = $block; portRules = $ports; profile = "$profile" } | ConvertTo-Json -Compress`;
  const out = await runPowerShell(script);
  const j = JSON.parse(out || '{}');
  const state = j.block > 0 ? 'blocked' : j.allow > 0 || j.portRules > 0 ? 'ok' : 'missing';
  return { state, allow: j.allow, block: j.block, portRules: j.portRules, profile: j.profile || null };
}

/** Remove block rules for this Java and add allow rules for it and the port. Shows a UAC prompt. */
async function fix(javaPath, port) {
  if (process.platform !== 'win32') throw new Error('This only works on Windows');
  if (!javaPath) throw new Error('Choose a Java installation first');
  port = Number(port) || 25565;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spawnpoint-fw-'));
  const scriptFile = path.join(dir, 'fix.ps1');
  const resultFile = path.join(dir, 'result.txt');
  fs.writeFileSync(scriptFile, `
$ErrorActionPreference = 'Stop'
try {
  $j = ${psQuote(javaPath)}
  Get-NetFirewallApplicationFilter -Program $j -ErrorAction SilentlyContinue | Get-NetFirewallRule -ErrorAction SilentlyContinue | Where-Object { $_.Action -eq 'Block' } | Remove-NetFirewallRule
  Get-NetFirewallRule -Group ${psQuote(GROUP)} -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName 'Spawnpoint - Minecraft server (Java)' -Group ${psQuote(GROUP)} -Direction Inbound -Program $j -Action Allow -Profile Any | Out-Null
  New-NetFirewallRule -DisplayName 'Spawnpoint - Minecraft port ${port} (TCP)' -Group ${psQuote(GROUP)} -Direction Inbound -Protocol TCP -LocalPort ${port} -Action Allow -Profile Any | Out-Null
  'ok' | Out-File -Encoding ascii ${psQuote(resultFile)}
} catch {
  ('error: ' + $_.Exception.Message) | Out-File -Encoding ascii ${psQuote(resultFile)}
}
`, 'utf8');
  try {
    await runPowerShell(
      `Start-Process -FilePath 'powershell.exe' -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',${psQuote(`"${scriptFile}"`)}`,
      120000,
    );
  } catch (e) {
    if (/cancel/i.test(e.message)) throw new Error('Windows asked for permission and it was declined, so nothing changed.');
    throw new Error(`Couldn't run the firewall fix: ${e.message}`);
  }
  let result = '';
  try {
    result = fs.readFileSync(resultFile, 'utf8').trim();
  } catch {
    throw new Error("The firewall fix didn't finish. Try again, and click Yes when Windows asks.");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (result !== 'ok') throw new Error(result.replace(/^error:\s*/, '') || 'The firewall fix failed');
  return status(javaPath, port);
}

module.exports = { status, fix };
