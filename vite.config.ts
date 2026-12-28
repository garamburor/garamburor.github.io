/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // `npm run dev:https` serves over HTTPS with a self-signed certificate, so
  // phones on the Wi-Fi can play the APC synth (its AudioWorklet needs HTTPS).
  plugins: mode === 'https' ? [react(), basicSsl()] : [react()],
  test: {
    // Unit tests (the Navigation state machine) don't need a browser.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
