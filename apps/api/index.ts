import { Hono } from "hono";
import { cors } from "hono/cors";
import roomRouter from "./routes/room.routes";
import { startCleanupLoop } from "./cleanup";

export const app = new Hono().basePath("/api");

app.use(
  "*",
  cors({
    origin: "http://localhost:7000",
  }),
);

app.get("/health", (c) => {
  return c.json({ message: "Hello hono" });
});

app.route("/room", roomRouter);

export default {
  port: 8080,
  fetch: app.fetch,
};

export type AppType = typeof app;
