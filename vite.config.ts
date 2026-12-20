import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viewerAssets } from "./viewerAssetsPlugin.ts";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), viewerAssets()],
  // Rust側のエラーが画面クリアで消えないようにする
  clearScreen: false,
  server: {
    // tauri.conf.json の devUrl と一致させる
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
