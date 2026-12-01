// STARLIGHT SALVAGE — a tiny static server for local play-testing.
//
// Serves game/ on http://localhost:8080 so the game can be played in a
// desktop browser exactly as the grader will serve it: static files only,
// no build step, no network. Run with `node serve.ts` from this directory.

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameDir = resolve(here, 'game');
const port = 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname);
  const rel = normalize(urlPath).replace(/^[/\\]+/, '');
  const file = join(gameDir, rel === '' ? 'index.html' : rel);
  // Never serve anything outside game/.
  if (!file.startsWith(gameDir + sep) && file !== gameDir) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
    // No caching: a play-test re-run must see the file on disk, not a
    // stale module from an earlier run.
    'Cache-Control': 'no-store',
  });
  res.end(readFileSync(file));
});

server.listen(port, () => {
  console.log(`STARLIGHT SALVAGE at http://localhost:${port}/`);
});
