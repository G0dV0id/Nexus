import axios from "axios";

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

export default client;
