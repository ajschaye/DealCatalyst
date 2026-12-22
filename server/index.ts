import "./env"; // First, so every setting is loaded before anything reads it
import { createServer } from "http";
import { createApp } from "./app";
import { connectDatabase } from "./db";
import { log } from "./log";
import { OpenAiService } from "./openai";
import { serveStatic } from "./static";
import { DatabaseStorage } from "./storage";

(async () => {
  const app = createApp({
    storage: new DatabaseStorage(connectDatabase().db),
    ai: new OpenAiService(),
  });
  const server = createServer(app);

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV !== "production") {
    // The build drops this branch, so a production install doesn't need vite
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // The defaults are what Replit expects
  const port = Number(process.env.PORT) || 5000;
  const host = process.env.HOST || "0.0.0.0";
  server.listen({ port, host }, () => {
    log(`serving on http://${host}:${port}`);
  });
})();
