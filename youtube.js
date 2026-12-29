// Gets a YouTube video with yt-dlp. YouTube's terms forbid this without its permission.
const path = require('node:path');
const execFile = require('node:util').promisify(require('node:child_process').execFile);

// Finds the video in a message. Only the 11-character ID is used, so a message can't send yt-dlp anywhere else.
function youtubeId(text) {
  for (const [link] of text.matchAll(/https?:\/\/\S+/g)) {
    if (!URL.canParse(link)) continue;
    const { hostname, pathname, searchParams } = new URL(link);
    const parts = pathname.split('/');
    const id = hostname === 'youtu.be' ? parts[1]
      : /^((www|m|music)\.)?youtube\.com$/.test(hostname) ? (['shorts', 'live', 'embed'].includes(parts[1]) ? parts[2] : searchParams.get('v')) : null;
    if (/^[\w-]{11}$/.test(id ?? '')) return id;
  }
  return null;
}

// YouTube adds dubbed sound to many videos. Taking picture and sound separately, and `lang` first, keeps the original language.
const ORIGINAL_SOUND = ['-f', 'bv+ba/b', '-S', 'lang,res:1080,vcodec:h264,acodec:aac'];

async function ytdlp(id, args) {
  const python = process.platform === 'win32' ? 'python' : 'python3';
  try {
    const { stdout } = await execFile(python, ['-m', 'yt_dlp', '--ignore-config', '--no-playlist', '--no-warnings', '--js-runtimes', 'node',
      ...ORIGINAL_SOUND, '--merge-output-format', 'mp4', ...args, `https://www.youtube.com/watch?v=${id}`], { timeout: 60 * 60_000, maxBuffer: 64 * 1024 * 1024 });
    return stdout;
  } catch (error) {
    // Private, live, age-limited, removed or blocked. The owner sees which one in the log.
    throw Object.assign(new Error(`YouTube ${id}: ${(error.stderr || error.message).trim().split('\n').at(-1)}`), { say: 'failed' });
  }
}

// { duration, width, height }
async function info(id) {
  const found = JSON.parse(await ytdlp(id, ['--match-filters', '!is_live', '--print', '%(.{duration,width,height})j']) || '{}');
  if (!(found.duration > 0)) throw Object.assign(new Error(`YouTube ${id}: live or without a length`), { say: 'failed' });
  return found;
}

async function download(id, dir) {
  // The name must be known, and a video without separate sound isn't merged.
  await ytdlp(id, ['--remux-video', 'mp4', '-o', path.join(dir, 'video.%(ext)s')]);
  return path.join(dir, 'video.mp4');
}

module.exports = { youtubeId, info, download };
