import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must not exceed 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const pinCodeRegex = /^[1-9][0-9]{5}$/;
export const postalCodeRegex = /^[A-Za-z0-9\s-]{3,12}$/;

/**
 * Normalizes a WhatsApp number to digits only (e.g. 919876543210 for Indian 10-digit numbers).
 * Returns null if invalid.
 */
export function normalizeWhatsappNumber(raw) {
  const cleaned = String(raw || '').replace(/[\s\-()]/g, '');
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `91${cleaned}`;
  }
  const digits = cleaned.replace(/^\+/, '');
  if (/^[1-9]\d{7,14}$/.test(digits)) {
    return digits;
  }
  return null;
}

export const whatsappNumberSchema = z
  .string()
  .trim()
  .transform((val) => normalizeWhatsappNumber(val))
  .refine((val) => val !== null, {
    message: 'Enter a valid WhatsApp number (10-digit mobile or with country code, e.g. +919876543210)',
  });

export function validateCountryPostalCode(country, pinCode, ctx) {
  const cleanCountry = (country || 'India').trim().toLowerCase();
  const cleanPin = (pinCode || '').trim();
  if (cleanCountry === 'india') {
    if (!pinCodeRegex.test(cleanPin)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'PIN code must be a valid 6-digit Indian postal code',
        path: ['pinCode'],
      });
    }
  } else if (!postalCodeRegex.test(cleanPin)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Postal / PIN code must be 3–12 alphanumeric characters',
      path: ['pinCode'],
    });
  }
}

export const registerSchema = {
  body: z
    .object({
      fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
      email: z.string().trim().email('Valid email is required').toLowerCase(),
      password: strongPasswordSchema,
      whatsappNumber: whatsappNumberSchema,
      country: z.string().trim().min(2, 'Country is required').max(80),
      state: z.string().trim().min(2, 'State is required').max(80),
      city: z.string().trim().min(2, 'City is required').max(80),
      pinCode: z.string().trim().min(3, 'PIN / Postal code is required').max(12),
    })
    .superRefine((data, ctx) => {
      validateCountryPostalCode(data.country, data.pinCode, ctx);
    }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  }),
};

export const resetPasswordSchema = {
  body: z.object({
    token: z.string().min(10, 'Reset token is required'),
    newPassword: strongPasswordSchema,
  }),
};

export const verifyEmailSchema = {
  body: z.object({
    token: z.string().min(10, 'Verification token is required'),
  }),
};

export { strongPasswordSchema };
