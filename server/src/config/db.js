import path from 'node:path';
import mongoose from 'mongoose';

let memoryServer = null;
let dbMeta = {
  mode: 'disconnected',
  uri: null,
};

function maskMongoUri(uri) {
  if (!uri) return null;
  return uri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:***@');
}

export function getDatabaseMeta() {
  return {
    ...dbMeta,
    readyState: mongoose.connection.readyState,
    connected: mongoose.connection.readyState === 1,
  };
}

export async function connectDatabase({
  uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/faultlab',
  allowEmbeddedFallback = process.env.ALLOW_EMBEDDED_MONGO_FALLBACK === 'true',
  forceEmbedded = false,
} = {}) {
  if (mongoose.connection.readyState === 1) {
    return getDatabaseMeta();
  }

  if (!forceEmbedded) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 2500,
      });
      dbMeta = {
        mode: 'external-mongodb',
        uri: maskMongoUri(uri),
      };
      console.log(`[DB] Connected to MongoDB at ${dbMeta.uri}`);
      return getDatabaseMeta();
    } catch (primaryErr) {
      if (!allowEmbeddedFallback) {
        throw primaryErr;
      }
      console.warn(
        `[DB] Primary MongoDB (${maskMongoUri(uri)}) unreachable (${primaryErr.message}). Booting embedded mongod fallback...`
      );
    }
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const downloadDir = path.resolve(process.cwd(), '..', '.mongodb-binaries');
  memoryServer = await MongoMemoryServer.create({
    binary: {
      downloadDir,
    },
  });
  const embeddedUri = memoryServer.getUri('faultlab');
  await mongoose.connect(embeddedUri);
  dbMeta = {
    mode: 'embedded-mongod',
    uri: embeddedUri,
  };
  console.log(`[DB] Connected to embedded MongoDB (mongod) at ${embeddedUri}`);
  return getDatabaseMeta();
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  dbMeta = {
    mode: 'disconnected',
    uri: null,
  };
}
