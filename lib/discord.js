// Discord link.
//  1. Webhook: posts "server online / stopped / crashed / X joined" to a channel. Just needs a webhook URL.
//  2. Bot (optional): slash commands /status /players /start /modpack /playtime /stop /restart /whitelist in your server.
//     /stop, /restart and /whitelist are limited to people with "Manage Server" by default.
const { EventEmitter } = require('events');

// ---------------------------------------------------------------- chat bridge helpers

const NAME = '([A-Za-z0-9_.]{1,16})';
const DEATH = new RegExp(`^${NAME} (was |were |died|drowned|blew up|burned to death|fell |hit the ground too hard|experienced kinetic energy|went up in flames|went off with a bang|walked into|tried to swim in lava|starved to death|suffocated in a wall|left the confines of this world|didn't want to live|withered away|discovered the floor was lava|froze to death|got finished off|is no more)(.*)$`);

/**
 * Turn one server log line into something worth posting to Discord, or null.
 * Only lines from the game itself count (not from mods or plugins), so nothing can be faked from a mod's log.
 */
function parseChatLine(line) {
  const m = /^((?:\[[^\]]*\]\s*)+):\s(.*)$/.exec(String(line || ''));
  if (!m) return null;
  const prefix = m[1];
  const brackets = prefix.match(/\[[^\]]*\]/g) || [];
  const fromGame = /Server thread\/INFO|^\[\d\d:\d\d:\d\d INFO\]/.test(prefix) && !brackets.slice(2).some((b) => !/minecraft|DedicatedServer|MinecraftServer/i.test(b));
  if (!fromGame) return null;
  const msg = m[2];
  let x;
  if ((x = new RegExp(`^(?:\\[Not Secure\\] )?<${NAME}> (.+)$`).exec(msg))) return { kind: 'chat', name: x[1], text: x[2] };
  if ((x = new RegExp(`^\\* ${NAME} (.+)$`).exec(msg))) return { kind: 'me', name: x[1], text: x[2] };
  if ((x = new RegExp(`^${NAME} has (made the advancement|completed the challenge|reached the goal) \\[(.+)\\]$`).exec(msg))) return { kind: 'advancement', name: x[1], verb: x[2], text: x[3] };
  if ((x = new RegExp(`^${NAME} joined the game$`).exec(msg))) return { kind: 'join', name: x[1] };
  if ((x = new RegExp(`^${NAME} left the game$`).exec(msg))) return { kind: 'leave', name: x[1] };
  if ((x = DEATH.exec(msg))) return { kind: 'death', name: x[1], text: `${x[2]}${x[3]}`.trim() };
  return null;
}

