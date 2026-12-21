FROM node:22.24.0-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=oven/bun:1.4.5-slim /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile \
  && rm -rf /root/.bun/install/cache

COPY . .

ENV NODE_ENV=production
RUN npm run build

EXPOSE 3000

CMD ["node", "server.ts"]
