const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { createBot, telegram } = require('./bot.js');
const { readPass, sign } = require('./pass.js');
const { TEXTS } = require('./texts.js');

const START = Date.UTC(2026, 0, 1, 7) / 1000, DAY = 86400, uz = TEXTS.uz; // noon in Tashkent
const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5';
const passFor = (id, limit, end) => `/start ${limit}-${end}-${sign('s', id, limit, end)}`;

function setup(t, youtube) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yukla-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sent = [], state = { now: START, fail: null };
  const call = async (method, params) => {
    if (state.fail === method) throw new Error('network');
    sent.push({ method, ...params, ...(params.video && { found: fs.readFileSync(fileURLToPath(params.video), 'utf8') }) });
  };
  const bot = createBot({ call, secret: 's', clipperchi: 'Clipperchibot', dir, clock: () => state.now, youtube: {
    info: async () => ({ duration: 90.4, width: 1920, height: 1080 }),
    download: async (id, to) => { const file = path.join(to, 'video.mp4'); fs.writeFileSync(file, id); return file; },
    ...youtube,
  } });
  let next = 1;
  const write = async (text, id = 42, message_id = next++) => {
    sent.length = 0;
    await bot.handle({ message: { message_id, text, chat: { id, type: 'private' }, from: { id, language_code: 'uz' } } });
    await bot.work();
    return sent;
  };
  return { bot, dir, sent, state, write };
}

test('a pass works for its owner until its end, and can’t be changed', () => {
  const pass = passFor(42, 10, START + 5).slice(7);
  assert.deepEqual(readPass('s', 42, pass, START), { daily: 10, until: START + 5 });
  for (const args of [['s', 43, pass, START], ['x', 42, pass, START], ['s', 42, pass, START + 5], ['s', 42, pass.replace(/^10/, '99'), START], ['s', 42, 'yukla', START], ['s', 42, '', START]]) assert.equal(readPass(...args), null);
});

test('without a pass it sends people to Clipperchi, and with one it delivers the video', async t => {
  const { write, dir } = setup(t);
  const [refused] = await write(LINK);
  assert.equal(refused.text, uz.noPass);
  assert.equal(refused.reply_markup.inline_keyboard[0][0].url, 'https://t.me/Clipperchibot?start=yukla');
  assert.equal((await write(passFor(7, 10, START + DAY)))[0].text, uz.noPass); // somebody else's

  assert.equal((await write(passFor(42, 10, START + DAY)))[0].text, uz.menu(10, 10, '02.01.2026'));
  assert.equal((await write('https://www.tiktok.com/@a/video/1'))[0].text, uz.notLink);
  const video = (await write(LINK)).find(m => m.method === 'sendVideo');
  assert.equal(video.found, 'dQw4w9WgXcQ');
  assert.equal(video.duration, 90);
  assert.equal(video.caption, uz.ready(9));
  assert.deepEqual(fs.readdirSync(dir), []); // nothing stays on the disk
});

test('the daily limit counts delivered links and opens again at midnight in Tashkent', async t => {
  const { write, state } = setup(t);
  await write(passFor(42, 2, START + 5 * DAY));
  await write(LINK, 42, 100);
  assert.equal((await write(LINK, 42, 100)).length, 0); // Telegram delivered it twice
  state.fail = 'sendVideo';
  assert.equal((await write(LINK)).at(-1).text, uz.failed); // not counted
  state.fail = null;
  assert.equal((await write(LINK)).at(-1).caption, uz.ready(0));
  assert.equal((await write(LINK))[0].text, uz.used(2));
  state.now += 12 * 3600 - 1;
  assert.equal((await write(LINK))[0].text, uz.used(2));
  state.now += 1;
  assert.equal((await write(LINK)).at(-1).caption, uz.ready(1));
  state.now += 5 * DAY;
  assert.equal((await write(LINK))[0].text, uz.noPass);
});

test('long and broken videos are explained and not counted', async t => {
  let info = async () => ({ duration: 4000 });
  const { write } = setup(t, { info: () => info() });
  await write(passFor(42, 1, START + DAY));
  assert.equal((await write(LINK)).at(-1).text, uz.tooLong);
  info = async () => { throw Object.assign(new Error('private'), { say: 'failed' }); };
  assert.equal((await write(LINK)).at(-1).text, uz.failed);
  assert.match((await write('/start'))[0].text, /1\/1/);
});

test('languages have the same texts, fit Telegram’s limits, and the choice sticks', async t => {
  for (const lang of Object.values(TEXTS)) {
    assert.deepEqual(Object.keys(lang), Object.keys(uz));
    assert.ok(lang.about.length <= 512 && lang.short.length <= 120);
  }
  const { bot, sent } = setup(t);
  const press = async data => { sent.length = 0; await bot.handle({ callback_query: { id: 'q', data, from: { id: 42 } } }); return sent[1]; };
  assert.equal((await press('lang')).reply_markup.inline_keyboard.length, 3);
  assert.equal((await press('lang:ru')).text, TEXTS.ru.noPass);
  assert.equal((await press('lang:constructor')).text, TEXTS.ru.noPass);
});

test('calls to the Telegram server return results and report refusals', async t => {
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    res.end(JSON.stringify(req.url === '/botT/ok' ? { ok: true, result: JSON.parse(body) } : { ok: false, error_code: 403, description: 'blocked' }));
  });
  await new Promise(done => server.listen(0, done));
  t.after(() => server.close());
  const call = telegram('T', `http://localhost:${server.address().port}`);
  assert.deepEqual(await call('ok', { text: 'o‘zbek' }), { text: 'o‘zbek' });
  await assert.rejects(call('bad'), { code: 403 });
});
