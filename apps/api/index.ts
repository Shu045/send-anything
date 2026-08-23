import { Hono } from "hono";
import { cors } from "hono/cors";

import roomRouter from "./routes/room.routes.js";
import { securityHeaders } from "./middleware/security.js";
import { startCleanupLoop } from "./cleanup.js";

export const app = new Hono().basePath("/api");

app.use(
  "/*",
  cors({
    origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use("/*", securityHeaders());

app.get("/health", (c) => {
  return c.json({
    status: "ok",
  });
});

app.route("/room", roomRouter);

const port = Number(process.env.PORT) || 3000;
startCleanupLoop();

Bun.serve({
  hostname: "0.0.0.0",
  port,
  fetch: app.fetch,
});

console.log(`API running on port ${port}`);

export type AppType = typeof app;
