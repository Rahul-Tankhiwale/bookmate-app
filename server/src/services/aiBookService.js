import { z } from 'zod';
import { env } from '../config/env.js';
import { assertValidImageMagicBytes } from '../middleware/uploadMiddleware.js';
import { BOOK_CATEGORIES, BOOK_CONDITIONS, Book } from '../models/Book.js';
import { BookInsightCache } from '../models/BookInsightCache.js';
import { AppError } from '../utils/AppError.js';
import { cleanIsbnInput } from './isbnLookupService.js';

const aiOverviewResponseSchema = z.object({
  readingVibeAndPace: z.string().trim().min(3).max(120),
  summaryBullets: z.array(z.string().trim().min(5).max(240)).length(3),
  idealFor: z.string().trim().min(5).max(220),
  similarBooks: z.array(z.string().trim().min(2).max(120)).min(1).max(3),
});

const coverScanResponseSchema = z.object({
  title: z.string().trim().min(1).max(150),
  author: z.string().trim().max(100),
  category: z.enum(BOOK_CATEGORIES),
  condition: z.enum(BOOK_CONDITIONS),
  description: z.string().trim().max(2000),
  isbn: z.string().trim().max(20),
});

export function buildInsightCacheKey(book) {
  const cleanIsbn = cleanIsbnInput(book?.isbn);
  if (cleanIsbn.length >= 10) {
    return `isbn:${cleanIsbn}`;
  }
  const cleanTitle = String(book?.title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const cleanAuthor = String(book?.author || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `ta:${cleanTitle}::${cleanAuthor}`;
}

function formatOverviewDoc(doc) {
  return {
    readingVibeAndPace: doc.readingVibeAndPace,
    summaryBullets: doc.summaryBullets || [],
    idealFor: doc.idealFor,
    similarBooks: doc.similarBooks || [],
  };
}

function buildGeminiPrompt(book) {
  const descriptionSnippet = book.description
    ? String(book.description).trim().slice(0, 800)
    : 'No description provided.';

  return [
    'You are BookMate, a helpful neighborhood book assistant.',
    'Return ONLY a valid JSON object describing this book for a reader deciding whether to borrow or exchange it.',
    'Do NOT output any difficulty/skill level field like Beginner or Intermediate.',
    'Use this exact JSON shape:',
    '{',
    '  "readingVibeAndPace": "Short friendly label (max 8 words), e.g. Quick Weekend Read (~5 hrs) or Hands-On Practical Guide",',
    '  "summaryBullets": ["Takeaway 1 (1 concise spoiler-free sentence)", "Takeaway 2", "Takeaway 3"],',
    '  "idealFor": "One clear sentence on who will enjoy or benefit from this book",',
    '  "similarBooks": ["Comparable Book 1", "Comparable Book 2", "Comparable Book 3"]',
    '}',
    '',
    `Book Title: ${book.title}`,
    `Author: ${book.author}`,
    `Category: ${book.category}`,
    `Description: ${descriptionSnippet}`,
  ].join('\n');
}

async function callGeminiJson({ parts, temperature = 0.4, timeoutMs = 12000 }) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      'AI features are not enabled yet on this server (missing GEMINI_API_KEY).',
      'AI_NOT_CONFIGURED'
    );
  }

  const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new AppError(
      503,
      'AI service timed out or could not be reached. Please try again shortly.',
      'AI_SERVICE_UNAVAILABLE'
    );
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    const providerMsg = errBody?.error?.message || '';
    if (env.NODE_ENV !== 'test') {
      console.warn(`Gemini API error (${res.status}):`, providerMsg);
    }

    if (res.status === 429) {
      throw new AppError(
        429,
        'AI quota reached right now. Please try again in a little while.',
        'AI_RATE_LIMITED'
      );
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new AppError(
        502,
        'AI service rejected the API key or request. Verify GEMINI_API_KEY on the server.',
        'AI_PROVIDER_AUTH_ERROR'
      );
    }
    if (res.status === 404) {
      throw new AppError(
        502,
        `Configured Gemini model (${model}) was not found. Update GEMINI_MODEL on the server.`,
        'AI_MODEL_NOT_FOUND'
      );
    }
    throw new AppError(
      502,
      'AI provider returned a temporary error. Please try again shortly.',
      'AI_PROVIDER_ERROR'
    );
  }

  const payload = await res.json();
  const responseParts = payload?.candidates?.[0]?.content?.parts || [];
  const rawText = responseParts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n');

  const strippedFences = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const jsonText = strippedFences.match(/\{[\s\S]*\}/)?.[0] || strippedFences;

  try {
    return JSON.parse(jsonText);
  } catch {
    throw new AppError(502, 'Could not parse AI response.', 'AI_INVALID_RESPONSE');
  }
}

