const { connectDB, disconnectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seedData');

(async () => {
  try {
    await connectDB();
    await seedDatabase();
    console.log('[Seed] Seeding completed successfully.');
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
})();
