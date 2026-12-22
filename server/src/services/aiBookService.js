import { z } from 'zod';
import { env } from '../config/env.js';
import { Book } from '../models/Book.js';
import { BookInsightCache } from '../models/BookInsightCache.js';
import { AppError } from '../utils/AppError.js';
import { cleanIsbnInput } from './isbnLookupService.js';

const aiOverviewResponseSchema = z.object({
  readingVibeAndPace: z.string().trim().min(3).max(120),
  summaryBullets: z.array(z.string().trim().min(5).max(240)).length(3),
  idealFor: z.string().trim().min(5).max(220),
  similarBooks: z.array(z.string().trim().min(2).max(120)).min(1).max(3),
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

async function generateViaGemini(book) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      'Quick AI Overview is not enabled yet on this server (missing GEMINI_API_KEY).',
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
        contents: [{ parts: [{ text: buildGeminiPrompt(book) }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new AppError(
      503,
      'AI overview service timed out or could not be reached. Please try again shortly.',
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
        'AI overview quota reached right now. Please try again in a little while.',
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
      'AI overview provider returned a temporary error. Please try again shortly.',
      'AI_PROVIDER_ERROR'
    );
  }

  const payload = await res.json();
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  const rawText = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n');

  const strippedFences = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const jsonText = strippedFences.match(/\{[\s\S]*\}/)?.[0] || strippedFences;

  let parsedJson;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch {
    throw new AppError(502, 'Could not parse AI overview response.', 'AI_INVALID_RESPONSE');
  }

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
