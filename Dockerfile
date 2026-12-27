FROM node:24-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3-venv ca-certificates && rm -rf /var/lib/apt/lists/*
# YouTube changes often. When links stop working, get a newer yt-dlp: docker compose build --no-cache bot
RUN python3 -m venv /opt/yt && /opt/yt/bin/pip install --no-cache-dir "yt-dlp[default]"
ENV PATH="/opt/yt/bin:$PATH"
WORKDIR /app
COPY . .
CMD ["node", "bot.js"]
