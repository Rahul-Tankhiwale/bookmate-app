import * as chatbotService from '../services/chatbotService.js';
import { STARTER_PROMPTS } from '../data/chatbotKnowledge.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSuggestions = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Chatbot suggestions loaded',
    data: { starterPrompts: STARTER_PROMPTS },
  });
});

export const askChatbot = asyncHandler(async (req, res) => {
  const result = await chatbotService.askChatbot({
    message: req.body.message,
    currentPath: req.body.currentPath,
    history: req.body.history,
    userDoc: req.userDoc || null,
  });

  res.status(200).json({
    success: true,
    message: 'Support response generated',
    data: result,
  });
});
