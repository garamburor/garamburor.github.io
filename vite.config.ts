/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Unit tests (the Navigation state machine) don't need a browser.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
