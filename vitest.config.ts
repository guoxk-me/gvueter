import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    // AI modified: retained dependency source trees are never part of this project's unit suite.
    include: ['src/**/__tests__/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      // AI modified: measure executable contract checks alongside configuration.
      include: ['src/config/**/*.ts', 'src/lib/http.ts', 'src/api/**/*.ts'],
      exclude: ['src/api/generated/**', '**/__tests__/**'],
    },
  },
})
