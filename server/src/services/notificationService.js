import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { buildNotificationEmailHtml, sendTransactionalEmail } from './emailService.js';

function resolveActionPath(type, relatedEntity) {
  if (relatedEntity?.entityType === 'BorrowTransaction') return '/transactions';
  if (relatedEntity?.entityType === 'Book' && relatedEntity?.entityId) {
    return `/books/${relatedEntity.entityId}`;
  }
  switch (type) {
    case 'REQUEST_RECEIVED':
    case 'EXCHANGE_RECEIVED':
      return '/requests/incoming';
    case 'REQUEST_REJECTED':
      return '/requests/sent';
    case 'REQUEST_CANCELLED':
      return relatedEntity?.entityType === 'Request' ? '/requests/incoming' : '/transactions';
    case 'REQUEST_ACCEPTED':
    case 'BOOK_RESERVED':
    case 'BOOK_HANDED_OVER':
    case 'RETURN_REMINDER':
    case 'RETURN_INITIATED':
    case 'BOOK_RETURNED':
    case 'RESERVATION_EXPIRED':
    case 'DISPUTE_OPENED':
    case 'DISPUTE_UPDATED':
    case 'REVIEW_RECEIVED':
      return '/transactions';
    default:
      return '/notifications';
  }
}

/**
 * Best-effort dual-channel notification creation (Platform In-App + Email) outside ACID transactions.
 */
export async function createNotificationSafe({
  recipientId,
  actorId = null,
  type,
  title,
  message,
  relatedEntity = null,
}) {
  try {
    const notification = await Notification.create({
      recipientId,
      actorId,
      type,
      title,
      message,
      relatedEntity,
      emailStatus: 'skipped',
    });

    const recipient = await User.findById(recipientId)
      .select('fullName email accountStatus emailNotificationsEnabled')
      .lean();

    if (
      recipient &&
      recipient.accountStatus === 'active' &&
      recipient.emailNotificationsEnabled !== false &&
      recipient.email &&
      !recipient.email.endsWith('.invalid')
    ) {
      const origin = env.FRONTEND_ORIGIN.split(',')[0].trim();
      const ctaUrl = `${origin}${resolveActionPath(type, relatedEntity)}`;
      const htmlContent = buildNotificationEmailHtml({
        recipientName: recipient.fullName,
        title,
        message,
        ctaLabel: 'Open in BookMate',
        ctaUrl,
      });

      const emailResult = await sendTransactionalEmail({
        toEmail: recipient.email,
        toName: recipient.fullName,
        subject: `[BookMate] ${title}`,
        htmlContent,
      });

      const nextEmailStatus = emailResult.sent
        ? 'sent'
        : emailResult.skipped
        ? 'skipped'
        : 'failed';

      if (nextEmailStatus !== 'skipped') {
        notification.emailStatus = nextEmailStatus;
        await notification.save();
      }
    }

    return notification;
  } catch (err) {
    console.warn('Notification creation failed (non-fatal):', err.message);
    return null;
  }
}

export async function getNotifications(userId, { unreadOnly = false, page = 1, limit = 20 }) {
  const filter = { recipientId: userId };
  if (unreadOnly) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUnreadCount(userId) {
  return Notification.countDocuments({ recipientId: userId, isRead: false });
}

export async function markNotificationRead(userId, notificationId) {
  const doc = await Notification.findById(notificationId);
  if (!doc) {
    throw new AppError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND');
  }
  if (doc.recipientId.toString() !== userId) {
    throw new AppError(403, 'Not authorized to update this notification', 'FORBIDDEN');
  }

  if (!doc.isRead) {
    doc.isRead = true;
    doc.readAt = new Date();
    await doc.save();
  }
  return doc;
}

export async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { recipientId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}
