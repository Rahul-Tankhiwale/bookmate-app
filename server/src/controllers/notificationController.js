import * as notificationService from '../services/notificationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const unreadOnly = req.query.unreadOnly === 'true';

  const result = await notificationService.getNotifications(req.user.id, {
    unreadOnly,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Notifications fetched',
    data: { items: result.items, unreadCount: result.unreadCount },
    meta: result.meta,
  });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await notificationService.getUnreadCount(req.user.id);
  res.status(200).json({
    success: true,
    message: 'Unread count fetched',
    data: { unreadCount },
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Notification marked as read',
    data: { notification },
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(req.user.id);
  res.status(200).json({
    success: true,
    message: 'All notifications marked as read',
    data: result,
  });
});
