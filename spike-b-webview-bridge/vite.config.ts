import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite config for the web side of spike-b (the React bundle the embedded
// webview loads). `bun run build:web` runs `vite build` with this config.
export default defineConfig({
  root: "src/web-side",
  plugins: [react()],
  build: {
    outDir: "../../dist-web",
    emptyOutDir: true,
  },
  server: {
    port: 5183,
    strictPort: true,
  },
});
