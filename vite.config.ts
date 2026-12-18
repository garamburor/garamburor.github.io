/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // `npm run dev:https` serves over HTTPS with a self-signed certificate, so
  // phones on the Wi-Fi can play the APC synth (its AudioWorklet needs HTTPS).
  plugins: mode === 'https' ? [react(), basicSsl()] : [react()],
  build: {
    rolldownOptions: {
      output: {
        // p5 is large (~1 MB, ~250 kB compressed) and rarely changes: keep it in
        // its own file so the browser can cache it across site updates.
        codeSplitting: {
          groups: [{ name: 'p5', test: /node_modules[\\/]p5[\\/]/ }],
        },
      },
    },
    // The p5 file alone is above Vite's default 500 kB warning threshold.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    // Unit tests (the Navigation state machine) don't need a browser.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
