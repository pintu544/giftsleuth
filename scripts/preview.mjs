import { createServer } from 'node:http';
import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { handler as generate } from '../netlify/functions/generate.mjs';
import { handler as track } from '../netlify/functions/track.mjs';
import { handler as stats } from '../netlify/functions/stats.mjs';

const root = resolve('out');
const port = Number(process.env.PORT || 3000);
const routes = new Map(Object.entries({ '/api/generate': generate, '/api/track': track, '/api/stats': stats }));
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon',
};

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' https://app.merryshipmas.com; connect-src 'self' https://app.merryshipmas.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const handler = routes.get(pathname);
    if (handler) {
      let body = '';
      for await (const chunk of request.setEncoding('utf8')) {
        body += chunk;
        if (Buffer.byteLength(body) > 8192) {
          response.writeHead(413).end();
          return;
        }
      }
      const result = await handler({
        httpMethod: request.method,
        headers: { ...request.headers, 'x-nf-client-connection-ip': (request.headers['x-forwarded-for']?.split(',')[0].trim() || request.socket.remoteAddress) },
        body,
      });
      response.writeHead(result.statusCode, result.headers).end(result.body);
      return;
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    const info = path.startsWith(root + sep) ? await stat(path).catch(() => null) : null;
    if (!info?.isFile()) {
      response.writeHead(404).end('Page not found');
      return;
    }
    response.setHeader('Content-Type', contentTypes[extname(path)] ?? 'application/octet-stream');
    response.setHeader('Content-Length', info.size);
    if (request.method === 'HEAD') response.end();
    else createReadStream(path).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(400).end('Bad request');
  }
});

if (!(await stat(resolve(root, 'index.html')).catch(() => null))?.isFile()) {
  console.error('Run npm run build before starting the preview.');
  process.exitCode = 1;
} else {
  server.listen(port, '0.0.0.0', () => console.log(`GiftSleuth listening on port ${port}`));
}
