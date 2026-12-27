// Everything the bot says, in three languages.
const LANGS = { uz: '🇺🇿 O‘zbekcha', ru: '🇷🇺 Русский', en: '🇬🇧 English' };

const uz = {
  about: 'YouTube havolasidan videoni olib beradi. Keyin uni Clipperchi botiga yuborib, qisqa kliplar qilasiz.\n\nClipperchi tarifi borlar uchun.',
  short: 'YouTube havolasidan video. Clipperchi botining yordamchisi.',
  menu: (left, daily, until) => `<b>Clipperchi Yukla</b>\n\n1. YouTube havolasini shu yerga yuboring.\n2. Videoni olasiz: 1 soatgacha, 1080p gacha.\n3. Videoni Clipperchi botiga uzating va kliplarni tanlang.\n\nBugun qoldi: <b>${left}/${daily}</b> ta havola\nTarif ${until} gacha faol.\n\nFaqat o‘zingizniki bo‘lgan yoki ruxsat olingan videolarni yuboring.`,
  noPass: '<b>Clipperchi Yukla</b>\nBu bot YouTube havolasidan videoni olib beradi. U Clipperchi tarifi borlar uchun.\n\nPastdagi tugma orqali Clipperchi botini oching va u yerdan shu botga qayting. Tarifingiz tugagan yoki yangilangan bo‘lsa ham shunday qiling.',
  open: '✂️ Clipperchi botini ochish', lang: '🌐 Til', menuButton: '‹ Menyu',
  notLink: 'YouTube havolasini yuboring. Masalan: https://youtu.be/…\n\nTikTok va Instagram videolari allaqachon qisqa, ularni olmaymiz.',
  used: daily => `Bugungi ${daily} ta havola tugadi. Yangilari Toshkent vaqti bilan soat 00:00 da ochiladi.`,
  queued: ahead => ahead ? `✅ Havola navbatda. Sizdan oldin: ${ahead}.` : '⏳ Videoni olyapmiz. Uzun video bir necha daqiqa oladi.',
  ready: left => `✅ Tayyor. Endi shu videoni Clipperchi botiga uzating.\nBugun yana ${left} ta havola qoldi.`,
  tooLong: 'Bu video 1 soatdan uzun. 1 soatgacha bo‘lgan videoni yuboring. Bu havola hisoblanmadi.',
  tooBig: 'Bu video 2 GB dan katta, Telegram uni qabul qilmaydi. Bu havola hisoblanmadi.',
  failed: 'Bu videoni ololmadik. U yopiq, jonli efirda, yoshga cheklangan yoki YouTube uni bermayapti. Birozdan keyin qayta yuboring. Bu havola hisoblanmadi.',
  commands: { start: 'Menyuni ochish' },
};

const ru = {
  about: 'Скачивает видео по ссылке YouTube. Потом отправьте его в бот Clipperchi, чтобы сделать короткие клипы.\n\nДля тех, у кого есть тариф Clipperchi.',
  short: 'Видео по ссылке YouTube. Помощник бота Clipperchi.',
  menu: (left, daily, until) => `<b>Clipperchi Yukla</b>\n\n1. Отправьте сюда ссылку на YouTube.\n2. Получите видео: до 1 часа, до 1080p.\n3. Перешлите видео в бот Clipperchi и выберите клипы.\n\nОсталось на сегодня ссылок: <b>${left}/${daily}</b>\nТариф действует до ${until}.\n\nОтправляйте только свои видео или те, на которые есть разрешение.`,
  noPass: '<b>Clipperchi Yukla</b>\nЭтот бот скачивает видео по ссылке YouTube. Он для тех, у кого есть тариф Clipperchi.\n\nОткройте бот Clipperchi кнопкой ниже и вернитесь оттуда сюда. Сделайте так же, если тариф закончился или вы его обновили.',
  open: '✂️ Открыть Clipperchi', lang: '🌐 Язык', menuButton: '‹ Меню',
  notLink: 'Отправьте ссылку на YouTube. Например: https://youtu.be/…\n\nВидео из TikTok и Instagram уже короткие, их мы не скачиваем.',
  used: daily => `Ссылки на сегодня закончились: ${daily}. Новые откроются в 00:00 по Ташкенту.`,
  queued: ahead => ahead ? `✅ Ссылка в очереди. Перед вами: ${ahead}.` : '⏳ Скачиваем видео. Длинное видео займёт несколько минут.',
  ready: left => `✅ Готово. Теперь перешлите это видео в бот Clipperchi.\nОсталось на сегодня ссылок: ${left}.`,
  tooLong: 'Это видео длиннее 1 часа. Отправьте видео до 1 часа. Эта ссылка не засчитана.',
  tooBig: 'Это видео больше 2 ГБ, Telegram его не примет. Эта ссылка не засчитана.',
  failed: 'Не удалось скачать это видео. Оно закрыто, идёт в прямом эфире, ограничено по возрасту или YouTube его не отдаёт. Попробуйте ещё раз немного позже. Эта ссылка не засчитана.',
  commands: { start: 'Открыть меню' },
};

const en = {
  about: 'Gets a video from a YouTube link. Then send it to the Clipperchi bot to make short clips.\n\nFor people with a Clipperchi plan.',
  short: 'Videos from YouTube links. The Clipperchi bot’s helper.',
  menu: (left, daily, until) => `<b>Clipperchi Yukla</b>\n\n1. Send a YouTube link here.\n2. Get the video: up to 1 hour, up to 1080p.\n3. Forward the video to the Clipperchi bot and choose clips.\n\nLinks left today: <b>${left}/${daily}</b>\nYour plan is active until ${until}.\n\nOnly send videos that are yours or that you have permission to use.`,
  noPass: '<b>Clipperchi Yukla</b>\nThis bot gets videos from YouTube links. It’s for people with a Clipperchi plan.\n\nOpen the Clipperchi bot with the button below and come back here from there. Do the same if your plan ended or you renewed it.',
  open: '✂️ Open Clipperchi', lang: '🌐 Language', menuButton: '‹ Menu',
  notLink: 'Send a YouTube link. For example: https://youtu.be/…\n\nTikTok and Instagram videos are already short, so we don’t get those.',
  used: daily => `You’ve used today’s ${daily} links. New ones open at 00:00 Tashkent time.`,
  queued: ahead => ahead ? `✅ Your link is in the queue. Ahead of you: ${ahead}.` : '⏳ Getting the video. A long one takes a few minutes.',
  ready: left => `✅ Done. Now forward this video to the Clipperchi bot.\nLinks left today: ${left}.`,
  tooLong: 'This video is longer than 1 hour. Send one up to 1 hour. This link wasn’t counted.',
  tooBig: 'This video is over 2 GB, which Telegram doesn’t accept. This link wasn’t counted.',
  failed: 'We couldn’t get this video. It’s private, live, age-restricted, or YouTube isn’t giving it. Try again a little later. This link wasn’t counted.',
  commands: { start: 'Open the menu' },
};

module.exports = { LANGS, TEXTS: { uz, ru, en } };
