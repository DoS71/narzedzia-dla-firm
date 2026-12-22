import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [{ find: /^three\/webgpu$/, replacement: fileURLToPath(new URL("./src/three-webgpu-stub.ts", import.meta.url)) }],
    },
    build: {
        outDir: "dist",
        sourcemap: false,
    },
});
