FROM node:22-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund --legacy-peer-deps \
  && npm cache clean --force

COPY . .

ENV NODE_ENV=production
RUN npm run build

EXPOSE 3000

CMD ["node", "server.ts"]
