import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (process.env.VERCEL_ENV === 'production') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    let url
    try {
      url = new URL(env.VITE_API_BASE_URL)
    } catch {
      throw new Error('Set the production VITE_API_BASE_URL to the approved HTTPS backend /api/v1 URL.')
    }
    if (url.protocol !== 'https:' || !url.hostname.includes('.') ||
        /(^|\.)(localhost|local)$/.test(url.hostname) || /^\d/.test(url.hostname) && /^\d+(\.\d+)+$/.test(url.hostname) ||
        !/^\/api\/v1\/?$/.test(url.pathname) || url.username || url.password || url.search || url.hash) {
      throw new Error('Production VITE_API_BASE_URL requires an HTTPS service hostname and /api/v1 path.')
    }
    if (env.VITE_PREDICTION_MOCK !== 'false') {
      throw new Error('Set VITE_PREDICTION_MOCK=false for production.')
    }
  }
  return { plugins: [react(), tailwindcss()] }
})
