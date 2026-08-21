import { Hono } from "hono";
import { cors } from "hono/cors";

import roomRouter from "./routes/room.routes";
import { securityHeaders } from "./middleware/security";

export const app = new Hono().basePath("/api");

app.use(
  "/*",
  cors({
    origin: "http://localhost:3000",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use("/*", securityHeaders());

app.get("/health", (c) => {
  return c.json({ message: "Hello hono" });
});

app.route("/room", roomRouter);

export default {
  port: 8080,
  fetch: app.fetch,
};

export type AppType = typeof app;
