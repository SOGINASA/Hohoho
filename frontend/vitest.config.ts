import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
      css: false,
      env: {
        VITE_API_BASE_URL: 'http://localhost:3000/api',
        VITE_USE_MOCKS: 'true',
        VITE_FEATURE_GIFT_ASSISTANT: 'true',
      },
      environmentOptions: { jsdom: { url: 'http://localhost:3000/' } },
    },
  }),
);
