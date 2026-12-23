import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// The phone client (#33): its own page, built to dist-mobile/, which Capacitor puts in the Android app
// (capacitor.config.ts). Relative base, so it works at any address.
export default defineConfig({
  root: path.resolve(__dirname, 'mobile'),
  plugins: [react()],
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist-mobile'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
});
