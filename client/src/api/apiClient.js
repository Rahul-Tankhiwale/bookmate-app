import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let inMemoryAccessToken = null;
let onColdStartChange = null;
let onAuthFailure = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function registerClientCallbacks({ coldStartHandler, authFailureHandler }) {
  onColdStartChange = coldStartHandler;
  onAuthFailure = authFailureHandler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 65000, // Accounts for Render free-tier 30-60s cold start
  headers: {
    'X-Requested-With': 'BookMate-Client',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  config._slowTimer = setTimeout(() => {
    onColdStartChange?.(true);
  }, 3000);
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (response.config?._slowTimer) clearTimeout(response.config._slowTimer);
    onColdStartChange?.(false);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    if (originalRequest?._slowTimer) clearTimeout(originalRequest._slowTimer);
    onColdStartChange?.(false);

    const status = error.response?.status;
    const code = error.response?.data?.code;

    if (
      status === 401 &&
      (code === 'TOKEN_EXPIRED' || code === 'AUTH_REQUIRED') &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/login')
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              `${API_BASE_URL}/auth/refresh`,
              {},
              {
                withCredentials: true,
                headers: { 'X-Requested-With': 'BookMate-Client' },
              }
            )
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshRes = await refreshPromise;
        const newToken = refreshRes.data?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        setAccessToken(null);
        onAuthFailure?.();
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors
      .map((item) => (item.path ? `${item.path}: ${item.message}` : item.message))
      .join(' | ');
  }
  return data?.message || err?.message || fallback;
}