const escMd = (s) => String(s).replace(/([\\*_~`|>])/g, '\\$1').replace(/@/g, '@\u200b');

function formatForDiscord(e) {
  switch (e.kind) {
    case 'chat': return `**${escMd(e.name)}**: ${escMd(e.text)}`;
    case 'me': return `_${escMd(e.name)} ${escMd(e.text)}_`;
    case 'advancement': return `🏆 **${escMd(e.name)}** ${e.verb === 'completed the challenge' ? 'completed the challenge' : e.verb === 'reached the goal' ? 'reached the goal' : 'made the advancement'} **[${escMd(e.text)}]**`;
    case 'join': return `➡️ **${escMd(e.name)}** joined the game`;
    case 'leave': return `⬅️ **${escMd(e.name)}** left the game`;
    case 'death': return `💀 **${escMd(e.name)}** ${escMd(e.text)}`;
    default: return null;
  }
}

/** The console command that shows a Discord message in game. */
function tellrawFor(name, text) {
  const clean = (s, n) => String(s || '').replace(/[\r\n]+/g, ' ').replace(/§/g, '').trim().slice(0, n);
  const body = clean(text, 256);
  if (!body) return null;
  return `tellraw @a ${JSON.stringify(['', { text: '[Discord] ', color: 'blue' }, { text: clean(name, 32), color: 'aqua' }, { text: `: ${body}`, color: 'white' }])}`;
}

const WEBHOOK_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+\/?$/;
const COLORS = { online: 0x34d399, offline: 0x8b93a5, crash: 0xf87171, join: 0x60a5fa, leave: 0x8b93a5, backup: 0xa78bfa, info: 0x60a5fa };

function embedFor(event, d = {}) {
  switch (event) {
    case 'online':
      return {
        color: COLORS.online,
        title: '🟢 Server is online',
        description: d.address ? `Join at **\`${d.address}\`**` : undefined,
        footer: d.version ? { text: d.version } : undefined,
      };
    case 'offline': return { color: COLORS.offline, title: '🔴 Server stopped' };
    case 'crash': return {
      color: COLORS.crash,
      title: '⚠️ Server crashed',
      description: [d.reason && `**${String(d.reason).replace(/\*\*/g, '')}**`, d.detail && String(d.detail).slice(0, 600), d.restarting ? 'Restarting automatically…' : 'It needs restarting from Spawnpoint.'].filter(Boolean).join('\n\n'),
    };
    case 'join': return { color: COLORS.join, description: `**${d.name}** joined the game${d.count !== undefined ? ` · ${d.count} online` : ''}` };
    case 'leave': return { color: COLORS.leave, description: `**${d.name}** left the game${d.count !== undefined ? ` · ${d.count} online` : ''}` };
    case 'restart': return { color: COLORS.info, title: '🔄 Scheduled restart', description: 'Back in a minute.' };
    case 'sleep': return { color: COLORS.offline, title: '💤 Server is asleep', description: 'Nobody was on, so it stopped to save power. Join the server (or use /start) to wake it up.' };
    case 'wake': return { color: COLORS.online, title: '⏰ Waking up', description: d.name ? `**${d.name}** tried to join. Back in about a minute.` : 'Back in about a minute.' };
    default: return { color: COLORS.info, description: String(d.text || event) };
  }
}

class DiscordLink extends EventEmitter {
  /**
   * @param getConfig () => ({webhookUrl, events: {online, offline, crash, join, leave}})
   * @param actions {status(), start(), stop(), restart(), whitelistAdd(name)}
   */
  constructor({ getConfig, actions }) {
    super();
    this.getConfig = getConfig;
    this.actions = actions;
    this.queue = [];
    this.sending = false;
    this.client = null;
    this.bot = { state: 'off' };
    this.bridgeQueue = [];
    this.bridgeTimer = null;
  }

  // ---------------- webhook ----------------

  notify(event, data) {
    const c = this.getConfig();
    if (!c.webhookUrl || !c.events?.[event]) return;
    this.enqueue(c.webhookUrl, { username: 'Spawnpoint', embeds: [embedFor(event, data)] });
  }

  enqueue(url, payload) {
    this.queue.push({ url, payload });
    if (this.queue.length > 30) this.queue.splice(0, this.queue.length - 30);
    this.flush();
  }

  async flush() {
    if (this.sending) return;
    this.sending = true;
    try {
      while (this.queue.length) {
        const { url, payload } = this.queue.shift();
        try {
          const res = await this.post(url, payload);
          if (res.status === 429) {
            const j = await res.json().catch(() => ({}));
            this.queue.unshift({ url, payload });
            await new Promise((r) => setTimeout(r, Math.ceil((j.retry_after || 2) * 1000)));
            continue;
          }
          if (!res.ok) this.emit('error', `Discord webhook answered ${res.status}`);
        } catch (e) {
          this.emit('error', `Couldn't reach Discord: ${e.message}`);
        }
        await new Promise((r) => setTimeout(r, 700));
      }
    } finally {
      this.sending = false;
    }
  }

