// Clipperchi Yukla: gets YouTube videos for people who have a Clipperchi plan.
// Start: docker compose up -d --build
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');
const { LANGS, TEXTS } = require('./texts.js');
const { readPass } = require('./pass.js');
const youtubeTools = require('./youtube.js');

const DAY = 86400, ZONE = 5 * 3600; // Tashkent
const LONGEST = 3660; // seconds: Clipperchi takes an hour, plus a little for "1:00:20"
const BIGGEST = 2000 * 1024 * 1024; // what Telegram's own server program can send
const LANES = 2; // videos at once, so a home connection isn't split too thin

// Talks to your own Telegram server. Not fetch: that gives up after 5 minutes, and sending a long video takes longer.
function telegram(token, base) {
  return (method, params = {}, timeout = 30_000) => new Promise((done, fail) => {
    const req = http.request(`${base}/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(timeout) }, async res => {
      try {
        let body = '';
        for await (const part of res.setEncoding('utf8')) body += part;
        const reply = JSON.parse(body);
        if (!reply.ok) throw Object.assign(new Error(`${method}: ${reply.description}`), { code: reply.error_code, retryAfter: reply.parameters?.retry_after });
        done(reply.result);
      } catch (error) { fail(error); }
    });
    req.on('error', fail).end(JSON.stringify(params));
  });
}

function createBot({ call, db: file = ':memory:', secret, clipperchi, dir: videos, youtube = youtubeTools, clock = () => Math.floor(Date.now() / 1000) }) {
  const db = new DatabaseSync(file);
  db.exec(`
    -- daily and until come from the last pass Clipperchi gave them.
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, lang TEXT NOT NULL, daily INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL DEFAULT 0);
    -- One link. state: waiting, working, done, failed
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, message_id INTEGER NOT NULL, video TEXT NOT NULL,
      added INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', UNIQUE (user_id, message_id));
  `);

  // Remembers everybody at their first message.
  function meet(user) {
    const lang = user.language_code?.slice(0, 2);
    db.prepare('INSERT OR IGNORE INTO users (id, lang) VALUES (?, ?)').run(user.id, Object.hasOwn(TEXTS, lang ?? '') ? lang : 'uz');
    return person(user.id);
  }
  const person = id => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const date = seconds => new Date((seconds + ZONE) * 1000).toISOString().slice(0, 10).split('-').reverse().join('.');
  // Links this person can still send today. Failed ones don't count.
  function left(user) {
    const today = Math.floor((clock() + ZONE) / DAY) * DAY - ZONE;
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM links WHERE user_id = ? AND added >= ? AND state != 'failed'").get(user.id, today);
    return Math.max(0, user.daily - n);
  }

  const button = (text, data) => ({ text, callback_data: data });
  const back = t => ({ text: t.open, url: `https://t.me/${clipperchi}?start=yukla` }); // Clipperchi answers with a new pass
  const content = ({ text, rows }) => ({ text, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } });
  const send = (id, view) => call('sendMessage', { chat_id: id, ...content(view) });
  const say = (user, text) => send(user.id, { text, rows: [[button(TEXTS[user.lang].menuButton, 'menu')]] });

  function menu(user) {
    const t = TEXTS[user.lang];
    return { text: user.until > clock() ? t.menu(left(user), user.daily, date(user.until)) : t.noPass, rows: [[back(t)], [button(t.lang, 'lang')]] };
  }

  async function onButton(query) {
    await call('answerCallbackQuery', { callback_query_id: query.id }).catch(() => {}); // too late after a restart, but the button must still work
    const [action, lang] = (query.data ?? '').split(':');
    if (action === 'lang' && Object.hasOwn(TEXTS, lang ?? '')) db.prepare('UPDATE users SET lang = ? WHERE id = ?').run(lang, query.from.id);
    const user = person(query.from.id);
    return send(user.id, action === 'lang' && !lang
      ? { text: '🌐 Til / Язык / Language', rows: Object.entries(LANGS).map(([id, label]) => [button(label, `lang:${id}`)]) }
      : menu(user));
  }

  function onMessage(message, user) {
    const text = message.text ?? '', t = TEXTS[user.lang];
    const pass = readPass(secret, user.id, text.match(/^\/start (\S+)$/)?.[1] ?? '', clock());
    if (pass) db.prepare('UPDATE users SET daily = ?, until = ? WHERE id = ?').run(pass.daily, pass.until, user.id);
    if (text.startsWith('/')) return send(user.id, menu(person(user.id)));
    if (user.until <= clock()) return send(user.id, menu(user));
    const video = youtubeTools.youtubeId(text);
    if (!video) return say(user, t.notLink);
    if (!left(user)) return say(user, t.used(user.daily));
    const ahead = db.prepare("SELECT COUNT(*) AS n FROM links WHERE state = 'waiting'").get().n;
    const { changes } = db.prepare('INSERT OR IGNORE INTO links (user_id, message_id, video, added) VALUES (?, ?, ?, ?)').run(user.id, message.message_id, video, clock());
    if (!changes) return; // Telegram delivered it twice
    work();
    return send(user.id, { text: t.queued(ahead), rows: [] });
  }

  const setState = (link, state) => db.prepare('UPDATE links SET state = ? WHERE id = ?').run(state, link.id);
  const stop = say => Object.assign(new Error(say), { say });

  async function deliver(link) {
    setState(link, 'working');
    const user = person(link.user_id), t = TEXTS[user.lang], dir = path.join(videos, String(link.id));
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      const { bavail, bsize } = await fs.promises.statfs(dir);
      if (bavail * bsize < 5e9) throw new Error('Less than 5 GB of disk space is left');
      const { duration, width, height } = await youtube.info(link.video);
      if (duration > LONGEST) throw stop('tooLong');
      const file = await youtube.download(link.video, dir);
      if ((await fs.promises.stat(file)).size > BIGGEST) throw stop('tooBig');
      await call('sendVideo', {
        chat_id: user.id, video: pathToFileURL(file).href, duration: Math.round(duration), width, height, supports_streaming: true,
        caption: t.ready(left(user)), reply_markup: { inline_keyboard: [[back(t)]] },
      }, 2 * 3600_000);
      setState(link, 'done');
    } catch (error) {
      setState(link, 'failed');
      console.error(`Link ${link.id}:`, error.message);
      if (error.code !== 403) await say(user, t[error.say] ?? t.failed).catch(e => console.error(e.message)); // 403: they blocked the bot
    } finally {
      await fs.promises.rm(dir, { recursive: true, force: true }).catch(e => console.error(e.message));
    }
  }

  // One link per person at a time, so nobody can fill both places.
  const working = Array(LANES).fill(null);
  function work() {
    return Promise.all(working.map((_, i) => working[i] ??= (async () => {
      await null; // lets `working` be set before the loop can end
      for (let link; link = db.prepare("SELECT * FROM links WHERE state = 'waiting' AND user_id NOT IN (SELECT user_id FROM links WHERE state = 'working') ORDER BY id LIMIT 1").get();) await deliver(link);
    })().catch(e => console.error(e.message)).finally(() => { working[i] = null; })));
  }

  // After a restart: whatever was being worked on may be the reason for it, so it isn't tried again by itself.
  async function resume() {
    for (const link of db.prepare("SELECT * FROM links WHERE state = 'working'").all()) {
      setState(link, 'failed');
      await fs.promises.rm(path.join(videos, String(link.id)), { recursive: true, force: true }).catch(e => console.error(e.message));
      const user = person(link.user_id);
      await say(user, TEXTS[user.lang].failed).catch(e => console.error(e.message));
    }
    work();
  }

  async function handle({ message, callback_query: query }) {
    try {
      if (query) { meet(query.from); await onButton(query); }
      else if (message?.chat.type === 'private') await onMessage(message, meet(message.from));
    } catch (error) {
      console.error(error.message); // one failed reply must not stop the bot
    }
  }

  async function run() {
    let me; // the server program may still be starting
    for (let attempt = 1; !me; attempt++) {
      try { me = await call('getMe'); } catch (error) {
        if ([401, 404].includes(error.code) || attempt === 10) throw error;
        await new Promise(done => setTimeout(done, 3000));
      }
    }
    // What people see before they press START. The first language is also for everybody else.
    for (const [i, [lang, t]] of Object.entries(TEXTS).entries()) {
      const commands = Object.entries(t.commands).map(([command, description]) => ({ command, description }));
      for (const [method, params] of [['setMyCommands', { commands }], ['setMyDescription', { description: t.about }], ['setMyShortDescription', { short_description: t.short }]]) {
        await call(method, { ...params, ...(i && { language_code: lang }) }).catch(e => console.error(e.message)); // the bot works without them
      }
    }
    console.log(`@${me.username} is running`);
    await resume();
    for (let offset = 0; ;) {
      let updates;
      try {
        updates = await call('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] }, 60_000);
      } catch (error) {
        if ([401, 404, 409].includes(error.code)) throw error; // wrong token, or a second copy is running
        console.error(error.message);
        await new Promise(done => setTimeout(done, (error.retryAfter ?? 3) * 1000));
        continue;
      }
      await Promise.all(updates.map(handle));
      if (updates.length) offset = updates.at(-1).update_id + 1;
    }
  }

  return { handle, resume, run, work };
}

async function main() {
  const { BOT_TOKEN, CLIPPERCHI_BOT, PARTNER_SECRET, BOT_API_URL, BOT_DB_FILE, VIDEOS_DIR } = process.env;
  for (const [name, value] of Object.entries({ BOT_TOKEN, CLIPPERCHI_BOT, PARTNER_SECRET })) if (!value) throw new Error(`Set ${name} in .env first.`);
  if (!BOT_API_URL) throw new Error('Start the bot with: docker compose up -d --build');
  // Telegram asks you to sign out of its server before using your own. It refuses if that is already done.
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/logOut`, { method: 'POST', signal: AbortSignal.timeout(10_000) }).catch(() => {});
  await createBot({ call: telegram(BOT_TOKEN, BOT_API_URL), db: BOT_DB_FILE, secret: PARTNER_SECRET, clipperchi: CLIPPERCHI_BOT.replace(/^@/, ''), dir: VIDEOS_DIR }).run();
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exit(1); });

module.exports = { createBot, telegram };
