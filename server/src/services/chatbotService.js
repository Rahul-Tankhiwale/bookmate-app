import { z } from 'zod';
import { env } from '../config/env.js';
import {
  ALLOWED_CHAT_ROUTES,
  PLATFORM_GROUNDING_CONTEXT,
  STARTER_PROMPTS,
  matchKnowledgeBase,
} from '../data/chatbotKnowledge.js';

const geminiChatResponseSchema = z.object({
  reply: z.string().trim().min(5).max(1600),
  suggestedActions: z
    .array(
      z.object({
        label: z.string().trim().min(2).max(40),
        to: z.string().trim().max(120),
      })
    )
    .max(3)
    .optional()
    .default([]),
  escalateToSupport: z.boolean().optional().default(false),
});

function sanitizeActions(actions = []) {
  return actions
    .filter((a) => {
      if (!a?.to) return false;
      const basePath = a.to.split('?')[0];
      return ALLOWED_CHAT_ROUTES.has(basePath);
    })
    .slice(0, 3);
}

export function buildSafeAccountSnapshot(userDoc) {
  if (!userDoc) return null;
  return {
    isAuthenticated: true,
    hasLocation: Boolean(
      userDoc.location?.pinCode && userDoc.location?.city && userDoc.location?.state
    ),
    hasCoordinates: Boolean(userDoc.location?.geo?.coordinates?.length === 2),
    isEmailVerified: Boolean(userDoc.isEmailVerified),
    hasWhatsappNumber: Boolean(userDoc.whatsappNumber),
  };
}

function buildGeminiSupportPrompt({ message, currentPath, history, accountSnapshot }) {
  const recentHistory = history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
    .join('\n');

  const routeList = Array.from(ALLOWED_CHAT_ROUTES).join(', ');
  const diagnosticLines = accountSnapshot
    ? [
        `Logged-in account readiness (boolean flags only, zero PII):`,
        `- hasLocation: ${accountSnapshot.hasLocation}`,
        `- hasCoordinates: ${accountSnapshot.hasCoordinates}`,
        `- isEmailVerified: ${accountSnapshot.isEmailVerified}`,
        `- hasWhatsappNumber: ${accountSnapshot.hasWhatsappNumber}`,
      ].join('\n')
    : 'Visitor is currently browsing as a guest (not logged in).';

  return [
    'You are BookMate Assistant, the helpful support & troubleshooting chatbot for the BookMate website.',
    'Answer ONLY questions about BookMate, its features, workflows, and troubleshooting issues on this platform.',
    'If the user asks something completely unrelated to BookMate or reading/book-sharing on BookMate, politely explain that you only assist with BookMate questions and troubleshooting.',
    'Never invent routes, settings, or features not listed in the grounding guide.',
    `Allowed internal routes for suggestedActions: ${routeList}`,
    '',
    'GROUNDING GUIDE:',
    PLATFORM_GROUNDING_CONTEXT,
    '',
    `CURRENT USER ROUTE: ${currentPath || '/'}`,
    diagnosticLines,
    recentHistory ? `\nRECENT CONVERSATION:\n${recentHistory}` : '',
    '',
    `CURRENT USER QUESTION: ${message}`,
    '',
    'Return ONLY a valid JSON object matching this exact schema:',
    '{',
    '  "reply": "Concise, friendly, actionable answer or numbered troubleshooting steps (max 6 sentences).",',
    '  "suggestedActions": [{ "label": "Short Button Label", "to": "/valid-route" }],',
    '  "escalateToSupport": false',
    '}',
  ]
    .filter(Boolean)
    .join('\n');
}

async function queryGeminiSupport({ message, currentPath, history, accountSnapshot }) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: buildGeminiSupportPrompt({
                  message,
                  currentPath,
                  history,
                  accountSnapshot,
                }),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      if (env.NODE_ENV !== 'test') {
        const errBody = await res.json().catch(() => null);
        console.warn(`Chatbot Gemini error (${res.status}):`, errBody?.error?.message || '');
      }
      return null;
    }

    const payload = await res.json();
    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const rawText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n');

    const stripped = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const jsonText = stripped.match(/\{[\s\S]*\}/)?.[0] || stripped;
    const parsed = geminiChatResponseSchema.parse(JSON.parse(jsonText));

    return {
      reply: parsed.reply,
      suggestedActions: sanitizeActions(parsed.suggestedActions),
      escalateToSupport: parsed.escalateToSupport,
      source: 'ai_assistant',
    };
  } catch {
    return null;
  }
}

export async function askChatbot({
  message,
  currentPath = '/',
  history = [],
  userDoc = null,
}) {
  const accountSnapshot = buildSafeAccountSnapshot(userDoc);

  // Tier 1: Instant predefined knowledge & troubleshooting engine (0 AI quota)
  const tier1 = matchKnowledgeBase(message, { currentPath, accountSnapshot });
  if (tier1.matched) {
    return {
      reply: tier1.reply,
      suggestedActions: sanitizeActions(tier1.suggestedActions),
      escalateToSupport: tier1.escalateToSupport,
      source: 'knowledge_base',
      topicId: tier1.topicId,
    };
  }

  // Tier 2: Grounded Gemini support & troubleshooting assistant
  const tier2 = await queryGeminiSupport({
    message,
    currentPath,
    history,
    accountSnapshot,
  });
  if (tier2) {
    return tier2;
  }

  // Graceful fallback when Gemini is unavailable or unconfigured
  if (tier1.bestCandidate) {
    return {
      reply: `${tier1.bestCandidate.reply}\n\nIf you need more specific help, feel free to message our support team.`,
      suggestedActions: sanitizeActions([
        ...(tier1.bestCandidate.suggestedActions || []).slice(0, 2),
        { label: 'Contact Support', to: '/contact' },
      ]),
      escalateToSupport: true,
      source: 'fallback',
    };
  }

  return {
    reply:
      'I can help with BookMate workflows (borrowing, exchanges, WhatsApp privacy, 4-digit OTP handovers, AI cover scanning, and troubleshooting). Try one of the quick topics below or reach our team on the Contact page.',
    suggestedActions: [
      { label: 'Browse FAQ', to: '/faq' },
      { label: 'How It Works', to: '/how-it-works' },
      { label: 'Contact Support', to: '/contact' },
    ],
    escalateToSupport: true,
    source: 'fallback',
    starterPrompts: STARTER_PROMPTS,
  };
}
