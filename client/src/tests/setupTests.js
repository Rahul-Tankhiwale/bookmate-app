import '@testing-library/jest-dom/vitest';
import { apiClient } from '../api/apiClient.js';

// Prevent unmocked background XHR calls in jsdom unit tests from opening real TCP sockets
// (eliminates AggregateError stderr noise while still allowing vi.spyOn(*Api, ...) mocks).
apiClient.defaults.adapter = async (config) => {
  const err = new Error(`Unmocked network request in test: ${config?.url || ''}`);
  err.isAxiosError = true;
  err.config = config;
  err.response = {
    status: 503,
    data: { success: false, code: 'TEST_NETWORK_MOCKED', message: 'Network disabled in unit tests' },
  };
  throw err;
};
