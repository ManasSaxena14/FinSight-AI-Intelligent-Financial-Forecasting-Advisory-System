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
          children: `fetch(${JSON.stringify(`${apiUrl.replace(/\/$/, '')}/health`)},{cache:'no-store',priority:'high'}).catch(function(){})`,
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

/**
 * Most visitors arrive on the welcome page, which is a lazily loaded route. Preloading its
 * chunk (and the chunks it imports) lets the browser fetch it alongside the entry script
 * instead of after it.
 */
function preloadWelcomePage() {
  return {
    name: 'preload-welcome-page',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      const bundle = ctx.bundle || {}
      const landing = Object.values(bundle).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/pages/Landing.jsx'))
      if (!landing) return []
      // Skip the entry and the chunks Vite already preloads for it.
      const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry)
      const already = new Set(entry ? [entry.fileName, ...entry.imports] : [])
      const files = [landing.fileName, ...landing.imports].filter((file) => !already.has(file))
      return files.map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: `/${file}` }, injectTo: 'head' }))
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), wakeApiEarly(env.VITE_API_URL || ''), preloadWelcomePage()],
    // three.js lives in its own lazily-loaded chunk (~135 kB gzip); don't warn about it.
    // Source maps let browser tools map errors back to the source (the repository is public).
    build: { chunkSizeWarningLimit: 600, sourcemap: true },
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
