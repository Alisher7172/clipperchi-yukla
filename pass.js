// The pass Clipperchi puts in its link: t.me/THIS_BOT?start=LIMIT-END-SIGNATURE. Clipperchi's bot.js makes it, so change both together.
// It holds the customer's own Telegram ID in the signature, so it doesn't work for anybody else.
const { createHmac, timingSafeEqual } = require('node:crypto');

const sign = (secret, userId, limit, end) => createHmac('sha256', secret).update(`${userId}:${limit}:${end}`).digest('base64url').slice(0, 32);

// Returns { daily, until }, or null when the pass is made up, somebody else's or over.
function readPass(secret, userId, text, now) {
  const [, limit, end, signature] = /^(\d{1,5})-(\d{1,12})-([\w-]{32})$/.exec(text) ?? [];
  if (!signature || !timingSafeEqual(Buffer.from(signature), Buffer.from(sign(secret, userId, limit, end)))) return null;
  return Number(end) > now ? { daily: Number(limit), until: Number(end) } : null;
}

module.exports = { readPass, sign };
