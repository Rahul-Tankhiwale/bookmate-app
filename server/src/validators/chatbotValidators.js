import { z } from 'zod';

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(800),
});

export const askChatbotSchema = {
  body: z.object({
    message: z
      .string()
      .trim()
      .min(1, 'Please enter a question or issue')
      .max(600, 'Message is too long (max 600 characters)'),
    currentPath: z.string().trim().max(120).optional().default('/'),
    history: z.array(historyItemSchema).max(8).optional().default([]),
  }),
};
