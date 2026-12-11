import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Starts waking the API from the first bytes of the page, before the app's JavaScript has
 * downloaded: a preconnect for the TLS handshake and a health request. A sleeping free-tier
 * server then gets its wake-up call a second or two earlier.
 */
function wakeApiEarly(apiUrl) {
  return {
    name: 'wake-api-early',
    transformIndexHtml() {
      if (!/^https?:\/\//.test(apiUrl)) return []
      const origin = new URL(apiUrl).origin
      return [
        { tag: 'link', attrs: { rel: 'preconnect', href: origin, crossorigin: '' }, injectTo: 'head-prepend' },
        {
          tag: 'script',
          children: `fetch(${JSON.stringify(`${apiUrl.replace(/\/$/, '')}/health`)},{cache:'no-store'}).catch(function(){})`,
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), wakeApiEarly(env.VITE_API_URL || '')],
    // three.js lives in its own lazily-loaded chunk (~135 kB gzip); don't warn about it.
    build: { chunkSizeWarningLimit: 600 },
    server: {
      proxy: {
        // Dev: browser calls same origin `/api/*` → forwarded to FastAPI (avoids CORS; set VITE_API_URL in prod)
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
