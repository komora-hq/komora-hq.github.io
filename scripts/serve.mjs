// Serves dist/ the way GitHub Pages does: files as they are, and 404.html for anything else.
//   node scripts/serve.mjs [port]
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const port = Number(process.argv[2] ?? 4173)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
}

function file(path) {
  try {
    const stats = statSync(path)
    return stats.isDirectory() ? file(join(path, 'index.html')) : path
  } catch {
    return null
  }
}

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname))
  const found = file(join(root, path))
  const served = found ?? join(root, '404.html')
  response.writeHead(found ? 200 : 404, { 'Content-Type': types[extname(served)] ?? 'application/octet-stream' })
  createReadStream(served).pipe(response)
}).listen(port, () => console.log(`http://localhost:${port}`))
