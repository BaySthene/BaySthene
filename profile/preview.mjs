// Serves the repository on 127.0.0.1 so .preview/index.html can show the cards.
//
//   node profile/render.mjs && node profile/preview.mjs [port]
//   open http://127.0.0.1:4173/.preview/
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? process.env.PORT ?? 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.md': 'text/plain; charset=utf-8' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/.preview/';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(root, '.' + rel);
    // Stay inside the repository and keep data/ and dot-folders other than .preview private.
    const inside = file.startsWith(root + path.sep);
    const relParts = path.relative(root, file).split(path.sep);
    const hidden = relParts.some((p) => p.startsWith('.') && p !== '.preview') || relParts.includes('node_modules') || relParts.join('/').startsWith('profile/data');
    if (!inside || hidden || !(await stat(file)).isFile()) throw Object.assign(new Error('not found'), { code: 'ENOENT' });
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`preview: http://127.0.0.1:${port}/.preview/  (pid ${process.pid})`);
});
