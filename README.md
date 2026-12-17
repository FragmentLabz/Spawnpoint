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
- **Settings:** a friendly editor for `server.properties`, plus RAM, Java, JVM flags (Aikar's) and auto-restart on crash.
- **Backups:** one-click or scheduled zip backups of the world, safe while people are playing. Restore makes a backup of the current world first.
- **Port forwarding:** opens the server port on your router automatically with UPnP while the server runs, and closes it when it stops. A **Check from internet** button tests whether friends can actually reach you, and it warns you if your provider uses CGNAT (where forwarding can't work).
- **Import:** point it at an existing server folder (for example one from Crafty Controller) and it runs that instead.

## Where things live

- Server files: `C:\Users\<you>\Spawnpoint\server` by default (you can choose another folder).
- Backups: the `backups` folder inside the server folder (changeable on the Backups page).
- App settings and downloaded Java: `%APPDATA%\Spawnpoint`.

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

Project layout: `main.js` (Electron main process and IPC), `preload.js`, `lib/` (server process, installers, Java, properties, players, backups), `renderer/` (the UI: plain HTML, CSS and JS).
