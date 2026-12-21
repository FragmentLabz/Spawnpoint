const { contextBridge, ipcRenderer } = require('electron');

const call = async (channel, ...args) => {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.data;
};

const on = (channel) => (fn) => {
  const listener = (_e, payload) => fn(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('sp', {
  call,
  onLine: on('server:line'),
  onState: on('server:state'),
  onProgress: on('task:progress'),
  onBusy: on('task:busy'),
  onInstallLog: on('install:log'),
  onBackupsChanged: on('backups:changed'),
  onQuitting: on('app:quitting'),
  onPortStatus: on('net:portStatus'),
  onUpdate: on('update:status'),
  onPerf: on('perf:sample'),
  onPlayit: on('playit:status'),
  onDiscordBot: on('discord:bot'),
  onRemote: on('remote:status'),
  onCrash: on('server:crash'),
  onSleep: on('sleep:status'),
});
