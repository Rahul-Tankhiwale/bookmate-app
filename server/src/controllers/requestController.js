import * as requestService from '../services/requestService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createRequest = asyncHandler(async (req, res) => {
  const result = await requestService.createRequest(req.user.id, req.body);
  res.status(result.idempotentHit ? 200 : 201).json({
    success: true,
    message: result.idempotentHit ? 'Existing request returned' : 'Request submitted successfully',
    data: { request: result.request },
  });
});

export const getSentRequests = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await requestService.getSentRequests(req.user.id, {
    status: req.query.status || undefined,
    type: req.query.type || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Sent requests fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const getIncomingRequests = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await requestService.getIncomingRequests(req.user.id, {
    bookId: req.query.bookId || undefined,
    status: req.query.status || undefined,
    type: req.query.type || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Incoming requests fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const acceptRequest = asyncHandler(async (req, res) => {
  const result = await requestService.acceptRequest(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Request accepted and book reserved',
    data: result,
  });
});

export const rejectRequest = asyncHandler(async (req, res) => {
  const request = await requestService.rejectRequest(req.user.id, req.params.id, req.body?.reason);
  res.status(200).json({
    success: true,
    message: 'Request rejected',
    data: { request },
  });
});

export const cancelRequest = asyncHandler(async (req, res) => {
  const request = await requestService.cancelRequest(req.user.id, req.params.id, req.body?.reason);
  res.status(200).json({
    success: true,
    message: 'Request cancelled',
    data: { request },
  });
});
