import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Served from https://viroj-viva.github.io/team-reminder-app/ (GitHub Pages project site).
export default defineConfig({ base: '/team-reminder-app/', plugins: [react()], test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}', 'worker/**/*.test.ts'] } });
