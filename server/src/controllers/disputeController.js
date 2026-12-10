import * as disputeService from '../services/disputeService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createDispute = asyncHandler(async (req, res) => {
  const dispute = await disputeService.createDispute(req.user.id, req.body, req.files || []);
  res.status(201).json({
    success: true,
    message: 'Dispute reported successfully',
    data: { dispute },
  });
});

export const getDisputes = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await disputeService.getDisputes(req.user.id, {
    status: req.query.status || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Disputes fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const resolveDispute = asyncHandler(async (req, res) => {
  const dispute = await disputeService.resolveDispute(
    req.user.id,
    req.params.id,
    req.body.resolutionNotes
  );
  res.status(200).json({
    success: true,
    message: 'Dispute resolved',
    data: { dispute },
  });
});
