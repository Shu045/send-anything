import { serve } from "bun";
import app from "./index.js";

serve({
  port: 8080,
  fetch: app.fetch,
});

console.log("API running on http://localhost:8080");
