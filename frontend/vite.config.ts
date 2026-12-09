import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The API runs separately on :8000; proxy its routes so the browser sees one origin.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:8000", "/health": "http://127.0.0.1:8000" } },
});
