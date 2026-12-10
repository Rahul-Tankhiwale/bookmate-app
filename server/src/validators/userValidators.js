import { z } from 'zod';
import { strongPasswordSchema, whatsappNumberSchema } from './authValidators.js';

export const updateProfileSchema = {
  body: z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Phone must be a valid 10-digit Indian mobile number')
      .nullable()
      .optional(),
    whatsappNumber: whatsappNumberSchema.optional(),
    emailNotificationsEnabled: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
  }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
  }),
};

export const deactivateAccountSchema = {
  body: z.object({
    password: z.string().min(1, 'Password is required'),
  }),
};

export const deleteAccountSchema = {
  body: z.object({
    password: z.string().min(1, 'Password is required'),
    confirmationText: z.literal('DELETE', {
      errorMap: () => ({ message: 'Type DELETE to confirm account deletion' }),
    }),
  }),
};
