# Clipperchi Yukla

A Telegram bot that gets YouTube videos (up to 1 hour, 1080p, 2 GB) for people with a Clipperchi plan. They then forward the video to Clipperchi, which cuts it into clips.

Links a day come from the plan: Start 10, Solo 20, Studio 50, Business as agreed. Clipperchi puts a signed pass in its link to this bot, so the two bots can run on different computers.

Only get videos you own or have permission to use. YouTube's terms forbid downloading without its permission.

## Start it on a laptop

1. Install [Git](https://git-scm.com/downloads) and [Docker Desktop](https://www.docker.com/products/docker-desktop/), and open Docker Desktop.
2. In a terminal:
   ```
   git clone https://github.com/Alisher7172/clipperchi-yukla.git
   cd clipperchi-yukla
   copy .env.example .env
   notepad .env
   ```
3. Fill in every line of `.env` and save it. `PARTNER_SECRET` must be the same as in Clipperchi's `.env`.
4. `docker compose up -d --build`
5. `docker compose logs bot` should end with `@YOUR_BOT is running`.

The laptop must stay on, awake and online, with Docker Desktop running. Run only one copy of the bot.

## Later

- New version: `git pull`, then `docker compose up -d --build`
- YouTube links stop working: `docker compose build --no-cache bot`, then `docker compose up -d`
- Stop: `docker compose down`
- Tests: `npm test`
