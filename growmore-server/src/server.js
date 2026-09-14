const env = require('./config/env');
const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

const start = async () => {
  await connectDB(env.mongoUri);
  console.log('MongoDB connected');

  

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`GrowMore API listening on port ${env.port} [${env.nodeEnv}]`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down gracefully`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
    server.close(() => process.exit(1));
  });
};

start().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});