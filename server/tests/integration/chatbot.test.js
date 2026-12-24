import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { User } from '../../src/models/User.js';
import { signAccessToken } from '../../src/utils/tokenUtils.js';
import { clearTestDB, setupTestDB, teardownTestDB } from '../setup.js';

const app = createApp();

describe('Integration: 2-Tier BookMate Support & Troubleshooting Chatbot', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('serves starter suggestions and answers Tier-1 predefined FAQs with zero Gemini calls', async () => {
    const sugRes = await request(app).get('/api/v1/chat/suggestions');
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.data.starterPrompts.length).toBeGreaterThanOrEqual(4);

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const faqRes = await request(app).post('/api/v1/chat/ask').send({
        message: 'Who can see my WhatsApp number?',
        currentPath: '/how-it-works',
      });

      expect(faqRes.status).toBe(200);
      expect(faqRes.body.data.source).toBe('knowledge_base');
      expect(faqRes.body.data.reply).toMatch(/Option A/i);
      expect(faqRes.body.data.suggestedActions.some((a) => a.to === '/profile')).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();

      const founderRes = await request(app).post('/api/v1/chat/ask').send({
        message: 'Who built this website and who is the founder?',
        currentPath: '/',
      });
      expect(founderRes.status).toBe(200);
      expect(founderRes.body.data.source).toBe('knowledge_base');
      expect(founderRes.body.data.reply).toContain('Rahul Tankhiwale');
      expect(fetchMock).not.toHaveBeenCalled();

      const badReq = await request(app).post('/api/v1/chat/ask').send({ message: '' });
      expect(badReq.status).toBe(400);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('provides account-aware troubleshooting diagnostics when authenticated without exposing PII', async () => {
    const noLocUser = await User.create({
      fullName: 'Reader Without Location',
      email: 'noloc-chat@example.com',
      passwordHash: 'hash123',
      isEmailVerified: false,
    });
    const token = signAccessToken(noLocUser);

    const res = await request(app)
      .post('/api/v1/chat/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({
        message: 'No books showing near me on explore',
        currentPath: '/explore',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe('knowledge_base');
    expect(res.body.data.reply).toMatch(/Account check/i);
    expect(res.body.data.reply).not.toContain('noloc-chat@example.com');
    expect(res.body.data.suggestedActions[0]).toEqual({
      label: 'Set Location Now',
      to: '/profile',
    });
  });

  it('uses Tier-2 Gemini fallback for custom questions, filters disallowed URLs, and falls back gracefully when AI is unconfigured', async () => {
    const originalKey = env.GEMINI_API_KEY;
    env.GEMINI_API_KEY = 'test_chat_gemini_key';

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply:
                      'You can verify handovers on Transactions using the 4-digit code shown to the borrower.',
                    suggestedActions: [
                      { label: 'Go to Transactions', to: '/transactions' },
                      { label: 'Evil External Link', to: 'https://evil.example.com' },
                    ],
                    escalateToSupport: false,
                  }),
                },
              ],
            },
          },
        ],
      }),
    }));

    vi.stubGlobal('fetch', fetchMock);
    try {
      const aiRes = await request(app).post('/api/v1/chat/ask').send({
        message: 'What happens if the borrower forgets to bring their phone to our meetup?',
        currentPath: '/transactions',
        history: [{ role: 'user', text: 'Hi' }],
      });

      expect(aiRes.status).toBe(200);
      expect(aiRes.body.data.source).toBe('ai_assistant');
      expect(aiRes.body.data.reply).toContain('Transactions');
      // Only allowlisted internal BookMate routes survive sanitization
      expect(aiRes.body.data.suggestedActions).toEqual([
        { label: 'Go to Transactions', to: '/transactions' },
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Graceful fallback when GEMINI_API_KEY is missing
      env.GEMINI_API_KEY = '';
      const fallbackRes = await request(app).post('/api/v1/chat/ask').send({
        message: 'My custom unusual question about the platform',
        currentPath: '/',
      });
      expect(fallbackRes.status).toBe(200);
      expect(fallbackRes.body.data.source).toBe('fallback');
      expect(fallbackRes.body.data.suggestedActions.some((a) => a.to === '/contact')).toBe(true);
    } finally {
      env.GEMINI_API_KEY = originalKey;
      vi.unstubAllGlobals();
    }
  });
});
