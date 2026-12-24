import { apiClient } from './apiClient.js';

export const chatbotApi = {
  getSuggestions: () => apiClient.get('/chat/suggestions').then((r) => r.data),
  ask: (payload) => apiClient.post('/chat/ask', payload).then((r) => r.data),
};
