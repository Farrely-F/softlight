// Optional production server: serves dist/ and the platform AI proxy.
// Static-only hosting still works without it; platform AI is then simply unavailable.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleAiRequest } from './ai-proxy.mjs'

const root = resolve(fileURLToPath(new URL('../dist', import.meta.url)))
const port = Number(process.env.PORT) || 8787
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json',
}

async function handle(req, res) {
  if (await handleAiRequest(req, res)) return
  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  } catch {
    res.statusCode = 400
    res.end()
    return
  }
  if (pathname.includes('\0')) {
    res.statusCode = 400
    res.end()
    return
  }
  let file = join(root, normalize(pathname))
  if (file !== root && !file.startsWith(root + sep)) {
    res.statusCode = 403
    res.end()
    return
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html')
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  const stream = createReadStream(file)
  stream.on('error', () => res.destroy())
  stream.pipe(res)
}

createServer((req, res) => {
  // Never let one bad request take the process down.
  handle(req, res).catch(() => {
    if (!res.headersSent) res.statusCode = 500
    res.end()
  })
}).listen(port, () => {
  console.log(`Softlight on http://localhost:${port}`)
})
