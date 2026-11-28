import axios from "axios";

// One configured axios instance for the whole app.
// - baseURL points at the API root, so callers use short paths: api.get("/public/listings")
// - withCredentials sends the hv_token cookie
// - a request interceptor also attaches the hv_token_fallback as a Bearer header,
//   for browsers that block third-party cookies (Safari / iOS).
const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  try {
    const fallback = localStorage.getItem("hv_token_fallback");
    if (fallback) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${fallback}`;
    }
  } catch {
    // localStorage unavailable (private mode) — cookie auth still works.
  }
  return config;
});

export default api;
