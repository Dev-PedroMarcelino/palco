import { defineConfig } from "vite";

export default defineConfig({
  clearScreen: false,
  server: { port: 5317, strictPort: true, host: "127.0.0.1", watch: { ignored: ["**/src-tauri/**", "**/motor/**/target/**", "**/oficina/**", "**/.oficina/**"] } },
  build: { target: "es2022", chunkSizeWarningLimit: 2000 },
});
