import { defineConfig } from 'vitest/config'

import { alias } from './vite.alias'

export default defineConfig({
  // common のスキーマは IS_SERVER で Timestamp の実装を切り替える（node 環境のテストはサーバー側として扱う）
  define: {
    IS_SERVER: JSON.stringify(true),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias,
  },
})