  post(url, payload) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  }

  async testWebhook(url) {
    if (!WEBHOOK_RE.test(url || '')) throw new Error("That doesn't look like a Discord webhook URL. In Discord: Channel settings → Integrations → Webhooks → Copy Webhook URL.");
    const res = await this.post(url, { username: 'Spawnpoint', embeds: [{ color: COLORS.online, title: '👋 Spawnpoint is connected', description: 'Server updates will be posted in this channel.' }] });
    if (res.status === 401 || res.status === 404) throw new Error('Discord says that webhook doesn’t exist (it may have been deleted). Copy the URL again.');
    if (!res.ok) throw new Error(`Discord answered ${res.status}`);
    return true;
  }

  // ---------------- bot ----------------

  setBot(patch) {
    this.bot = { ...this.bot, ...patch };
    this.emit('bot', this.bot);
  }

  inviteUrl() {
    return this.bot.appId
      ? `https://discord.com/oauth2/authorize?client_id=${this.bot.appId}&scope=bot%20applications.commands&permissions=2048`
      : null;
  }

  commands() {
    const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
    const admin = PermissionFlagsBits.ManageGuild;
    return [
      new SlashCommandBuilder().setName('status').setDescription('Is the Minecraft server online, and how do I join?'),
      new SlashCommandBuilder().setName('players').setDescription("Who's on the Minecraft server right now"),
      new SlashCommandBuilder().setName('start').setDescription('Start the Minecraft server'),
      new SlashCommandBuilder().setName('modpack').setDescription('Get the mods you need to join, as one file to import'),
      new SlashCommandBuilder().setName('playtime').setDescription('Who has played the most on the Minecraft server'),
      new SlashCommandBuilder().setName('stop').setDescription('Stop the Minecraft server (saves the world)').setDefaultMemberPermissions(admin),
      new SlashCommandBuilder().setName('restart').setDescription('Restart the Minecraft server').setDefaultMemberPermissions(admin),
      new SlashCommandBuilder().setName('whitelist').setDescription('Add a player to the whitelist').setDefaultMemberPermissions(admin)
        .addStringOption((o) => o.setName('player').setDescription('Minecraft username').setRequired(true).setMaxLength(16)),
    ].map((c) => c.toJSON());
  }

  bridgeConfig() {
    const b = this.getConfig().bridge || {};
    return { enabled: !!b.enabled, channelId: b.channelId || null };
  }

  async connect(token, { noBridge = false } = {}) {
    await this.disconnect();
    if (!token) throw new Error('Paste your bot token first');
    const { Client, GatewayIntentBits, Events } = require('discord.js');
    const wantBridge = this.bridgeConfig().enabled && !noBridge;
    // Reading chat messages needs the "Message Content" intent, which has to be switched on in the Developer Portal.
    const intents = [GatewayIntentBits.Guilds, ...(wantBridge ? [GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] : [])];
    const client = new Client({ intents });
    this.client = client;
    this.setBot({ state: 'connecting', error: null });

    const register = async (guild) => {
      try {
        await guild.commands.set(this.commands());
      } catch (e) {
        this.emit('error', `Couldn't add commands to ${guild.name}: ${e.message}`);
      }
    };
    client.once(Events.ClientReady, async (c) => {
      this.setBot({ state: 'online', name: c.user.tag, appId: c.application.id, guilds: c.guilds.cache.map((g) => g.name), inviteUrl: null });
      this.setBot({ inviteUrl: this.inviteUrl() });
      await Promise.all(c.guilds.cache.map(register));
    });
    client.on(Events.GuildCreate, (g) => {
      register(g);
      this.setBot({ guilds: client.guilds.cache.map((x) => x.name) });
    });
    client.on(Events.GuildDelete, () => this.setBot({ guilds: client.guilds.cache.map((x) => x.name) }));
    client.on(Events.InteractionCreate, (i) => this.handle(i).catch((e) => this.emit('error', e.message)));
    if (wantBridge) client.on(Events.MessageCreate, (msg) => this.onDiscordMessage(msg));
    client.on(Events.ShardDisconnect, () => this.client === client && this.setBot({ state: 'connecting' }));
    client.on(Events.ShardResume, () => this.client === client && this.setBot({ state: 'online' }));
    try {
      await client.login(token.trim());
    } catch (e) {
      this.client = null;
      if (wantBridge && /DisallowedIntents|disallowed intents|Privileged intent/i.test(`${e.code} ${e.message}`)) {
        // The bridge needs "Message Content Intent"; keep the slash commands working without it.
        await client.destroy().catch(() => {});
        const bot = await this.connect(token, { noBridge: true });
        this.setBot({ bridge: { state: 'error', error: 'intent' } });
        return bot;
      }
      const msg = /TokenInvalid|invalid token|401/i.test(e.code || e.message) ? 'Discord rejected that bot token. Copy it again from the Developer Portal (Bot → Reset Token).' : e.message;
      this.setBot({ state: 'error', error: msg });
      throw new Error(msg);
    }
    this.setBot({ bridge: wantBridge ? { state: 'on', channelId: this.bridgeConfig().channelId } : { state: 'off' } });
    return this.bot;
  }

  // ---------------- chat bridge ----------------

  /** Text channels the bot can post in, for picking the bridge channel. */
  channels() {
    if (!this.client?.isReady?.()) return [];
    const { ChannelType, PermissionFlagsBits } = require('discord.js');
    const me = this.client.user;
    return [...this.client.channels.cache.values()]
      .filter((c) => c.type === ChannelType.GuildText && c.permissionsFor?.(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]))
      .map((c) => ({ id: c.id, name: c.name, guild: c.guild?.name || '' }))
      .sort((a, b) => a.guild.localeCompare(b.guild) || a.name.localeCompare(b.name));
  }

  /** A message in the bridge channel → shown in game (main.js sends the tellraw). */
  onDiscordMessage(msg) {
    const b = this.bridgeConfig();
    if (!b.enabled || msg.channelId !== b.channelId || msg.author?.bot || msg.webhookId) return;
    const name = msg.member?.displayName || msg.author?.globalName || msg.author?.username || 'Someone';
    let text = msg.cleanContent || '';
    if (msg.attachments?.size) text = `${text} [${msg.attachments.size === 1 ? 'an attachment' : `${msg.attachments.size} attachments`}]`.trim();
    if (msg.stickers?.size) text = `${text} [sticker]`.trim();
    if (text) this.emit('chat', { name, text });
  }

  /** A line from the server log → posted in the bridge channel (batched, so a busy chat isn't rate-limited). */
  relay(line) {
    const b = this.bridgeConfig();
    if (!b.enabled || !b.channelId || this.bot.bridge?.state !== 'on') return;
    const e = parseChatLine(line);
    const text = e && formatForDiscord(e);
    if (!text) return;
    this.bridgeQueue.push(text);
    if (this.bridgeQueue.length > 60) this.bridgeQueue.splice(0, this.bridgeQueue.length - 60);
    if (!this.bridgeTimer) this.bridgeTimer = setTimeout(() => this.flushBridge(), 900);
  }

  async flushBridge() {
    this.bridgeTimer = null;
    const lines = this.bridgeQueue.splice(0);
    const b = this.bridgeConfig();
    if (!lines.length || !this.client || !b.channelId) return;
    try {
      const ch = await this.client.channels.fetch(b.channelId);
      let chunk = '';
      for (const l of lines) {
        if (chunk && chunk.length + l.length + 1 > 1900) {
          await ch.send({ content: chunk, allowedMentions: { parse: [] } });
          chunk = '';
        }
        chunk += (chunk ? '\n' : '') + l.slice(0, 1900);
      }
      if (chunk) await ch.send({ content: chunk, allowedMentions: { parse: [] } });
    } catch (e) {
      this.setBot({ bridge: { state: 'error', error: e.message } });
      this.emit('error', `Chat bridge: ${e.message}`);
    }
  }

  async disconnect() {
    const c = this.client;
    this.client = null;
    if (c) await c.destroy().catch(() => {});
    this.setBot({ state: 'off', error: null, guilds: [], name: null });
  }

  /** Handle one slash command. Exposed for tests (takes any object shaped like an interaction). */
  async handle(i) {
    if (!i.isChatInputCommand?.()) return;
    const reply = (content, ephemeral = false) => (i.deferred || i.replied ? i.editReply(content) : i.reply({ content, ephemeral }));
    const st = this.actions.status();
    switch (i.commandName) {
      case 'status': {
        const lines = [`**${st.title}** is ${st.state === 'running' ? '🟢 online' : st.asleep ? '💤 asleep (join or use /start to wake it)' : st.state === 'stopped' ? '🔴 offline' : `🟡 ${st.state}`}`];
        if (st.state === 'running') lines.push(`Players: ${st.players.length}${st.maxPlayers ? `/${st.maxPlayers}` : ''}${st.players.length ? ` (${st.players.join(', ')})` : ''}`);
        if (st.address) lines.push(`Join at \`${st.address}\``);
        return reply(lines.join('\n'));
      }
      case 'players':
        if (st.state !== 'running') return reply('The server is offline.');
        return reply(st.players.length ? `**${st.players.length} online:** ${st.players.join(', ')}` : 'Nobody is online right now.');
      case 'start': {
        if (st.state === 'running') return reply(`It's already online${st.address ? `: \`${st.address}\`` : ''}.`);
        if (st.state === 'starting') return reply("It's already starting, give it a moment.");
        await i.deferReply();
        try {
          await this.actions.start();
        } catch (e) {
          return reply(`Couldn't start it: ${e.message}`);
        }
        const ok = await this.waitFor('running', 180000);
        const now = this.actions.status();
        return reply(ok ? `🟢 The server is online!${now.address ? ` Join at \`${now.address}\`` : ''}` : 'It’s taking a while to start. Check `/status` in a minute.');
      }
      case 'stop':
        if (st.state === 'stopped') return reply("It's already offline.");
        await i.deferReply();
        await this.actions.stop();
        return reply('🔴 Server stopped. The world was saved.');
      case 'restart':
        await i.deferReply();
        await this.actions.restart();
        return reply((await this.waitFor('running', 180000)) ? '🔄 Restarted and back online.' : '🔄 Restarting. Check `/status` in a minute.');
      case 'modpack': {
        if (!this.actions.friendsPack) return reply('Not available.', true);
        await i.deferReply();
        let pack;
        try {
          pack = await this.actions.friendsPack();
        } catch (e) {
          return reply(e.message);
        }
        if (pack.size > 9.5 * 1024 * 1024) return reply(`The pack is too big for Discord (${Math.round(pack.size / 1048576)} MB). Ask whoever runs the server to send it another way.`);
        return i.editReply({ content: `**${pack.name.replace(/\.mrpack$/, '')}**: ${pack.counts.linked + pack.counts.bundled} mods\n${pack.instructions}`, files: [{ attachment: pack.file, name: pack.name }] });
      }
      case 'playtime': {
        const list = (this.actions.playtime?.() || []).filter((p) => p.playMs > 0).sort((a, b) => b.playMs - a.playMs).slice(0, 10);
        if (!list.length) return reply('Nobody has played yet.');
        const h = (ms) => (ms >= 3600000 ? `${(ms / 3600000).toFixed(ms >= 36000000 ? 0 : 1)} h` : `${Math.max(1, Math.round(ms / 60000))} min`);
        const medals = ['🥇', '🥈', '🥉'];
        return reply(`**Most time played**\n${list.map((p, n) => `${medals[n] || `${n + 1}.`} **${p.name}** · ${h(p.playMs)}${p.online ? ' · online now' : ''}`).join('\n')}`);
      }
      case 'whitelist': {
        const name = i.options.getString('player');
        try {
          await this.actions.whitelistAdd(name);
          return reply(`✅ Added **${name}** to the whitelist.`);
        } catch (e) {
          return reply(`Couldn't add ${name}: ${e.message}`, true);
        }
      }
      default:
        return reply('Unknown command.', true);
    }
  }

  waitFor(state, timeoutMs) {
    return new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const s = this.actions.status().state;
        if (s === state) return resolve(true);
        if (Date.now() - start > timeoutMs || (state === 'running' && s === 'stopped' && Date.now() - start > 5000)) return resolve(false);
        setTimeout(tick, 1000);
      };
      tick();
    });
  }
}

module.exports = { DiscordLink, embedFor, WEBHOOK_RE, parseChatLine, formatForDiscord, tellrawFor };
