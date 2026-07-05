import axios, { AxiosError } from "axios";

const client = axios.create({
  // In production the frontend is served from the same origin, so a relative
  // URL works.  In dev Vite proxies /api to the backend (see vite.config.ts).
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global response interceptor - handle 401 Unauthorized
client.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - clear auth and redirect to login
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("role");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default client;
