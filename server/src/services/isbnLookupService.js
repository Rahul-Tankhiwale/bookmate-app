import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SUBJECT_RULES = [
  ['Technology', ['programming', 'software', 'computer', 'javascript', 'python', 'java', 'algorithm', 'web', 'database', 'engineering', 'technology']],
  ['Science', ['science', 'physics', 'chemistry', 'biology', 'mathematics', 'astronomy', 'nature']],
  ['History', ['history', 'historical', 'war', 'ancient', 'civilization']],
  ['Biography', ['biography', 'autobiography', 'memoir']],
  ['Self-Help', ['self-help', 'productivity', 'psychology', 'habits', 'motivation', 'personal development']],
  ['Academic', ['textbook', 'academic', 'study', 'exam', 'education', 'economics', 'philosophy']],
  ['Children', ['children', 'juvenile', 'picture book', 'young adult']],
  ['Fiction', ['fiction', 'novel', 'fantasy', 'mystery', 'thriller', 'romance', 'literature', 'stories']],
  ['Non-Fiction', ['non-fiction', 'nonfiction', 'essay', 'journalism', 'business', 'finance']],
];

export function cleanIsbnInput(raw) {
  return String(raw || '')
    .trim()
    .replace(/[-\s]/g, '')
    .toUpperCase();
}

export function extractDescriptionText(desc) {
  if (!desc) return '';
  if (typeof desc === 'string') return desc.trim();
  if (typeof desc === 'object' && typeof desc.value === 'string') {
    return desc.value.trim();
  }
  return '';
}

export function mapSubjectsToCategory(subjects = []) {
  const joined = subjects
    .map((s) => (typeof s === 'string' ? s : s?.name || ''))
    .join(' | ')
    .toLowerCase();
  if (!joined) return 'Fiction';

  for (const [category, keywords] of SUBJECT_RULES) {
    if (keywords.some((kw) => joined.includes(kw))) {
      return category;
    }
  }
  return 'Other';
}

function normalizeCoverHttps(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim().replace(/^http:\/\//i, 'https://');
  return trimmed.startsWith('https://covers.openlibrary.org/') ? trimmed : null;
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': env.GEOCODER_USER_AGENT || 'BookMate/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function lookupBookByIsbn(rawIsbn) {
  const cleanIsbn = cleanIsbnInput(rawIsbn);
  if (!/^(?:\d{9}[\dX]|\d{13})$/.test(cleanIsbn)) {
    throw new AppError(400, 'Please enter a valid 10 or 13 digit ISBN.', 'INVALID_ISBN');
  }

  const bibKey = `ISBN:${cleanIsbn}`;
  const bibData = await fetchJsonSafe(
    `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(bibKey)}&format=json&jscmd=data`
  );
  const entry = bibData?.[bibKey] || null;

  let title = entry?.title?.trim() || '';
  let author =
    entry?.authors
      ?.map((a) => a?.name)
      .filter(Boolean)
      .join(', ') || '';
  let subjects = entry?.subjects || [];
  let description = extractDescriptionText(entry?.notes || entry?.excerpts?.[0]?.text);
  let coverUrl = normalizeCoverHttps(
    entry?.cover?.large || entry?.cover?.medium || entry?.cover?.small
  );

  // Edition + Work fallback to retrieve description, missing title/author, or subjects
  if (!title || !description || !author) {
    const edition = await fetchJsonSafe(`https://openlibrary.org/isbn/${cleanIsbn}.json`);
    if (edition) {
      if (!title && edition.title) title = edition.title.trim();
      if (!description) description = extractDescriptionText(edition.description);
      if (!coverUrl && Array.isArray(edition.covers) && edition.covers[0]) {
        coverUrl = `https://covers.openlibrary.org/b/id/${edition.covers[0]}-L.jpg`;
      }

      if (Array.isArray(edition.works) && edition.works[0]?.key) {
        const work = await fetchJsonSafe(`https://openlibrary.org${edition.works[0].key}.json`);
        if (work) {
          if (!description) description = extractDescriptionText(work.description);
          if (subjects.length === 0 && Array.isArray(work.subjects)) {
            subjects = work.subjects;
          }
        }
      }

      if (!author && Array.isArray(edition.authors) && edition.authors[0]?.key) {
        const authorDoc = await fetchJsonSafe(
          `https://openlibrary.org${edition.authors[0].key}.json`
        );
        if (authorDoc?.name) {
          author = authorDoc.name.trim();
        }
      }
    }
  }

  if (!title) {
    throw new AppError(
      404,
      `No book details found on Open Library for ISBN ${cleanIsbn}. You can enter details manually.`,
      'ISBN_NOT_FOUND'
    );
  }

  return {
    isbn: cleanIsbn,
    title: title.slice(0, 150),
    author: (author || 'Unknown Author').slice(0, 100),
    category: mapSubjectsToCategory(subjects),
    description: description.slice(0, 2000),
    coverUrl: coverUrl || `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-L.jpg`,
  };
}
