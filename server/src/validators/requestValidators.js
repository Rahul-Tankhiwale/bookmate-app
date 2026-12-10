import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdSchema = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), 'Invalid ObjectId');

export const createRequestSchema = {
  body: z
    .object({
      bookId: objectIdSchema,
      requestType: z.enum(['borrow', 'exchange']),
      offeredBookId: objectIdSchema.optional().nullable(),
      message: z.string().trim().max(500).optional().default(''),
      requestedDurationDays: z.coerce.number().int().min(3).max(60).optional().default(14),
      idempotencyKey: z.string().trim().min(8).max(100).optional(),
    })
    .superRefine((data, ctx) => {
      if (data.requestType === 'exchange' && !data.offeredBookId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'offeredBookId is required for an exchange request',
          path: ['offeredBookId'],
        });
      }
    }),
};

export const rejectOrCancelRequestSchema = {
  body: z
    .object({
      reason: z.string().trim().max(200).optional(),
    })
    .optional()
    .default({}),
};
