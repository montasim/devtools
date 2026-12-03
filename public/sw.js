// The service worker: makes the app installable and keeps visited pages working offline.
// Pages: network first, the cached copy when offline. Built files (/assets/, hashed): cache first.
// Fonts: cached copy, refreshed in the background. The API and server calls are never cached.
const VERSION = 'v1';
const PAGES = `devtools-pages-${VERSION}`;
const ASSETS = `devtools-assets-${VERSION}`;
const KEEP_ASSETS = 300;
const SHELL = [
    '/',
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icon-192.png',
    '/icon-512.png',
    '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(PAGES)
            .then((cache) => cache.addAll(SHELL))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((k) => k.startsWith('devtools-') && k !== PAGES && k !== ASSETS)
                        .map((k) => caches.delete(k)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

/** Keep the assets cache from growing forever across deploys: drop the oldest entries. */
async function trim(cache) {
    const keys = await cache.keys();
    await Promise.all(
        keys.slice(0, Math.max(0, keys.length - KEEP_ASSETS)).map((k) => cache.delete(k)),
    );
}

async function networkFirstPage(request) {
    const cache = await caches.open(PAGES);
    try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') cache.put(request, response.clone());
        return response;
    } catch {
        // Offline: this page as last seen, else the home page (the app then routes in the browser)
        return (
            (await cache.match(request, { ignoreSearch: true })) ??
            (await cache.match('/')) ??
            Response.error()
        );
    }
}

async function cacheFirst(request) {
    const cache = await caches.open(ASSETS);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok) {
        await cache.put(request, response.clone());
        void trim(cache);
    }
    return response;
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(ASSETS);
    const hit = await cache.match(request);
    const fresh = fetch(request)
        .then((response) => {
            if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
            return response;
        })
        .catch(() => hit);
    return hit ?? fresh;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);

    if (url.origin === self.location.origin) {
        // Live answers: the REST API, MCP, server functions, webhooks
        if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_serverFn')) return;
        if (request.mode === 'navigate') return event.respondWith(networkFirstPage(request));
        if (url.pathname.startsWith('/assets/')) return event.respondWith(cacheFirst(request));
        if (SHELL.includes(url.pathname)) return event.respondWith(staleWhileRevalidate(request));
        return;
    }
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')
        event.respondWith(staleWhileRevalidate(request));
});
