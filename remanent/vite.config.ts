import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// W `npm run dev` zapytania /api idą do lokalnego PHP (php -S 127.0.0.1:8090 -t public).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:8090" } },
  build: { outDir: "dist", sourcemap: false },
});
