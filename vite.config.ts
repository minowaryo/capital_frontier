/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Many engine tests play hundreds of whole lives and run up to ~5x slower on a busy machine, so the
    // 5s default failed them at random. One limit here instead of per-test numbers (docs/ai-context/known-pitfalls.md).
    testTimeout: 120_000,
  },
})
