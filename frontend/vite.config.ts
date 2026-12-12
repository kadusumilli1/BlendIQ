import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api and /health go to the FastAPI backend on port 8000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: { allow: [".."] }, // lets src import ../data/sample_run.json
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
});
