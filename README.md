# Spawnpoint

A Minecraft server launcher for Windows. Pick a server type and version, and Spawnpoint downloads, installs and runs it, with a live console, player management, settings editor and backups.

## Installing

1. Go to the [latest release](https://github.com/FragmentLabz/Spawnpoint/releases/latest) and download **Spawnpoint-Setup-x.y.z.exe**.
2. Run it. It installs for your user only (no admin needed) and adds desktop and Start menu shortcuts.
   - The app isn't code-signed, so Windows SmartScreen may say "Windows protected your PC". Click **More info**, then **Run anyway**. This only happens on the first install.
3. The first time you start a server, Windows Firewall asks about **Java**. Allow it on **Private networks** so friends can connect.
4. For friends outside your Wi-Fi, leave **Open port automatically** on (Dashboard → Connect). If it says UPnP isn't available, turn UPnP on in your router's settings, or forward the port by hand.

## Updates

Spawnpoint updates itself. It checks this repo's releases when it starts and every few hours, and downloads new versions in the background. When one is ready, an **Update ready** button appears: click it to restart onto the new version (your server is stopped safely first). If you ignore it, the update installs the next time you close Spawnpoint. You can also check by hand in **Settings → Launcher → Updates**.

## What it does

- **Server types:** Vanilla, Paper, Fabric, Forge, NeoForge. Picks versions straight from Mojang, PaperMC, FabricMC, Forge and NeoForged.
- **Java:** finds Java already on your PC (including the Minecraft Launcher's own copies) and can download the right version (Eclipse Temurin) for you.
- **Console:** live log with colours, filter, and a command box with history (↑ / ↓).
- **Players:** who's online (kick / op / ban), whitelist, operators and bans. Works offline too by editing the files directly.
- **Mods & plugins (Modrinth):** browse and install mods (Fabric, Forge, NeoForge) or plugins (Paper) for your exact version, with required dependencies pulled in automatically. Update everything in one click, switch mods on and off, and install whole **modpacks**: browse Modrinth packs, import a `.mrpack`, install **FTB packs** straight from FTB (pick **FTB** on the Modpacks tab), or import a **CurseForge / ATM server pack** (.zip). Spawnpoint detects the loader and version, moves your old mods aside and keeps your world and `server.properties`. If a pack needs a different Minecraft version or loader, Spawnpoint switches the server for you and keeps your world.
- **Mod pack for friends:** in **Mods → For friends**, one click makes a `.mrpack` with exactly the server's mods. Friends import it into the Modrinth App or Prism Launcher and join. Mods on Modrinth are linked (the file stays tiny), server-only mods are left out, and anything not on Modrinth is copied in. With the Discord bot, friends can type `/modpack` to get it.
- **Upgrade check:** in **Mods → Upgrade check**, pick a newer Minecraft version and see which mods or plugins already have a version for it. **Upgrade** backs up the world, switches the server, updates every mod that's ready and turns off the ones that aren't.
- **Crash explainer:** when the server crashes, the dashboard says why in plain words (a missing mod, a mod made for another Minecraft version, a client-only mod, the wrong Java, out of memory, a port already in use…) with a button to fix it: install the missing mod, turn the broken one off, switch Java, and so on. Discord crash messages say why too.
- **Player stats:** **Players → Stats** shows playtime, last seen, deaths, mob kills, blocks mined and distance for everyone who has played, with an activity chart. Lifetime numbers come from Minecraft's own stats files. `/playtime` in Discord shows the leaderboard.
- **Extras page:**
  - **Sleep when empty:** after a set time with nobody on, the server stops to free up the PC. While it sleeps, Spawnpoint answers on the Minecraft port: the server list shows it as asleep, and the moment someone tries to join it starts again (they rejoin a minute later). Whitelist and bans still apply. The router port and playit.gg tunnel stay open while it sleeps.
  - **Live map:** one click installs BlueMap, accepts its texture download for you and shows the map right in Spawnpoint, with links for your Wi-Fi and (with port forwarding) for friends anywhere.
  - **Voice chat:** one click installs Simple Voice Chat and opens its UDP port on your router too. It's included in the mod pack for friends.
  - **Discord chat bridge:** Minecraft chat, joins, deaths and advancements go to a Discord channel, and messages there show up in game. Uses the bot from Settings → Discord (it needs **Message Content Intent** switched on in the Developer Portal; Spawnpoint explains if it's off).
- **Files:** browse the server folder and edit configs (`.toml`, `.json`, `.properties`, `.yml`…) with line numbers and Ctrl+S. It won't overwrite a file the server changed meanwhile, warns about broken JSON, keeps Windows line endings, and deleted files go to the Recycle Bin. Add, download, rename and make folders, from the PC or from a browser. Nothing outside the server folder can be reached.
- **Performance:** live CPU, memory, TPS (server lag) and player charts for the last 15 minutes or hour.
- **Settings:** a friendly editor for `server.properties`, plus RAM, Java, JVM flags (Aikar's) and auto-restart on crash.
- **Backups:** one-click or scheduled zip backups of the world, safe while people are playing. Restore makes a backup of the current world first.
- **Reset:** in **Settings → Launcher**, **Reset world** backs up the world and deletes it so the next start makes a fresh one (mods and settings stay). **Reset server** backs up the world, moves every server file into an `old-servers` folder and opens setup so you can start from scratch, optionally keeping `server.properties`, the whitelist, ops and bans.
- **Background mode:** closing the window keeps everything running in the system tray. Optionally start with Windows and start the server automatically, so it comes back after a PC restart.
- **Daily restart:** restart at a set time with chat warnings (10, 5, 2, 1 minutes, then a countdown), plus a backup while it's down.
- **Discord:** post "server online", crashes and joins to a channel with a webhook, and/or add a bot with `/status`, `/players`, `/start`, `/modpack`, `/playtime` for everyone and `/stop`, `/restart`, `/whitelist` for admins.
- **Port forwarding:** opens the server port on your router automatically with UPnP while the server runs, and closes it when it stops. A **Check from internet** button tests whether friends can actually reach you, and it warns you if your provider uses CGNAT (where forwarding can't work).
- **playit.gg tunnel:** link a free playit.gg account in a couple of clicks and friends get an address like `name.joinmc.link` that works without any router setup.
- **Windows Firewall:** shows whether Java is allowed through and fixes it in one click (Windows asks for permission once).
- **Import:** point it at an existing server folder (for example one from Crafty Controller) and it runs that instead.
- **Remote control:** use Spawnpoint from a browser on another computer, like a MacBook, without touching the PC. See below.

## Remote control (from your Mac or any other computer)

Spawnpoint can show its whole interface in a web browser on another computer: start and stop, console, players, mods (you can even upload a modpack file from the Mac), settings and backups.

1. On the PC, open **Settings → Remote access**, set a password, and turn **Remote access** on. If Windows asks about the firewall, allow it (or use **Allow through firewall** on that page).
2. On the Mac, open Safari and go to the **Home network** address shown there, for example `http://192.168.1.20:8585`. Sign in with the password; it stays signed in for 30 days.
3. Optional: in Safari choose **File → Add to Dock** to get a Spawnpoint icon on the Mac.

It works on phones too: the layout switches to a tab bar at the bottom. On an iPhone, use Safari's **Share → Add to Home Screen** for an app icon.

It works while the PC is on and Spawnpoint is running (in the tray is fine), so turn on **Start with Windows**. The home network address only works on the same Wi-Fi. To use it from anywhere, install [Tailscale](https://tailscale.com/download) on both computers and sign in to the same account: a Tailscale address then appears on the Remote access page. Don't forward the remote-control port on your router.

A few things only work at the PC: opening folders in File Explorer, Windows' folder and file pickers (type the path instead), and fixing the firewall (Windows asks for permission on the PC). Changing the password signs every browser out, and **Signed-in devices** shows who's signed in.

## Where things live

- Server files: `C:\Users\<you>\Spawnpoint\server` by default (you can choose another folder).
- Backups: the `backups` folder inside the server folder (changeable on the Backups page).
- Old files from **Reset server**: `C:\Users\<you>\Spawnpoint\old-servers\<folder>-<date>` (next to the server folder). Delete them once you're sure you don't need them.
- App settings, downloaded Java and the playit.gg program: `%APPDATA%\Spawnpoint`. The remote-control password is stored only as a scrypt hash.
- playit.gg's key: `%LOCALAPPDATA%\playit_gg\playit.toml` (shared with the official playit program).

## Building from source

```
npm install
npm start                                   # run it
npx electron-builder --win --x64 --dir      # build dist/win-unpacked
```

### Releasing a new version

Releases are built on GitHub's Windows machines by `.github/workflows/release.yml`. Bump `version` in `package.json` and push to `main`:

```
git commit -am "Release 1.2.1"
git push
```

If there's no release for that version yet, the workflow builds `Spawnpoint-Setup-1.2.1.exe` and publishes it with `latest.yml`, and everyone's copy of Spawnpoint picks it up.

Project layout: `main.js` (Electron main process, tray and IPC), `preload.js`, `lib/` (server process, installers, Java, properties, players, backups, reset, UPnP, playit.gg, Discord, Modrinth mods, firewall, performance, remote control), `renderer/` (the UI: plain HTML, CSS and JS; `remote.js` is only loaded when the UI is opened in a browser).
