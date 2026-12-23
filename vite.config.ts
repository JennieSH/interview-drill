import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offline } from './scripts/offline.ts'

export default defineConfig({
  // 相對路徑：不管 GitHub repo 叫什麼名字都能部署
  base: './',
  // 資料跟著網址走，埠號變了就看不到原本的題庫和紀錄，所以被占用時直接報錯，不自動換
  server: { port: 5173, strictPort: true },
  plugins: [react(), offline()],
  test: { include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'] },
})
