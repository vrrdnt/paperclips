import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFileSync } from 'node:child_process'
import { offlineWorker } from './scripts/offlineWorker.ts'

function currentCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'HEAD'
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode !== 'browser-test' && offlineWorker()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  define: {
    __APP_COMMIT__: JSON.stringify(currentCommit()),
  },
}))
