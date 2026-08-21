import { Hono } from "hono";
import { cors } from "hono/cors";

import roomRouter from "./routes/room.routes.js";
import { securityHeaders } from "./middleware/security.js";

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
  return c.json({ message: "Hello hono" });
});

app.route("/room", roomRouter);

export default app;

export type AppType = typeof app;
