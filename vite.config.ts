import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from "vite-plugin-singlefile";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  server: {
    host: true
  },
  build: {
    target: "esnext",
    assetsInlineLimit: 100000000, // Inline everything
    chunkSizeWarningLimit: 100000000,
    cssCodeSplit: false, // Inline CSS
    // Fix: brotliSize is deprecated/removed in newer Vite versions
    rollupOptions: {
      output: {
        inlineDynamicImports: true, // No code splitting
        manualChunks: undefined,
      },
    },
  },
});