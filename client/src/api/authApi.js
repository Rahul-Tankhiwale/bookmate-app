import { apiClient } from './apiClient.js';

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  refresh: () => apiClient.post('/auth/refresh').then((r) => r.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  forgotPassword: (email) =>
    apiClient.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) => apiClient.post('/auth/reset-password', payload).then((r) => r.data),
  verifyEmail: (token) => apiClient.post('/auth/verify-email', { token }).then((r) => r.data),
  resendVerification: () => apiClient.post('/auth/resend-verification').then((r) => r.data),
  getMe: () => apiClient.get('/users/me').then((r) => r.data),
  getMyImpact: () => apiClient.get('/users/me/impact').then((r) => r.data),
  updateMe: (formDataOrJson) => apiClient.patch('/users/me', formDataOrJson).then((r) => r.data),
  getLocalReaders: (params) => apiClient.get('/users/local-readers', { params }).then((r) => r.data),
  changePassword: (payload) => apiClient.patch('/users/me/password', payload).then((r) => r.data),
  updateLocation: (payload) => apiClient.put('/users/me/location', payload).then((r) => r.data),
  geocodePin: (pinCode) => apiClient.post('/location/geocode-pin', { pinCode }).then((r) => r.data),
  deactivateAccount: (password) =>
    apiClient.patch('/users/me/deactivate', { password }).then((r) => r.data),
  deleteAccount: (payload) =>
    apiClient.delete('/users/me', { data: payload }).then((r) => r.data),
  submitContact: (payload) => apiClient.post('/support/contact', payload).then((r) => r.data),
};
