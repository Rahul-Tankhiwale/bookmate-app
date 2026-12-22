import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Book } from '../models/Book.js';
import { BookInsightCache } from '../models/BookInsightCache.js';
import { BorrowTransaction } from '../models/BorrowTransaction.js';
import { Dispute } from '../models/Dispute.js';
import { GeoCache } from '../models/GeoCache.js';
import { Notification } from '../models/Notification.js';
import { Request } from '../models/Request.js';
import { User } from '../models/User.js';

async function syncAllIndexes() {
  await connectDB(env.MONGODB_URI);
  await Promise.all([
    User.syncIndexes(),
    Book.syncIndexes(),
    BookInsightCache.syncIndexes(),
    Request.syncIndexes(),
    BorrowTransaction.syncIndexes(),
    Notification.syncIndexes(),
    Dispute.syncIndexes(),
    GeoCache.syncIndexes(),
  ]);
  console.log('All BookMate MongoDB indexes synchronized successfully.');
  await disconnectDB();
}

syncAllIndexes().catch((err) => {
  console.error('Index sync failed:', err);
  process.exit(1);
});
