import http from 'node:http';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env, validateServerEnv } from './config/env.js';
import { createApp } from './app.js';
import { initSocketServer } from './realtime/socket.js';
import { markShuttingDown } from './routes/index.js';
import { warmPublicWebsiteAssetsCache } from './services/websiteContent.service.js';

validateServerEnv();

let server;
let isShuttingDown = false;

async function startServer() {
  await connectDatabase();

  const app = createApp();
  server = http.createServer(app);
  initSocketServer(server);
  server.listen(env.PORT, env.HOST, () => {
    console.log(`[SERVER] Running in ${env.NODE_ENV} mode on http://${env.HOST}:${env.PORT}`);
    warmPublicWebsiteAssetsCache().catch(() => {});
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  markShuttingDown(true);

  console.log(`[SERVER] ${signal} received. Shutting down gracefully...`);
  const forceTimer = setTimeout(() => {
    console.error('[SERVER] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
    process.exit(exitCode);
  } catch (err) {
    console.error(`[SERVER ERROR] Shutdown failed: ${err?.message || err}`);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (err) => {
  console.error(`[SERVER ERROR] Unhandled rejection: ${err?.message || err}`);
  shutdown('UNHANDLED_REJECTION', 1);
});

process.on('uncaughtException', (err) => {
  console.error(`[SERVER ERROR] Uncaught exception: ${err?.message || err}`);
  shutdown('UNCAUGHT_EXCEPTION', 1);
});

startServer().catch(async (err) => {
  console.error(`[STARTUP ERROR] Could not start server: ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
