const http = require('http');
const env = require('./config/env');
const { connectDB, isUsingMemoryDb } = require('./config/db');
const app = require('./app');
const { initSocket } = require('./services/socketService');
const { seedDatabaseIfEmpty } = require('./utils/seedData');

async function startServer() {
  try {
    await connectDB();

    // Auto-seed departments, doctors, and default admin/patient accounts if DB is empty
    // (No hardcoded appointment data — all bookings happen live via the app & MongoDB)
    await seedDatabaseIfEmpty();

    const server = http.createServer(app);
    initSocket(server, env.isDev ? '*' : env.clientUrl);

    server.listen(env.port, () => {
      console.log(`=====================================================`);
      console.log(`  SmartQ API Server running on http://localhost:${env.port}`);
      console.log(`  Mode: ${env.nodeEnv} | DB: ${isUsingMemoryDb() ? 'Embedded MongoDB' : 'MongoDB'}`);
      console.log(`  Socket.IO: Enabled`);
      console.log(`=====================================================`);
    });
  } catch (err) {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  }
}

startServer();
