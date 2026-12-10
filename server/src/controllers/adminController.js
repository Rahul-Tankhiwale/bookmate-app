import * as adminService from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDisputes = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await adminService.listAdminDisputes({
    status: req.query.status || undefined,
    category: req.query.category || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Admin disputes fetched',
    data: { items: result.items, summary: result.summary },
    meta: result.meta,
  });
});

export const moderateDispute = asyncHandler(async (req, res) => {
  const dispute = await adminService.moderateDispute(req.user.id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Dispute moderation saved',
    data: { dispute },
  });
});

export const getUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await adminService.listAdminUsers({
    accountStatus: req.query.accountStatus || undefined,
    q: req.query.q || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Users fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserAccountStatus(req.user.id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: `User account marked as ${user.accountStatus}`,
    data: { user },
  });
});
