FROM oven/bun:1

WORKDIR /app

COPY package.json bun.lock ./

COPY apps ./apps
COPY packages ./packages

RUN bun install --frozen-lockfile

WORKDIR /app/apps/api

RUN bun run generate

EXPOSE 7000

CMD ["bun", "run", "index.ts"]
