import { z } from 'zod';
import { BOOK_CATEGORIES, BOOK_CONDITIONS, BOOK_LISTING_MODES } from '../models/Book.js';
import { postalCodeRegex } from './authValidators.js';

const isbnSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[-\s]/g, '').toUpperCase())
  .refine((val) => val === '' || /^(?:\d{9}[\dX]|\d{13})$/.test(val), {
    message: 'ISBN must be 10 or 13 digits',
  })
  .transform((val) => (val === '' ? null : val));

const openLibraryCoverUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || val.startsWith('https://covers.openlibrary.org/'),
    'Only Open Library cover URLs are accepted'
  )
  .transform((val) => (val === '' ? null : val));

export const createBookSchema = {
  body: z.object({
    title: z.string().trim().min(1, 'Title is required').max(150),
    author: z.string().trim().min(1, 'Author is required').max(100),
    description: z.string().trim().max(2000).optional().default(''),
    category: z.enum(BOOK_CATEGORIES),
    isbn: isbnSchema.optional().nullable(),
    coverUrl: openLibraryCoverUrlSchema.optional().nullable(),
    condition: z.enum(BOOK_CONDITIONS),
    listingMode: z.enum(BOOK_LISTING_MODES).optional().default('both'),
    borrowDurationDays: z.coerce.number().int().min(3).max(60).optional().default(14),
    confirmDuplicateIsbn: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((v) => v === true || v === 'true'),
    confirmDuplicate: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((v) => v === true || v === 'true'),
  }),
};

export const checkDuplicateBookSchema = {
  query: z.object({
    isbn: z.string().trim().max(32).optional().default(''),
    title: z.string().trim().max(150).optional().default(''),
    author: z.string().trim().max(100).optional().default(''),
    excludeBookId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, 'Invalid book ID')
      .optional(),
  }),
};

export const updateBookSchema = {
  body: z.object({
    title: z.string().trim().min(1).max(150).optional(),
    author: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(2000).optional(),
    category: z.enum(BOOK_CATEGORIES).optional(),
    isbn: isbnSchema.optional().nullable(),
    coverUrl: openLibraryCoverUrlSchema.optional().nullable(),
    condition: z.enum(BOOK_CONDITIONS).optional(),
    listingMode: z.enum(BOOK_LISTING_MODES).optional(),
    borrowDurationDays: z.coerce.number().int().min(3).max(60).optional(),
  }),
};

export const updateBookStatusSchema = {
  body: z.object({
    status: z.enum(['Available', 'Inactive']),
  }),
};

export const discoverBooksSchema = {
  query: z.object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    pinCode: z.string().trim().regex(postalCodeRegex).optional(),
    matchScope: z.enum(['all', 'same_pin', 'same_city', 'same_state']).optional().default('all'),
    radiusKm: z.coerce.number().min(1).max(50).optional().default(10),
    q: z.string().trim().max(120).optional(),
    category: z.enum(BOOK_CATEGORIES).optional(),
    condition: z.enum(BOOK_CONDITIONS).optional(),
    listingMode: z.enum(['borrow', 'exchange']).optional(),
    sort: z.enum(['distance', 'newest']).optional().default('distance'),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(24).optional().default(12),
  }),
};
