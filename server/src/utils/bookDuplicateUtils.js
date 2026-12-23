/**
 * Utilities for per-owner duplicate book detection:
 *  - ISBN-10 <-> ISBN-13 normalization and equivalence
 *  - Title & author normalization (handling subtitles, punctuation, editions, author name order)
 *  - Lightweight fuzzy matching so minor typos are caught without blocking sequels/volumes
 */

export function cleanIsbn(raw) {
  return String(raw || '')
    .trim()
    .replace(/[-\s]/g, '')
    .toUpperCase();
}

function computeIsbn13CheckDigit(first12) {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(first12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

function computeIsbn10CheckDigit(first9) {
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(first9[i]) * (10 - i);
  }
  const rem = (11 - (sum % 11)) % 11;
  return rem === 10 ? 'X' : String(rem);
}

/**
 * Converts a valid 10-digit ISBN to its 13-digit 978-prefixed ISBN-13 equivalent.
 */
export function isbn10To13(rawIsbn) {
  const cleaned = cleanIsbn(rawIsbn);
  if (!/^\d{9}[\dX]$/.test(cleaned)) return null;
  const base12 = `978${cleaned.slice(0, 9)}`;
  return `${base12}${computeIsbn13CheckDigit(base12)}`;
}

/**
 * Converts a valid 978-prefixed 13-digit ISBN to its 10-digit equivalent.
 */
export function isbn13To10(rawIsbn) {
  const cleaned = cleanIsbn(rawIsbn);
  if (!/^978\d{10}$/.test(cleaned)) return null;
  const core9 = cleaned.slice(3, 12);
  return `${core9}${computeIsbn10CheckDigit(core9)}`;
}

/**
 * Returns all valid equivalent representations (cleaned input, ISBN-13, ISBN-10)
 * so stored 10-digit and 13-digit ISBNs match each other reliably.
 */
export function getEquivalentIsbns(rawIsbn) {
  const cleaned = cleanIsbn(rawIsbn);
  if (!/^(?:\d{9}[\dX]|\d{13})$/.test(cleaned)) return [];

  const set = new Set([cleaned]);
  if (cleaned.length === 10) {
    const as13 = isbn10To13(cleaned);
    if (as13) set.add(as13);
  } else if (cleaned.length === 13) {
    const as10 = isbn13To10(cleaned);
    if (as10) set.add(as10);
  }
  return Array.from(set);
}

const EDITION_NOISE_RX =
  /\b(?:\d+(?:st|nd|rd|th)\s+edition|\d+(?:st|nd|rd|th)\s+ed|revised\s+edition|updated\s+edition|international\s+edition|special\s+edition|anniversary\s+edition|paperback|hardcover)\b/gi;

function stripPunctuationAndCollapse(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`"]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeBookTitle(title, { stripSubtitle = false } = {}) {
  let text = String(title || '').trim();
  if (!text) return '';

  if (stripSubtitle) {
    text = text.split(/\s*[:—–]\s*|\s+\-\s+|\s*\(/)[0];
  }

  text = text.replace(EDITION_NOISE_RX, ' ');
  return stripPunctuationAndCollapse(text);
}

const AUTHOR_PREFIX_RX = /\b(?:dr|prof|mr|mrs|ms|sir)\b\.?/gi;

export function normalizeBookAuthor(author) {
  const withoutHonorifics = String(author || '').replace(AUTHOR_PREFIX_RX, ' ');
  return stripPunctuationAndCollapse(withoutHonorifics);
}

/**
 * Extracts explicit numeric/roman volume markers (e.g., "vol 2", "part 3", "2")
 * so sequels or multi-volume textbooks do not false-match each other.
 */
function extractVolumeTokens(normalizedTitle) {
  const tokens = normalizedTitle.split(' ').filter(Boolean);
  const volumeSet = new Set();
  for (const tok of tokens) {
    if (/^\d+$/.test(tok) || /^(?:ii|iii|iv|v|vi)$/.test(tok)) {
      volumeSet.add(tok);
    }
  }
  return Array.from(volumeSet).sort().join('|');
}

export function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function stringSimilarity(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return 1 - levenshteinDistance(a, b) / maxLen;
}

export function authorsMatch(authorA, authorB) {
  const normA = normalizeBookAuthor(authorA);
  const normB = normalizeBookAuthor(authorB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = normA.split(' ').filter(Boolean);
  const tokensB = normB.split(' ').filter(Boolean);

  // Handles "Bloch, Joshua" vs "Joshua Bloch"
  if (
    tokensA.length > 1 &&
    tokensB.length > 1 &&
    [...tokensA].sort().join(' ') === [...tokensB].sort().join(' ')
  ) {
    return true;
  }

  // Handles "J. Bloch" vs "Joshua Bloch" (same last name + matching first initial)
  const lastA = tokensA[tokensA.length - 1];
  const lastB = tokensB[tokensB.length - 1];
  if (
    lastA.length >= 3 &&
    lastA === lastB &&
    tokensA[0]?.[0] &&
    tokensA[0][0] === tokensB[0]?.[0]
  ) {
    return true;
  }

  return stringSimilarity(normA, normB) >= 0.82;
}

export function evaluateTitleSimilarity(titleA, titleB) {
  const fullA = normalizeBookTitle(titleA);
  const fullB = normalizeBookTitle(titleB);
  if (!fullA || !fullB) return null;

  if (fullA === fullB) return 'exact';

  const coreA = normalizeBookTitle(titleA, { stripSubtitle: true });
  const coreB = normalizeBookTitle(titleB, { stripSubtitle: true });
  if (!coreA || !coreB) return null;

  if (extractVolumeTokens(coreA) !== extractVolumeTokens(coreB)) {
    return null;
  }

  if (coreA === coreB && coreA.length >= 3) return 'exact';

  // Fuzzy typo matching for reasonably descriptive titles
  if (coreA.length >= 5 && coreB.length >= 5 && stringSimilarity(coreA, coreB) >= 0.85) {
    return 'fuzzy';
  }

  return null;
}

const STATUS_PRIORITY = {
  Available: 0,
  Reserved: 1,
  Borrowed: 2,
  Inactive: 3,
};

/**
 * Finds the highest-priority duplicate candidate among a user's existing books.
 */
export function findBestDuplicateMatch(candidates = [], { isbn, title, author, excludeBookId } = {}) {
  const eqIsbns = new Set(getEquivalentIsbns(isbn));
  const excludeIdStr = excludeBookId ? String(excludeBookId) : null;

  const ranked = [];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (excludeIdStr && String(candidate._id) === excludeIdStr) continue;

    const statusRank = STATUS_PRIORITY[candidate.status] ?? 9;

    // 1. ISBN match (exact or ISBN-10 <-> ISBN-13 equivalent)
    if (eqIsbns.size > 0 && candidate.isbn) {
      const candIsbns = getEquivalentIsbns(candidate.isbn);
      if (candIsbns.some((val) => eqIsbns.has(val))) {
        ranked.push({
          book: candidate,
          matchReason: 'isbn',
          tier: 0,
          statusRank,
        });
        continue;
      }
    }

    // 2. Title + Author match (when both title & author are provided)
    if (title && author) {
      const titleMatch = evaluateTitleSimilarity(title, candidate.title);
      if (titleMatch && authorsMatch(author, candidate.author)) {
        ranked.push({
          book: candidate,
          matchReason: titleMatch === 'exact' ? 'title_author_exact' : 'title_author_fuzzy',
          tier: titleMatch === 'exact' ? 1 : 2,
          statusRank,
        });
      }
    }
  }

  if (ranked.length === 0) return null;

  ranked.sort((a, b) => a.tier - b.tier || a.statusRank - b.statusRank);
  return {
    book: ranked[0].book,
    matchReason: ranked[0].matchReason,
  };
}
