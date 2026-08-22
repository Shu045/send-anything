FROM oven/bun:1

WORKDIR /app

COPY package.json bun.lock ./

COPY apps ./apps
COPY packages ./packages

RUN bun install --frozen-lockfile

WORKDIR /app/apps/api

EXPOSE 7000

CMD ["sh", "-c", "bun run generate && bun run index.ts"]
