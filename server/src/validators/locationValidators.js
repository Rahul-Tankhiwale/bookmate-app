import { z } from 'zod';
import { pinCodeRegex, validateCountryPostalCode } from './authValidators.js';

export const geocodePinSchema = {
  body: z.object({
    pinCode: z
      .string()
      .trim()
      .regex(pinCodeRegex, 'PIN code must be a valid 6-digit Indian postal code'),
  }),
};

export const updateLocationSchema = {
  body: z
    .object({
      mode: z.enum(['gps', 'pin']),
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
      pinCode: z.string().trim().max(12).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      country: z.string().trim().max(80).optional(),
    })
    .superRefine((data, ctx) => {
      if (data.mode === 'gps' && (data.lat === undefined || data.lng === undefined)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Latitude and longitude are required in GPS mode',
          path: ['lat'],
        });
      }
      if (data.mode === 'pin') {
        if (!data.pinCode) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'PIN / Postal code is required in PIN mode',
            path: ['pinCode'],
          });
        } else {
          validateCountryPostalCode(data.country || 'India', data.pinCode, ctx);
        }
      }
    }),
};
