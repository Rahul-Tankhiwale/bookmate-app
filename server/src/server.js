import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  await connectDB(env.MONGODB_URI);
  console.log('MongoDB connected');

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`BookMate API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async () => {
    console.log('Shutting down gracefully...');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start BookMate server:', err);
  process.exit(1);
});
