import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api and /health go to the FastAPI backend on port 8000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Serve only this folder and ../data (sample_run.json), never the repo root where .env lives.
    fs: { allow: [".", "../data"] },
    cors: false, // other websites must not read dev-server responses
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
});
