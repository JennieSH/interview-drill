import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/** npm run practice 測你寫的檔案；npm run practice:solutions 測參考解答。 */
const folder = process.env.PRACTICE === 'solutions' ? './solutions' : '.'

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  resolve: { alias: { '@practice': fileURLToPath(new URL(folder, import.meta.url)) } },
  test: { include: ['tests/*.test.{ts,tsx}'] },
})
