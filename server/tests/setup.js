import fs from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Book } from '../src/models/Book.js';
import { BorrowTransaction } from '../src/models/BorrowTransaction.js';
import { Dispute } from '../src/models/Dispute.js';
import { GeoCache } from '../src/models/GeoCache.js';
import { Notification } from '../src/models/Notification.js';
import { Request } from '../src/models/Request.js';
import { User } from '../src/models/User.js';

let replSet;

export async function setupTestDB() {
  process.env.NODE_ENV = 'test';
  process.env.BCRYPT_SALT_ROUNDS = '4'; // Fast hashing in tests only

  const localMongod = 'C:\\Program Files\\MongoDB\\Server\\5.0\\bin\\mongod.exe';
  const binaryOpts = fs.existsSync(localMongod) ? { systemBinary: localMongod } : undefined;

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    ...(binaryOpts ? { binary: binaryOpts } : {}),
  });

  const uri = replSet.getUri();
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  await Promise.all([
    User.syncIndexes(),
    Book.syncIndexes(),
    Request.syncIndexes(),
    BorrowTransaction.syncIndexes(),
    Notification.syncIndexes(),
    Dispute.syncIndexes(),
    GeoCache.syncIndexes(),
  ]);
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function teardownTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
  }
}