async function generateViaGemini(book) {
  const parsedJson = await callGeminiJson({
    parts: [{ text: buildGeminiPrompt(book) }],
    temperature: 0.4,
    timeoutMs: 12000,
  });

  const normalized = {
    readingVibeAndPace: String(parsedJson?.readingVibeAndPace || '').trim().slice(0, 120),
    summaryBullets: Array.isArray(parsedJson?.summaryBullets)
      ? parsedJson.summaryBullets.slice(0, 3).map((b) => String(b || '').trim().slice(0, 240))
      : [],
    idealFor: String(parsedJson?.idealFor || '').trim().slice(0, 220),
    similarBooks: Array.isArray(parsedJson?.similarBooks)
      ? parsedJson.similarBooks
          .slice(0, 3)
          .map((s) => String(s || '').trim().slice(0, 120))
          .filter(Boolean)
      : [],
  };

  const validated = aiOverviewResponseSchema.safeParse(normalized);
  if (!validated.success) {
    throw new AppError(502, 'AI overview response had an unexpected format.', 'AI_INVALID_RESPONSE');
  }

  return validated.data;
}

/**
 * Returns a cached AI book overview from MongoDB if available; otherwise generates once
 * via Gemini, caches by ISBN or normalized title+author, and returns it.
 */
export async function getOrGenerateBookOverview(bookId) {
  const book = await Book.findById(bookId)
    .select('title author category description isbn')
    .lean();

  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }

  const cacheKey = buildInsightCacheKey(book);
  const existing = await BookInsightCache.findOne({ cacheKey }).lean();
  if (existing) {
    return {
      overview: formatOverviewDoc(existing),
      cached: true,
    };
  }

  const generated = await generateViaGemini(book);

  let saved;
  try {
    saved = await BookInsightCache.findOneAndUpdate(
      { cacheKey },
      {
        $setOnInsert: {
          cacheKey,
          title: book.title,
          author: book.author,
          readingVibeAndPace: generated.readingVibeAndPace,
          summaryBullets: generated.summaryBullets,
          idealFor: generated.idealFor,
          similarBooks: generated.similarBooks,
          provider: 'gemini',
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();
  } catch (err) {
    if (err.code === 11000) {
      saved = await BookInsightCache.findOne({ cacheKey }).lean();
    } else {
      throw err;
    }
  }

  return {
    overview: formatOverviewDoc(saved),
    cached: false,
  };
}

function matchEnumCaseInsensitive(value, allowedValues, fallback) {
  const clean = String(value || '').trim().toLowerCase();
  const matched = allowedValues.find((item) => item.toLowerCase() === clean);
  return matched || fallback;
}

function buildCoverScanPrompt() {
  return [
    'You are BookMate, a book cataloging assistant.',
    'Inspect this book cover photo (front, back, or title page) and extract listing metadata.',
    'Return ONLY a valid JSON object with this exact shape:',
    '{',
    '  "title": "Exact book title visible on the cover",',
    '  "author": "Author name(s) visible on the cover or empty string if unreadable",',
    `  "category": "Exactly one of: ${BOOK_CATEGORIES.join(', ')}",`,
    `  "condition": "Visible physical condition — exactly one of: ${BOOK_CONDITIONS.join(', ')}",`,
    '  "description": "Concise 2-sentence reader-friendly description of what this book covers",',
    '  "isbn": "10 or 13 digit ISBN if visible on the image, otherwise empty string"',
    '}',
  ].join('\n');
}

/**
 * Extracts book metadata and estimated condition from an uploaded book cover photo using Gemini Vision.
 */
export async function scanBookCover(file) {
  if (!file || !file.buffer) {
    throw new AppError(
      400,
      'Please select a book cover photo (JPEG, PNG, or WebP).',
      'COVER_IMAGE_REQUIRED'
    );
  }

  assertValidImageMagicBytes(file.buffer);

  const parsedJson = await callGeminiJson({
    parts: [
      {
        inline_data: {
          mime_type: file.mimetype || 'image/jpeg',
          data: file.buffer.toString('base64'),
        },
      },
      { text: buildCoverScanPrompt() },
    ],
    temperature: 0.2,
    timeoutMs: 15000,
  });

  const rawIsbn = cleanIsbnInput(parsedJson?.isbn);
  const cleanIsbn = /^(\d{9}[\dX]|\d{13})$/.test(rawIsbn) ? rawIsbn : '';

  const normalized = {
    title: String(parsedJson?.title || '').trim().slice(0, 150),
    author: String(parsedJson?.author || '').trim().slice(0, 100),
    category: matchEnumCaseInsensitive(parsedJson?.category, BOOK_CATEGORIES, 'Other'),
    condition: matchEnumCaseInsensitive(parsedJson?.condition, BOOK_CONDITIONS, 'Good'),
    description: String(parsedJson?.description || '').trim().slice(0, 2000),
    isbn: cleanIsbn,
  };

  const validated = coverScanResponseSchema.safeParse(normalized);
  if (!validated.success) {
    throw new AppError(
      422,
      'Could not read a clear book title from this photo. Try a clearer front-cover image or enter details manually.',
      'AI_UNREADABLE_COVER'
    );
  }

  return validated.data;
}
