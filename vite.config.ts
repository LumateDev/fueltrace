import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  root: "frontend",
  plugins: [vue()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./frontend/src", import.meta.url)) },
  },
  server: {
    port: Number(process.env.FUELTRACE_UI_PORT ?? "5173"),
    strictPort: true,
    proxy: {
      "/api": "http://127.0.0.1:" + (process.env.FUELTRACE_API_PORT ?? "4174"),
    },
  },
  build: { outDir: "../dist", emptyOutDir: true },
});
