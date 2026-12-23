import { describe, expect, it } from 'vitest';
import {
  authorsMatch,
  evaluateTitleSimilarity,
  findBestDuplicateMatch,
  getEquivalentIsbns,
  isbn10To13,
  isbn13To10,
} from '../../src/utils/bookDuplicateUtils.js';

describe('Unit: Book Duplicate Detection Utilities', () => {
  it('converts between valid ISBN-10 and ISBN-13 equivalents', () => {
    expect(isbn10To13('0-13-235088-2')).toBe('9780132350884');
    expect(isbn13To10('978-0-13-235088-4')).toBe('0132350882');

    const eq = getEquivalentIsbns('0132350882');
    expect(eq).toContain('0132350882');
    expect(eq).toContain('9780132350884');
  });

  it('normalizes titles, strips subtitles/editions, matches fuzzy typos, and protects volume numbers', () => {
    expect(
      evaluateTitleSimilarity(
        'Clean Code: A Handbook of Agile Software Craftsmanship (2nd Edition)',
        'Clean Code'
      )
    ).toBe('exact');

    expect(evaluateTitleSimilarity('Atomic Habbits', 'Atomic Habits')).toBe('fuzzy');

    // Different volumes/sequels must not false-match
    expect(evaluateTitleSimilarity('Engineering Mathematics Vol 1', 'Engineering Mathematics Vol 2')).toBeNull();
  });

  it('matches equivalent author formats and initials', () => {
    expect(authorsMatch('Joshua Bloch', 'Bloch, Joshua')).toBe(true);
    expect(authorsMatch('J. Bloch', 'Joshua Bloch')).toBe(true);
    expect(authorsMatch('James Clear', 'Robert Martin')).toBe(false);
  });

  it('prioritizes ISBN and active listings over fuzzy/inactive matches and respects excludeBookId', () => {
    const library = [
      {
        _id: 'b_inactive',
        title: 'Atomic Habits',
        author: 'James Clear',
        isbn: null,
        status: 'Inactive',
      },
      {
        _id: 'b_active',
        title: 'Clean Code',
        author: 'Robert C. Martin',
        isbn: '9780132350884',
        status: 'Available',
      },
    ];

    const isbnMatch = findBestDuplicateMatch(library, {
      isbn: '0132350882',
      title: 'Clean Code',
      author: 'Robert Martin',
    });
    expect(isbnMatch?.matchReason).toBe('isbn');
    expect(isbnMatch?.book._id).toBe('b_active');

    const inactiveMatch = findBestDuplicateMatch(library, {
      title: 'Atomic Habbits',
      author: 'J. Clear',
    });
    expect(inactiveMatch?.matchReason).toBe('title_author_fuzzy');
    expect(inactiveMatch?.book._id).toBe('b_inactive');

    const excluded = findBestDuplicateMatch(library, {
      isbn: '0132350882',
      excludeBookId: 'b_active',
    });
    expect(excluded).toBeNull();
  });
});
