import * as reviewService from '../services/reviewService.js';
import * as transactionService from '../services/transactionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getTransactions = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const result = await transactionService.getTransactions(req.user.id, {
    role: req.query.role || 'all',
    status: req.query.status || undefined,
    page,
    limit,
  });
  res.status(200).json({
    success: true,
    message: 'Transactions fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await transactionService.getTransactionById(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Transaction fetched',
    data: { transaction },
  });
});

export const confirmHandover = asyncHandler(async (req, res) => {
  const transaction = await transactionService.confirmHandover(
    req.user.id,
    req.params.id,
    req.body?.otp
  );
  res.status(200).json({
    success: true,
    message: 'Book handover confirmed',
    data: { transaction },
  });
});

export const initiateReturn = asyncHandler(async (req, res) => {
  const transaction = await transactionService.initiateReturn(
    req.user.id,
    req.params.id,
    req.body?.returnNotes,
    req.body?.otp
  );
  res.status(200).json({
    success: true,
    message: 'Return initiated. Waiting for owner confirmation.',
    data: { transaction },
  });
});

export const confirmReturn = asyncHandler(async (req, res) => {
  const transaction = await transactionService.confirmReturn(
    req.user.id,
    req.params.id,
    req.body?.returnNotes
  );
  res.status(200).json({
    success: true,
    message: 'Book return confirmed and transaction completed',
    data: { transaction },
  });
});

export const cancelReservation = asyncHandler(async (req, res) => {
  const transaction = await transactionService.cancelReservation(
    req.user.id,
    req.params.id,
    req.body?.reason
  );
  res.status(200).json({
    success: true,
    message: 'Reservation cancelled',
    data: { transaction },
  });
});

export const createReview = asyncHandler(async (req, res) => {
  const result = await reviewService.submitTransactionReview(req.user.id, req.params.id, req.body);
  res.status(201).json({
    success: true,
    message: 'Rating & review submitted',
    data: result,
  });
});
