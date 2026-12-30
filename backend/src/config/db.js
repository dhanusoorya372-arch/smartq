const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;
let usingMemoryDb = false;

async function connectDB() {
  mongoose.set('strictQuery', true);

  if (env.useInMemoryDb) {
    return connectInMemory();
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 4000,
    });
    usingMemoryDb = false;
    console.log(`[DB] Connected to MongoDB at ${mongoose.connection.host}/${mongoose.connection.name}`);
    return mongoose.connection;
  } catch (err) {
    if (env.allowInMemoryFallback && env.isDev) {
      console.warn(`[DB] Could not connect to MongoDB (${err.message}). Starting embedded mongodb-memory-server for development...`);
      return connectInMemory();
    }
    console.error('[DB] MongoDB connection failed:', err.message);
    throw err;
  }
}

async function connectInMemory() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'smartq' },
  });
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  usingMemoryDb = true;
  console.log(`[DB] Connected to embedded MongoDB (mongodb-memory-server) at ${uri}`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

function isUsingMemoryDb() {
  return usingMemoryDb;
}

module.exports = { connectDB, disconnectDB, isUsingMemoryDb };
