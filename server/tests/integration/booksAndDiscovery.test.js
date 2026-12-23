import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { BookInsightCache } from '../../src/models/BookInsightCache.js';
import { GeoCache } from '../../src/models/GeoCache.js';
import { User } from '../../src/models/User.js';
import { clearTestDB, setupTestDB, teardownTestDB } from '../setup.js';

const app = createApp();

async function registerWithLocation(
  name,
  email,
  lat,
  lng,
  {
    country = 'India',
    state = 'Maharashtra',
    city = 'Pune',
    pinCode = '411038',
    whatsappNumber = '9876543210',
  } = {}
) {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: name,
    email,
    whatsappNumber,
    password: 'Password@123',
    country,
    state,
    city,
    pinCode,
  });
  const token = res.body.data.accessToken;
  await request(app)
    .put('/api/v1/users/me/location')
    .set('Authorization', `Bearer ${token}`)
    .send({ mode: 'gps', lat, lng, pinCode, city, state, country });
  return { token, user: res.body.data.user };
}

describe('Integration: Books, Geospatial Discovery & Privacy', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await GeoCache.create({
      pinCode: '411038',
      city: 'Pune',
      state: 'Maharashtra',
      geo: { type: 'Point', coordinates: [73.8077, 18.5074] },
      provider: 'seed',
    });
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('requires owner location before adding a book and enforces per-owner ISBN warning only', async () => {
    const noLocUser = await User.create({
      fullName: 'NoLoc User',
      email: 'noloc@example.com',
      passwordHash: 'hash',
    });
    const { signAccessToken } = await import('../../src/utils/tokenUtils.js');
    const noLocToken = signAccessToken(noLocUser);

    const failBook = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${noLocToken}`)
      .send({
        title: 'Algorithms',
        author: 'CLRS',
        category: 'Technology',
        condition: 'Good',
      });
    expect(failBook.status).toBe(400);

    const priya = await registerWithLocation('Priya', 'priya@example.com', 18.5074, 73.8077);
    const amit = await registerWithLocation('Amit', 'amit@example.com', 18.5204, 73.8567);

    // Priya adds Effective Java
    const b1 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Effective Java',
        author: 'Joshua Bloch',
        category: 'Technology',
        condition: 'Like New',
        isbn: '978-0134685991',
      });
    expect(b1.status).toBe(201);

    // Amit can add the SAME ISBN without any block
    const b2 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${amit.token}`)
      .send({
        title: 'Effective Java',
        author: 'Joshua Bloch',
        category: 'Technology',
        condition: 'Good',
        isbn: '9780134685991',
      });
    expect(b2.status).toBe(201);

    // Priya gets non-blocking duplicate warning unless confirmDuplicateIsbn=true
    const warnRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Effective Java Copy 2',
        author: 'Joshua Bloch',
        category: 'Technology',
        condition: 'Good',
        isbn: '9780134685991',
      });
    expect(warnRes.status).toBe(409);
    expect(warnRes.body.code).toBe('DUPLICATE_OWN_ISBN');

    const confirmedRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Effective Java Copy 2',
        author: 'Joshua Bloch',
        category: 'Technology',
        condition: 'Good',
        isbn: '9780134685991',
        confirmDuplicateIsbn: true,
      });
    expect(confirmedRes.status).toBe(201);
  });

  it('discovers books within 10km sorted by distance, masks exact coordinates (TC-GEO-01), supports matchScope, and handles empty pagination (EC-024)', async () => {
    const nearOwner = await registerWithLocation('Near Owner', 'near@example.com', 18.515, 73.815);
    const farOwner = await registerWithLocation('Far Owner', 'far@example.com', 19.076, 72.8777, {
      city: 'Mumbai',
      pinCode: '400001',
    }); // Mumbai ~120km away, same state

    await request(app).post('/api/v1/books').set('Authorization', `Bearer ${nearOwner.token}`).send({
      title: 'Java Concurrency in Practice',
      author: 'Brian Goetz',
      category: 'Technology',
      condition: 'Like New',
    });

    await request(app).post('/api/v1/books').set('Authorization', `Bearer ${farOwner.token}`).send({
      title: 'Java in Mumbai',
      author: 'Author X',
      category: 'Technology',
      condition: 'Good',
    });

    const discoverRes = await request(app)
      .get('/api/v1/books/discover?lat=18.5074&lng=73.8077&radiusKm=10&q=java&page=1&limit=12')
      .set('Authorization', `Bearer ${nearOwner.token}`);

    expect(discoverRes.status).toBe(200);
    expect(discoverRes.body.data.items).toHaveLength(1);
    expect(discoverRes.body.data.categoryCounts).toEqual([{ category: 'Technology', count: 1 }]);
    const item = discoverRes.body.data.items[0];
    expect(item.title).toBe('Java Concurrency in Practice');
    expect(item.distanceKm).toBeGreaterThan(0);
    expect(item.distanceKm).toBeLessThanOrEqual(10);
    expect(item.locationMatch).toBe('SAME_PIN');
    // Exact coordinates must NEVER be leaked
    expect(item.location).toBeUndefined();
    // Privacy-safe blurred neighborhood zone is returned without matching exact owner coords
    expect(item.approximateZone).toEqual({
      lat: expect.any(Number),
      lng: expect.any(Number),
      radiusMeters: 900,
    });
    expect(
      item.approximateZone.lat === 18.515 && item.approximateZone.lng === 73.815
    ).toBe(false);
    expect(discoverRes.body.data.searchZone).toEqual({
      lat: expect.any(Number),
      lng: expect.any(Number),
      radiusMeters: 900,
    });

    // matchScope=same_state returns both Pune and Mumbai books
    const sameStateRes = await request(app)
      .get('/api/v1/books/discover?matchScope=same_state')
      .set('Authorization', `Bearer ${nearOwner.token}`);
    expect(sameStateRes.status).toBe(200);
    expect(sameStateRes.body.data.items).toHaveLength(2);

    // matchScope=same_city returns only Pune book
    const sameCityRes = await request(app)
      .get('/api/v1/books/discover?matchScope=same_city')
      .set('Authorization', `Bearer ${nearOwner.token}`);
    expect(sameCityRes.status).toBe(200);
    expect(sameCityRes.body.data.items).toHaveLength(1);

    // Pagination beyond total pages returns empty items cleanly
    const page99 = await request(app).get(
      '/api/v1/books/discover?lat=18.5074&lng=73.8077&radiusKm=10&page=99&limit=12'
    );
    expect(page99.status).toBe(200);
    expect(page99.body.data.items).toEqual([]);
    expect(page99.body.meta.total).toBe(1);
  });

  it('enforces ownership on edit/delete (TC-SEC-01)', async () => {
    const priya = await registerWithLocation('Priya', 'priya@example.com', 18.5074, 73.8077);
    const rahul = await registerWithLocation('Rahul', 'rahul@example.com', 18.51, 73.81);

    const created = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Clean Architecture',
        author: 'Robert Martin',
        category: 'Technology',
        condition: 'New',
      });

    const bookId = created.body.data.book._id;

    const editForbidden = await request(app)
      .patch(`/api/v1/books/${bookId}`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ title: 'Hacked Title' });
    expect(editForbidden.status).toBe(403);

    const delForbidden = await request(app)
      .delete(`/api/v1/books/${bookId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(delForbidden.status).toBe(403);
  });

  it('auto-fills book metadata and coverUrl from Open Library by ISBN and saves coverUrl', async () => {
    const priya = await registerWithLocation('Priya', 'priya-isbn@example.com', 18.5074, 73.8077);

    const badIsbnRes = await request(app)
      .get('/api/v1/books/isbn/abc')
      .set('Authorization', `Bearer ${priya.token}`);
    expect(badIsbnRes.status).toBe(400);

    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('/api/books')) {
        return {
          ok: true,
          json: async () => ({
            'ISBN:9780134685991': {
              title: 'Effective Java',
              authors: [{ name: 'Joshua Bloch' }],
              subjects: [{ name: 'Java (Computer program language)' }],
              cover: { large: 'http://covers.openlibrary.org/b/id/8231990-L.jpg' },
            },
          }),
        };
      }
      if (String(url).includes('/isbn/9780134685991.json')) {
        return {
          ok: true,
          json: async () => ({
            title: 'Effective Java',
            works: [{ key: '/works/OL123W' }],
          }),
        };
      }
      if (String(url).includes('/works/OL123W.json')) {
        return {
          ok: true,
          json: async () => ({
            description: { value: 'The definitive guide to best practices in Java.' },
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });

    vi.stubGlobal('fetch', fetchMock);
    try {
      const lookupRes = await request(app)
        .get('/api/v1/books/isbn/978-0134685991')
        .set('Authorization', `Bearer ${priya.token}`);
      expect(lookupRes.status).toBe(200);
      expect(lookupRes.body.data.book).toEqual({
        isbn: '9780134685991',
        title: 'Effective Java',
        author: 'Joshua Bloch',
        category: 'Technology',
        description: 'The definitive guide to best practices in Java.',
        coverUrl: 'https://covers.openlibrary.org/b/id/8231990-L.jpg',
      });

      const createRes = await request(app)
        .post('/api/v1/books')
        .set('Authorization', `Bearer ${priya.token}`)
        .send({
          title: lookupRes.body.data.book.title,
          author: lookupRes.body.data.book.author,
          category: lookupRes.body.data.book.category,
          description: lookupRes.body.data.book.description,
          isbn: lookupRes.body.data.book.isbn,
          coverUrl: lookupRes.body.data.book.coverUrl,
          condition: 'Like New',
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.book.coverImage.url).toBe(
        'https://covers.openlibrary.org/b/id/8231990-L.jpg'
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('serves Public Reader Shelf (/users/:id/shelf) with Available books & reviews without leaking PII', async () => {
    const priya = await registerWithLocation('Priya Shelf', 'priya-shelf@example.com', 18.515, 73.815);
    const rahul = await registerWithLocation('Rahul Viewer', 'rahul-viewer@example.com', 18.5074, 73.8077);

    const b1 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Clean Code',
        author: 'Robert Martin',
        category: 'Technology',
        condition: 'Like New',
      });
    const b2 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Hidden Inactive Book',
        author: 'Someone',
        category: 'Fiction',
        condition: 'Good',
      });
    await request(app)
      .patch(`/api/v1/books/${b2.body.data.book._id}/status`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ status: 'Inactive' });

    const priyaId = b1.body.data.book.ownerId;
    const badRes = await request(app).get('/api/v1/users/not-an-id/shelf');
    expect(badRes.status).toBe(400);

    const shelfRes = await request(app)
      .get(`/api/v1/users/${priyaId}/shelf`)
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(shelfRes.status).toBe(200);
    expect(shelfRes.body.data.reader.fullName).toBe('Priya Shelf');
    expect(shelfRes.body.data.reader.email).toBeUndefined();
    expect(shelfRes.body.data.reader.phone).toBeUndefined();
    expect(shelfRes.body.data.reader.whatsappNumber).toBeUndefined();
    expect(shelfRes.body.data.availableBooks).toHaveLength(1);
    expect(shelfRes.body.data.availableBooks[0].title).toBe('Clean Code');
    expect(shelfRes.body.data.availableBooks[0].location).toBeUndefined();
    expect(typeof shelfRes.body.data.availableBooks[0].distanceKm).toBe('number');
    expect(Array.isArray(shelfRes.body.data.reviews)).toBe(true);
  });

  it('generates Quick AI Overview via Gemini once per ISBN/title and serves subsequent copies from BookInsightCache', async () => {
    const priya = await registerWithLocation('Priya AI', 'priya-ai@example.com', 18.51, 73.81);
    const rahul = await registerWithLocation('Rahul AI', 'rahul-ai@example.com', 18.52, 73.82);

    const b1 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Clean Code',
        author: 'Robert C. Martin',
        category: 'Technology',
        condition: 'Good',
        isbn: '9780132350884',
      });
    const b2 = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({
        title: 'Clean Code',
        author: 'Robert C. Martin',
        category: 'Technology',
        condition: 'Like New',
        isbn: '978-0132350884',
      });

    const originalKey = env.GEMINI_API_KEY;
    const originalNodeEnv = env.NODE_ENV;
    env.GEMINI_API_KEY = '';
    env.NODE_ENV = 'production';

    const notConfiguredRes = await request(app).post(
      `/api/v1/books/${b1.body.data.book._id}/ai-overview`
    );
    expect(notConfiguredRes.status).toBe(503);
    expect(notConfiguredRes.body.code).toBe('AI_NOT_CONFIGURED');
    expect(notConfiguredRes.body.message).toContain('GEMINI_API_KEY');
    env.NODE_ENV = originalNodeEnv;

    env.GEMINI_API_KEY = 'test_gemini_key';
    const geminiPayload = {
      readingVibeAndPace: 'Practical Step-by-Step Guide (~8 hrs)',
      summaryBullets: [
        'Explains how meaningful names and small functions make code effortless to read.',
        'Shows practical refactoring techniques to keep codebases maintainable over time.',
        'Teaches clean error handling, unit testing discipline, and clear class boundaries.',
      ],
      idealFor: 'Developers and CS students who want to write cleaner, maintainable code.',
      similarBooks: ['The Pragmatic Programmer', 'Refactoring', 'Clean Architecture'],
    };

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'Internal reasoning ignored...' },
                { text: JSON.stringify(geminiPayload) },
              ],
            },
          },
        ],
      }),
    }));

    vi.stubGlobal('fetch', fetchMock);
    try {
      const firstRes = await request(app).post(
        `/api/v1/books/${b1.body.data.book._id}/ai-overview`
      );
      expect(firstRes.status).toBe(200);
      expect(firstRes.body.data.cached).toBe(false);
      expect(firstRes.body.data.overview).toEqual(geminiPayload);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Second owner's copy with same ISBN must hit MongoDB BookInsightCache with ZERO new AI calls
      const secondRes = await request(app).post(
        `/api/v1/books/${b2.body.data.book._id}/ai-overview`
      );
      expect(secondRes.status).toBe(200);
      expect(secondRes.body.data.cached).toBe(true);
      expect(secondRes.body.data.overview).toEqual(geminiPayload);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(await BookInsightCache.countDocuments()).toBe(1);
    } finally {
      env.GEMINI_API_KEY = originalKey;
      env.NODE_ENV = originalNodeEnv;
      vi.unstubAllGlobals();
    }
  });

  it('scans a book cover photo via /books/scan-cover using Gemini Vision and validates image magic bytes', async () => {
    const priya = await registerWithLocation('Priya Scan', 'priya-scan@example.com', 18.51, 73.81);

    const guestRes = await request(app).post('/api/v1/books/scan-cover');
    expect(guestRes.status).toBe(401);

    const fakePng = Buffer.from('not-a-real-image-at-all');
    const badMagicRes = await request(app)
      .post('/api/v1/books/scan-cover')
      .set('Authorization', `Bearer ${priya.token}`)
      .attach('coverImage', fakePng, { filename: 'fake.png', contentType: 'image/png' });
    expect(badMagicRes.status).toBe(400);
    expect(badMagicRes.body.code).toBe('INVALID_IMAGE_MAGIC_BYTES');

    // Minimal valid PNG header (> 12 bytes)
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);

    const originalKey = env.GEMINI_API_KEY;
    env.GEMINI_API_KEY = 'test_gemini_vision_key';

    const visionPayload = {
      title: 'Let Us C',
      author: 'Yashavant Kanetkar',
      category: 'Technology',
      condition: 'Good',
      description: 'Popular introductory textbook on C programming fundamentals and pointers.',
      isbn: '9788183331630',
    };

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(visionPayload) }],
            },
          },
        ],
      }),
    }));

    vi.stubGlobal('fetch', fetchMock);
    try {
      const scanRes = await request(app)
        .post('/api/v1/books/scan-cover')
        .set('Authorization', `Bearer ${priya.token}`)
        .attach('coverImage', validPng, { filename: 'letusc.png', contentType: 'image/png' });

      expect(scanRes.status).toBe(200);
      expect(scanRes.body.data.book).toEqual(visionPayload);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      env.GEMINI_API_KEY = originalKey;
      vi.unstubAllGlobals();
    }
  });

  it('detects per-owner duplicates across ISBN-10/13, no-ISBN Title+Author, and Inactive copies via /books/check-duplicate and /books', async () => {
    const priya = await registerWithLocation('Priya Dup', 'priya-dup@example.com', 18.51, 73.81);
    const amit = await registerWithLocation('Amit Dup', 'amit-dup@example.com', 18.52, 73.85);

    // 1. Priya adds Clean Code with ISBN-13 (9780132350884)
    const cleanCodeRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        author: 'Robert Martin',
        category: 'Technology',
        condition: 'Good',
        isbn: '9780132350884',
      });
    expect(cleanCodeRes.status).toBe(201);
    const cleanCodeId = cleanCodeRes.body.data.book._id;

    // Pre-check using ISBN-10 equivalent (0132350882) finds the stored ISBN-13 book
    const eqIsbnCheck = await request(app)
      .get('/api/v1/books/check-duplicate')
      .set('Authorization', `Bearer ${priya.token}`)
      .query({ isbn: '0132350882' });
    expect(eqIsbnCheck.status).toBe(200);
    expect(eqIsbnCheck.body.data.hasDuplicate).toBe(true);
    expect(eqIsbnCheck.body.data.matchReason).toBe('isbn');
    expect(eqIsbnCheck.body.data.existingBook._id).toBe(cleanCodeId);

    // excludeBookId prevents self-match while editing
    const selfEditCheck = await request(app)
      .get('/api/v1/books/check-duplicate')
      .set('Authorization', `Bearer ${priya.token}`)
      .query({ isbn: '0132350882', excludeBookId: cleanCodeId });
    expect(selfEditCheck.status).toBe(200);
    expect(selfEditCheck.body.data.hasDuplicate).toBe(false);

    // Different user has no duplicate for the same book
    const otherUserCheck = await request(app)
      .get('/api/v1/books/check-duplicate')
      .set('Authorization', `Bearer ${amit.token}`)
      .query({ isbn: '0132350882', title: 'Clean Code', author: 'Robert Martin' });
    expect(otherUserCheck.status).toBe(200);
    expect(otherUserCheck.body.data.hasDuplicate).toBe(false);

    // 2. Priya adds a book WITHOUT ISBN and marks it Inactive
    const atomicRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Atomic Habits',
        author: 'James Clear',
        category: 'Self-Help',
        condition: 'Like New',
      });
    expect(atomicRes.status).toBe(201);
    const atomicId = atomicRes.body.data.book._id;

    await request(app)
      .patch(`/api/v1/books/${atomicId}/status`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ status: 'Inactive' });

    // Pre-check with a small typo & no ISBN still detects the Inactive listing
    const fuzzyCheck = await request(app)
      .get('/api/v1/books/check-duplicate')
      .set('Authorization', `Bearer ${priya.token}`)
      .query({ title: 'Atomic Habbits', author: 'J. Clear' });
    expect(fuzzyCheck.status).toBe(200);
    expect(fuzzyCheck.body.data.hasDuplicate).toBe(true);
    expect(fuzzyCheck.body.data.matchReason).toBe('title_author_fuzzy');
    expect(fuzzyCheck.body.data.existingBook.status).toBe('Inactive');

    // Submitting without ISBN still warns (409 DUPLICATE_OWN_BOOK) unless confirmDuplicate=true
    const dupSubmitRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Atomic Habits',
        author: 'Clear, James',
        category: 'Self-Help',
        condition: 'Good',
      });
    expect(dupSubmitRes.status).toBe(409);
    expect(dupSubmitRes.body.code).toBe('DUPLICATE_OWN_BOOK');

    const confirmedRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Atomic Habits',
        author: 'Clear, James',
        category: 'Self-Help',
        condition: 'Good',
        confirmDuplicate: true,
      });
    expect(confirmedRes.status).toBe(201);
  });
});
