import mongoose from 'mongoose';
import { z } from 'zod';
import { DISPUTE_CATEGORIES } from '../models/Dispute.js';

export const createDisputeSchema = {
  body: z.object({
    transactionId: z
      .string()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), 'Invalid transactionId'),
    category: z.enum(DISPUTE_CATEGORIES),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1500),
  }),
};

export const resolveDisputeSchema = {
  body: z.object({
    resolutionNotes: z.string().trim().min(3).max(1000),
  }),
};
