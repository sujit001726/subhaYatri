import api from "../lib/api";

// Agent dashboard API helpers. All calls go through the shared axios instance
// (src/lib/api.js), so they inherit the base URL, cookies and token fallback.
// Paths here are relative to the dashboard namespace.
const d = (path) => `/dashboard${path}`;

export const dashboardAPI = {
  // Analytics
  getAnalytics: () => api.get(d("/analytics")),

  // Listings
  getListings: () => api.get(d("/listings")),
  createListing: (data) => api.post(d("/listings"), data),
  updateListing: (id, data) => api.put(d(`/listings/${id}`), data),
  deleteListing: (id) => api.delete(d(`/listings/${id}`)),

  // Bookings
  getBookings: () => api.get(d("/bookings")),
  getCalendarBookings: (year, month) =>
    api.get(d(`/bookings/calendar?year=${year}&month=${month}`)),
  createBooking: (data) => api.post(d("/bookings"), data),
  updateBooking: (id, data) => api.put(d(`/bookings/${id}`), data),
  deleteBooking: (id) => api.delete(d(`/bookings/${id}`)),

  // Uploads
  uploadImage: (formData) =>
    api.post(d("/upload"), formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  // Team
  getTeam: () => api.get(d("/team")),
  sendTeamAgentOtp: () => api.post(d("/team/agent/send-otp")),
  addAgentToTeam: (data) => api.post(d("/team/agent"), data),
  updateAgent: (id, data) => api.put(d(`/team/agent/${id}`), data),
  deleteAgent: (id) => api.delete(d(`/team/agent/${id}`)),
  addGuideToTeam: (data) => api.post(d("/team/guide"), data),
  updateGuide: (id, data) => api.put(d(`/team/guide/${id}`), data),
  deleteGuide: (id) => api.delete(d(`/team/guide/${id}`)),
  getCustomers: () => api.get(d("/customers")),
  getActivityHistory: () => api.get(d("/history")),
  getReviews: () => api.get(d("/reviews")),
  getNotifications: () => api.get(d("/notifications")),
  markNotificationsRead: () => api.put(d("/notifications/mark-read")),
  getMessages: () => api.get(d("/messages")),
  getConversation: (email) => api.get(d(`/messages/conversation/${email}`)),
  markMessageRead: (id) => api.put(d(`/messages/${id}/read`)),
  replyMessage: (id, message) => api.post(d(`/messages/${id}/reply`), { message }),
  updateProfile: (data) => api.put(d("/profile"), data),
};
