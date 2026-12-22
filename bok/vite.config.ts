import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Lokalnie API to wbudowany serwer PHP na SQLite (`npm run api`, port 8787).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": { target: "http://127.0.0.1:8787", changeOrigin: false } },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
