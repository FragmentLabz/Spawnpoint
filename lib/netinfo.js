// Works out which of the PC's network addresses other devices on the home network should use.
// Windows PCs often have several adapters (VPNs, the mobile-hotspot adapter, Hyper-V/VirtualBox,
// Bluetooth), and picking the first one is often wrong.
const os = require('os');
const dgram = require('dgram');

// Adapter names that are never the home network.
const VIRTUAL = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Tailscale|ZeroTier|Hamachi|Radmin|docker|VPN|\bTAP\b|\bTUN\b|WireGuard|NordLynx|Proton|Mullvad|OpenVPN|Cisco|AnyConnect|Fortinet|Bluetooth|Local Area Connection\*|Npcap|Parallels|utun|bridge/i;

function isHomeLan(ip) {
  const p = ip.split('.').map(Number);
  return p[0] === 192 && p[1] === 168 || p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31);
}

/** The local address Windows would use to reach the internet (no packets are actually sent). */
function defaultRouteAddress(timeoutMs = 1500) {
  return new Promise((resolve) => {
    let done = false;
    const sock = dgram.createSocket('udp4');
    const finish = (v) => {
      if (done) return;
      done = true;
      try { sock.close(); } catch { /* closed */ }
      resolve(v);
    };
    const t = setTimeout(() => finish(null), timeoutMs);
    sock.on('error', () => { clearTimeout(t); finish(null); });
    try {
      sock.connect(53, '1.1.1.1', () => {
        clearTimeout(t);
        let addr = null;
        try { addr = sock.address().address; } catch { /* not connected */ }
        finish(addr && addr !== '0.0.0.0' ? addr : null);
      });
    } catch {
      clearTimeout(t);
      finish(null);
    }
  });
}

/**
 * All usable IPv4 addresses, best guess first.
 * @param preferred address the user picked, or the one the router answered UPnP on
 */
async function lanAddresses({ preferred = [], interfaces = os.networkInterfaces(), defaultRoute } = {}) {
  const route = defaultRoute !== undefined ? defaultRoute : await defaultRouteAddress();
  const out = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || /^169\.254\./.test(a.address)) continue;
      const virtual = VIRTUAL.test(name);
      let score = 0;
      const pi = preferred.indexOf(a.address);
      if (pi !== -1) score += 1000 - pi * 100;
      if (!virtual) score += 40;
      if (a.address === route) score += virtual ? 5 : 30;
      if (isHomeLan(a.address)) score += 15;
      if (/^192\.168\.137\./.test(a.address)) score -= 30; // Windows mobile hotspot
      if (/^Wi-?Fi|^WLAN|^Ethernet$|^en\d/i.test(name)) score += 5;
      out.push({ name, address: a.address, virtual, defaultRoute: a.address === route, score });
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

module.exports = { lanAddresses, defaultRouteAddress, VIRTUAL, isHomeLan };
