import { z } from 'zod';
import { REVIEW_TAGS } from '../models/Review.js';

export const handoverSchema = {
  body: z
    .object({
      otp: z.string().trim().optional().default(''),
    })
    .optional()
    .default({ otp: '' }),
};

export const returnNotesSchema = {
  body: z
    .object({
      returnNotes: z.string().trim().max(500).optional().default(''),
      otp: z.string().trim().optional().default(''),
    })
    .optional()
    .default({ returnNotes: '', otp: '' }),
};

export const cancelReservationSchema = {
  body: z
    .object({
      reason: z.string().trim().max(200).optional().default('Cancelled before handover'),
    })
    .optional()
    .default({ reason: 'Cancelled before handover' }),
};

export const createReviewSchema = {
  body: z.object({
    rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5),
    comment: z.string().trim().max(400).optional().default(''),
    tags: z.array(z.enum(REVIEW_TAGS)).max(4).optional().default([]),
  }),
};
