import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFileSync } from 'node:child_process'
import { offlineWorker } from './scripts/offlineWorker.ts'

function currentCommit(): string {
  // Hosted source archives can omit the Git directory. Expose only a
  // validated short revision. Local exports may have no revision at all.
  const revision = process.env.VERCEL_GIT_COMMIT_SHA
  if (revision && /^[a-f0-9]{40}$/i.test(revision)) return revision.slice(0, 7)
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

// Keep the frequently changing game entry separate from stable downloads.
// The browser-test build has its own grouping for shared fixture imports.
const groups = [
  { name: 'vendor', test: /[\\/]node_modules[\\/]/ },
  { name: 'messages', test: /[\\/]src[\\/]i18n[\\/]locales[\\/]/ },
]

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode !== 'browser-test' && offlineWorker()],
  build: mode === 'browser-test' ? undefined : {
    rolldownOptions: { output: { codeSplitting: { groups } } },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  define: {
    __APP_COMMIT__: JSON.stringify(currentCommit()),
  },
}))
