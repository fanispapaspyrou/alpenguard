import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { resolve } from 'node:path'

/**
 * In development, serve the Vercel functions in api/ from the Vite server, so `npm run dev` runs the whole app.
 * Each file exports web-standard handlers (GET(request) → Response), the same signature Vercel calls in production.
 */
function apiInDev(): Plugin {
  return {
    name: 'alpenguard-api-in-dev',
    configureServer(server) {
      // Server-only secrets such as ANTHROPIC_API_KEY come from .env, as on Vercel. They are never exposed to the page.
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const [k, v] of Object.entries(env)) if (process.env[k] === undefined) process.env[k] = v
      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const name = url.pathname.replace(/^\/+|\/+$/g, '')
        if (!/^[a-z-]+$/.test(name)) return next()
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`)
          const handler = mod[req.method ?? 'GET']
          if (typeof handler !== 'function') { res.statusCode = 405; return res.end() }
          const request = new Request(new URL(`/api/${name}${url.search}`, 'http://localhost'), {
            method: req.method,
            headers: Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])) as [string, string][],
          })
          const response: Response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (e) {
          server.config.logger.error(`[api/${name}] ${(e as Error).stack ?? e}`)
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'API error in development' }))
        }
      })
    },
  }
}

// https://vite.dev/config/
// Two pages: the landing page at / and the route planner at /app/.
export default defineConfig({
  plugins: [react(), apiInDev()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
    },
  },
})
