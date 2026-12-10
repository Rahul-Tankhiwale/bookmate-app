import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { GeoCache } from '../../src/models/GeoCache.js';
import { User } from '../../src/models/User.js';
import { clearTestDB, setupTestDB, teardownTestDB } from '../setup.js';

const app = createApp();

const baseLocation = {
  whatsappNumber: '9876543210',
  country: 'India',
  state: 'Maharashtra',
  city: 'Pune',
  pinCode: '411038',
};

describe('Integration: Auth, Profile & Location', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await GeoCache.insertMany([
      {
        pinCode: '411038',
        city: 'Pune',
        state: 'Maharashtra',
        geo: { type: 'Point', coordinates: [73.8077, 18.5074] },
        provider: 'seed',
      },
      {
        pinCode: '411001',
        city: 'Pune',
        state: 'Maharashtra',
        geo: { type: 'Point', coordinates: [73.8567, 18.5204] },
        provider: 'seed',
      },
      {
        pinCode: '400001',
        city: 'Mumbai',
        state: 'Maharashtra',
        geo: { type: 'Point', coordinates: [72.8347, 18.9388] },
        provider: 'seed',
      },
    ]);
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('registers user with country/state/city/pinCode & optional photo, rejects duplicate email (EC-001), logs in, and rejects wrong password (EC-002)', async () => {
    // Missing required address fields returns 400
    const missingLoc = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Incomplete User',
      email: 'incomplete@example.com',
      password: 'Password@123',
    });
    expect(missingLoc.status).toBe(400);

    // Multipart registration without optional photo succeeds
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .field('fullName', 'Priya Kulkarni')
      .field('email', 'Priya@Example.com')
      .field('whatsappNumber', '9876543210')
      .field('password', 'Password@123')
      .field('country', 'India')
      .field('state', 'Maharashtra')
      .field('city', 'Pune')
      .field('pinCode', '411038');

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe('priya@example.com');
    expect(regRes.body.data.user.whatsappNumber).toBe('919876543210');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.user.location.country).toBe('India');
    expect(regRes.body.data.user.location.state).toBe('Maharashtra');
    expect(regRes.body.data.user.location.city).toBe('Pune');
    expect(regRes.body.data.user.location.pinCode).toBe('411038');
    expect(regRes.body.data.user.location.hasCoordinates).toBe(true);
    expect(regRes.body.data.accessToken).toBeTruthy();

    // Spoofed SVG profile picture is rejected by magic-byte check
    const badAvatarRes = await request(app)
      .post('/api/v1/auth/register')
      .field('fullName', 'Bad Avatar')
      .field('email', 'badavatar@example.com')
      .field('whatsappNumber', '9876543210')
      .field('password', 'Password@123')
      .field('country', 'India')
      .field('state', 'Maharashtra')
      .field('city', 'Pune')
      .field('pinCode', '411038')
      .attach('profileImage', Buffer.from('<svg></svg>'), {
        filename: 'avatar.png',
        contentType: 'image/png',
      });
    expect(badAvatarRes.status).toBe(400);

    const dupRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Priya Clone',
        email: 'priya@example.com',
        password: 'Password@123',
        ...baseLocation,
      });
    expect(dupRes.status).toBe(409);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@example.com',
      password: 'WrongPassword@1',
    });
    expect(badLogin.status).toBe(401);

    const okLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@example.com',
      password: 'Password@123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.accessToken).toBeTruthy();
  });

  it('matches local readers sharing same state, city, and pin code case-insensitively without leaking PII', async () => {
    const priya = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Priya Kulkarni',
      email: 'priya@example.com',
      whatsappNumber: '9876543210',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      pinCode: '411038',
    });

    // Same state, city, and PIN (different casing)
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rahul SamePin',
      email: 'rahul@example.com',
      whatsappNumber: '9876543211',
      password: 'Password@123',
      country: 'india',
      state: 'maharashtra',
      city: 'pune',
      pinCode: '411038',
    });

    // Same state & city, different PIN
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Amit SameCity',
      email: 'amit@example.com',
      whatsappNumber: '9876543212',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      pinCode: '411001',
    });

    // Same state, different city
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Sneha SameState',
      email: 'sneha@example.com',
      whatsappNumber: '9876543213',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Mumbai',
      pinCode: '400001',
    });

    // Different state (must NOT match)
    await User.create({
      fullName: 'Vikram Outside',
      email: 'vikram@example.com',
      passwordHash: 'hash',
      location: {
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        pinCode: '560001',
      },
    });

    const token = priya.body.data.accessToken;

    const allMatches = await request(app)
      .get('/api/v1/users/local-readers?scope=all')
      .set('Authorization', `Bearer ${token}`);
    expect(allMatches.status).toBe(200);
    expect(allMatches.body.data.items.map((u) => [u.fullName, u.matchType])).toEqual([
      ['Rahul SamePin', 'SAME_PIN'],
      ['Amit SameCity', 'SAME_CITY'],
      ['Sneha SameState', 'SAME_STATE'],
    ]);
    // Ensure private fields are never exposed
    expect(allMatches.body.data.items[0].email).toBeUndefined();
    expect(allMatches.body.data.items[0].phone).toBeUndefined();
    expect(allMatches.body.data.items[0].whatsappNumber).toBeUndefined();

    const pinOnly = await request(app)
      .get('/api/v1/users/local-readers?scope=same_pin')
      .set('Authorization', `Bearer ${token}`);
    expect(pinOnly.body.data.items).toHaveLength(1);
    expect(pinOnly.body.data.items[0].fullName).toBe('Rahul SamePin');

    const cityOnly = await request(app)
      .get('/api/v1/users/local-readers?scope=same_city')
      .set('Authorization', `Bearer ${token}`);
    expect(cityOnly.body.data.items).toHaveLength(2);
  });

  it('blocks unauthenticated access (EC-003) and revokes tokens on password change', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rahul Sharma',
      email: 'rahul@example.com',
      password: 'Password@123',
      ...baseLocation,
    });
    const oldToken = reg.body.data.accessToken;

    const changeRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({
        currentPassword: 'Password@123',
        newPassword: 'NewPassword@456',
      });
    expect(changeRes.status).toBe(200);

    const revokedCheck = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(revokedCheck.status).toBe(401);
  });

  it('rejects invalid ObjectId (EC-023) and strips NoSQL injection operators (EC-025)', async () => {
    const badId = await request(app).get('/api/v1/books/not-a-valid-id');
    expect(badId.status).toBe(400);

    const nosqlLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'Password@123' });
    expect(nosqlLogin.status).toBe(400);
  });

  it('updates location via PIN and GPS and propagates to owned books (EC-014)', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Priya Kulkarni',
      email: 'priya@example.com',
      password: 'Password@123',
      ...baseLocation,
    });
    const token = reg.body.data.accessToken;

    await request(app).post('/api/v1/books').set('Authorization', `Bearer ${token}`).send({
      title: 'Clean Code',
      author: 'Robert C. Martin',
      category: 'Technology',
      condition: 'Good',
    });

    const locRes = await request(app)
      .put('/api/v1/users/me/location')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'gps',
        lat: 18.5204,
        lng: 73.8567,
        country: 'India',
        city: 'Pune',
        state: 'Maharashtra',
      });

    expect(locRes.status).toBe(200);
    expect(locRes.body.data.updatedBooksCount).toBe(1);
  });

  it('validates whatsappNumber and enforces Option A privacy across requests and transactions', async () => {
    const invalidReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Bad WhatsApp',
      email: 'badwa@example.com',
      whatsappNumber: '123',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      pinCode: '411038',
    });
    expect(invalidReg.status).toBe(400);

    const ownerReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Priya Owner',
      email: 'priya-wa@example.com',
      whatsappNumber: '9876543210',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      pinCode: '411038',
    });
    expect(ownerReg.status).toBe(201);
    expect(ownerReg.body.data.user.whatsappNumber).toBe('919876543210');

    const seekerReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rahul Seeker',
      email: 'rahul-wa@example.com',
      whatsappNumber: '+91 91234-56789',
      password: 'Password@123',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      pinCode: '411038',
    });
    expect(seekerReg.status).toBe(201);
    expect(seekerReg.body.data.user.whatsappNumber).toBe('919123456789');

    const ownerToken = ownerReg.body.data.accessToken;
    const seekerToken = seekerReg.body.data.accessToken;

    const bookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Atomic Habits',
        author: 'James Clear',
        category: 'Self-Help',
        condition: 'Like New',
      });
    expect(bookRes.status).toBe(201);
    const bookId = bookRes.body.data.book._id;

    // Public discovery never exposes owner whatsappNumber
    const discoverRes = await request(app)
      .get('/api/v1/books/discover')
      .set('Authorization', `Bearer ${seekerToken}`);
    expect(discoverRes.status).toBe(200);
    expect(discoverRes.body.data.items[0].ownerId?.whatsappNumber).toBeUndefined();

    // First request -> Pending: owner sees seeker's WhatsApp; seeker does NOT see owner's
    const req1 = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${seekerToken}`)
      .send({ bookId, requestType: 'borrow', message: 'Can I borrow this week?' });
    expect(req1.status).toBe(201);

    const incomingPending = await request(app)
      .get('/api/v1/requests/incoming')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(incomingPending.body.data.items[0].requesterId.whatsappNumber).toBe('919123456789');

    const sentPending = await request(app)
      .get('/api/v1/requests/sent')
      .set('Authorization', `Bearer ${seekerToken}`);
    expect(sentPending.body.data.items[0].ownerId.whatsappNumber).toBeUndefined();

    // Reject -> whatsappNumber hidden from both sides
    const rej = await request(app)
      .patch(`/api/v1/requests/${req1.body.data.request._id}/reject`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(rej.status).toBe(200);

    const incomingRejected = await request(app)
      .get('/api/v1/requests/incoming')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(incomingRejected.body.data.items[0].requesterId.whatsappNumber).toBeUndefined();

    const sentRejected = await request(app)
      .get('/api/v1/requests/sent')
      .set('Authorization', `Bearer ${seekerToken}`);
    expect(sentRejected.body.data.items[0].ownerId.whatsappNumber).toBeUndefined();

    // New request -> Accept: both see whatsappNumber on requests & active transaction
    const req2 = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${seekerToken}`)
      .send({ bookId, requestType: 'borrow', message: 'Trying next week instead?' });
    expect(req2.status).toBe(201);

    const acc = await request(app)
      .patch(`/api/v1/requests/${req2.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(acc.status).toBe(200);

    const sentAccepted = await request(app)
      .get('/api/v1/requests/sent')
      .set('Authorization', `Bearer ${seekerToken}`);
    const acceptedSentItem = sentAccepted.body.data.items.find((i) => i.status === 'Accepted');
    expect(acceptedSentItem.ownerId.whatsappNumber).toBe('919876543210');

    const seekerTxns = await request(app)
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${seekerToken}`);
    expect(seekerTxns.status).toBe(200);
    expect(seekerTxns.body.data.items[0].ownerId.whatsappNumber).toBe('919876543210');

    const ownerTxns = await request(app)
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerTxns.status).toBe(200);
    expect(ownerTxns.body.data.items[0].borrowerId.whatsappNumber).toBe('919123456789');
  });

  it('revokes tokens server-side on logout and completes resend + verify-email flow', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Verify User',
      email: 'verify@example.com',
      password: 'Password@123',
      ...baseLocation,
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.isEmailVerified).toBe(false);
    const token = reg.body.data.accessToken;
    const cookies = reg.headers['set-cookie'];

    const resend = await request(app)
      .post('/api/v1/auth/resend-verification')
      .set('Authorization', `Bearer ${token}`);
    expect(resend.status).toBe(200);
    const verifyToken = resend.body.data.testVerifyToken;
    expect(verifyToken).toBeTruthy();

    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);

    const meAfterVerify = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfterVerify.body.data.user.isEmailVerified).toBe(true);

    // Verification token cannot be reused
    const reuseRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(reuseRes.status).toBe(400);

    // Logout revokes tokenVersion server-side so old access & refresh tokens fail
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const revokedAccess = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(revokedAccess.status).toBe(401);
    expect(revokedAccess.body.code).toBe('TOKEN_REVOKED');

    const revokedRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies);
    expect(revokedRefresh.status).toBe(401);
    expect(revokedRefresh.body.code).toBe('TOKEN_REVOKED');
  });
});
