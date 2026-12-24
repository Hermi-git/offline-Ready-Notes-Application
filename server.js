// Small static file server for local development. Service workers only run on
// localhost or HTTPS, so opening index.html as a file:// URL is not enough.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function sendText(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

const server = createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(request.url.split('?')[0]);
  } catch {
    return sendText(response, 400, 'Bad request');
  }

  const filePath = join(ROOT, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
  const type = MIME_TYPES[extname(filePath)];
  const isHidden = filePath.slice(ROOT.length).split(sep).some((part) => part.startsWith('.'));

  // Only serve known file types from inside the project folder.
  if (!filePath.startsWith(ROOT) || isHidden || !type) {
    return sendText(response, 404, 'Not found');
  }

  try {
    const content = await readFile(filePath);
    // no-cache makes the browser check for changes, so edits show on refresh.
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    response.end(content);
  } catch {
    sendText(response, 404, 'Not found');
  }
});

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${PORT} is already being used by another program.`);
  console.error(`The app may already be running: try http://localhost:${PORT}`);
  console.error('If not, stop the other program with Ctrl+C in its terminal, then try again.');
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Offline Notes is running at http://localhost:${PORT}`);
});
