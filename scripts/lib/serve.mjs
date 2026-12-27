// A tiny static server for a production build in dist/, on a free port.
// Paths without a file extension get index.html, so deep links such as
// /opt-out?show=in-stock load the app the way a real host would.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
};

export async function startServer(root) {
  const base = normalize(root);
  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    const wantsFile = extname(path) !== '';
    const file = normalize(join(base, wantsFile ? path : 'index.html'));
    if (!file.startsWith(base)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      // No keep-alive: with sockets left open by pages the scripts had already
      // closed, Chromium now and then held the next page's request back for
      // 30 s or more.
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', connection: 'close' }).end(body);
    } catch {
      res.writeHead(404, { connection: 'close' }).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}
