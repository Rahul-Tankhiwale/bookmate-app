import { apiClient } from './apiClient.js';

export const bookApi = {
  discover: (params, signal) =>
    apiClient.get('/books/discover', { params, signal }).then((r) => r.data),
  lookupIsbn: (isbn) =>
    apiClient.get(`/books/isbn/${encodeURIComponent(isbn)}`).then((r) => r.data),
  scanCover: (formData) => apiClient.post('/books/scan-cover', formData).then((r) => r.data),
  getMyLibrary: (params) => apiClient.get('/books/my-library', { params }).then((r) => r.data),
  checkDuplicate: (params, signal) =>
    apiClient.get('/books/check-duplicate', { params, signal }).then((r) => r.data),
  getById: (id, params) => apiClient.get(`/books/${id}`, { params }).then((r) => r.data),
  getAiOverview: (id) => apiClient.post(`/books/${id}/ai-overview`).then((r) => r.data),
  create: (formData) => apiClient.post('/books', formData).then((r) => r.data),
  update: (id, formData) => apiClient.patch(`/books/${id}`, formData).then((r) => r.data),
  updateStatus: (id, status) =>
    apiClient.patch(`/books/${id}/status`, { status }).then((r) => r.data),
  remove: (id) => apiClient.delete(`/books/${id}`).then((r) => r.data),
};

export const requestApi = {
  create: (payload) => apiClient.post('/requests', payload).then((r) => r.data),
  getSent: (params) => apiClient.get('/requests/sent', { params }).then((r) => r.data),
  getIncoming: (params) => apiClient.get('/requests/incoming', { params }).then((r) => r.data),
  accept: (id) => apiClient.patch(`/requests/${id}/accept`).then((r) => r.data),
  reject: (id, reason) => apiClient.patch(`/requests/${id}/reject`, { reason }).then((r) => r.data),
  cancel: (id, reason) => apiClient.patch(`/requests/${id}/cancel`, { reason }).then((r) => r.data),
};

export const transactionApi = {
  list: (params) => apiClient.get('/transactions', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/transactions/${id}`).then((r) => r.data),
  handover: (id, otp) =>
    apiClient.patch(`/transactions/${id}/handover`, { otp }).then((r) => r.data),
  initiateReturn: (id, returnNotes, otp) =>
    apiClient
      .patch(`/transactions/${id}/initiate-return`, { returnNotes, otp })
      .then((r) => r.data),
  confirmReturn: (id, returnNotes) =>
    apiClient.patch(`/transactions/${id}/confirm-return`, { returnNotes }).then((r) => r.data),
  cancelReservation: (id, reason) =>
    apiClient.patch(`/transactions/${id}/cancel-reservation`, { reason }).then((r) => r.data),
  submitReview: (id, payload) =>
    apiClient.post(`/transactions/${id}/reviews`, payload).then((r) => r.data),
};

export const reviewApi = {
  getUserReviews: (userId, params) =>
    apiClient.get(`/users/${userId}/reviews`, { params }).then((r) => r.data),
  getReaderShelf: (userId, params) =>
    apiClient.get(`/users/${userId}/shelf`, { params }).then((r) => r.data),
};

export const notificationApi = {
  list: (params) => apiClient.get('/notifications', { params }).then((r) => r.data),
  unreadCount: () => apiClient.get('/notifications/unread-count').then((r) => r.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data),
};

export const disputeApi = {
  create: (formData) => apiClient.post('/disputes', formData).then((r) => r.data),
  list: (params) => apiClient.get('/disputes', { params }).then((r) => r.data),
  resolve: (id, resolutionNotes) =>
    apiClient.patch(`/disputes/${id}/resolve`, { resolutionNotes }).then((r) => r.data),
};

export const adminApi = {
  getDisputes: (params) => apiClient.get('/admin/disputes', { params }).then((r) => r.data),
  moderateDispute: (id, payload) =>
    apiClient.patch(`/admin/disputes/${id}`, payload).then((r) => r.data),
  getUsers: (params) => apiClient.get('/admin/users', { params }).then((r) => r.data),
  updateUserStatus: (id, payload) =>
    apiClient.patch(`/admin/users/${id}/status`, payload).then((r) => r.data),
};
