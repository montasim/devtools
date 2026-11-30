// Minimal static file server for previewing the prototype: node prototype/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] || process.env.PORT || 4321);
const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
};

createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // Home: redirect so relative links on the landing page resolve from /json/
    if (path === '/') return res.writeHead(302, { location: '/json/home.html' }).end();
    // Share links: /<shortcode> (and the older /s/<shortcode>) → the read-only shared page,
    // which reads the code from the URL. Short codes are 4–12 letters/digits with no dot or slash.
    if (/^\/(s\/)?[A-Za-z0-9]{4,12}\/?$/.test(path)) path = '/json/shared.html';
    // Colorful variant: /c/<shortcode> → its own shared page
    if (/^\/c\/[A-Za-z0-9]{4,12}\/?$/.test(path)) path = '/json-color/shared.html';
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) return res.writeHead(403).end();
    try {
        const body = await readFile(file);
        res.writeHead(200, {
            'content-type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8`,
            'cache-control': 'no-store',
        });
        res.end(body);
    } catch {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
}).listen(port, () => console.log(`Prototype at http://localhost:${port}`));
