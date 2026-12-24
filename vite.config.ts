import { defineConfig, loadEnv } from 'vite'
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

// Only the official site and its tested preview share the public client config.
// Other deployments supply their own VITE_ settings or run entirely locally.
function useHostedCloud(mode: string) {
  // Runtime checks are too late to keep a misconfigured key out of the bundle.
  const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_')
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (key && !/^sb_publishable_[\w-]+$/.test(key)) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key.')
  }
  const { VERCEL_PROJECT_ID, VERCEL_ENV, VERCEL_GIT_COMMIT_REF } = process.env
  return VERCEL_PROJECT_ID === 'prj_r8T4HsfKmDtX9wCEPJCYNnj250TY' && (
    (VERCEL_ENV === 'production' && VERCEL_GIT_COMMIT_REF === 'master') ||
    (VERCEL_ENV === 'preview' && VERCEL_GIT_COMMIT_REF === 'feature/cloud-saves')
  )
}

// Keep the frequently changing game entry separate from stable downloads.
// The browser-test build has its own grouping for shared fixture imports.
const groups = [
  { name: 'cloud-auth', test: /[\\/]node_modules[\\/]@supabase[\\/]/, priority: 10 },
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
    ...(useHostedCloud(mode) ? {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://itszjhaymobrfskpwdao.supabase.co'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_t7ihM1W9PN-lkFoljDRGfw_WJgH_9SJ'),
      'import.meta.env.VITE_SUPABASE_EMAIL_OTP': JSON.stringify('true'),
    } : {}),
  },
}))
