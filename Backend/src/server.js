import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env, validateServerEnv } from './config/env.js';
import { createApp } from './app.js';

validateServerEnv();

let server;

async function startServer() {
  await connectDatabase();

  const app = createApp();
  server = app.listen(env.PORT, env.HOST, () => {
    console.log(`[SERVER] Running in ${env.NODE_ENV} mode on http://${env.HOST}:${env.PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`[SERVER] ${signal} received. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  console.error(`[SERVER ERROR] Unhandled rejection: ${err?.message || err}`);
  shutdown('UNHANDLED_REJECTION');
});

startServer().catch(async (err) => {
  console.error(`[STARTUP ERROR] Could not start server: ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
