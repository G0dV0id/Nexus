/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    server: {
        proxy: {
            // Proxy API calls and WebSocket to the backend during development
            "/api": { target: "http://localhost:8000", changeOrigin: true },
            "/ws": { target: "ws://localhost:8000", changeOrigin: true, ws: true },
        },
    },
    test: {
        globals: true,
        environment: "happy-dom",
        setupFiles: "./src/test/setup.ts",
    },
});
