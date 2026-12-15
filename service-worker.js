/* Media Player PRO - Service Worker
   Estratégia Network First para atualizar a interface sem exigir reinstalação.
   O escopo e os caminhos são relativos, funcionando em subpastas do GitHub Pages.
*/
const CACHE_NAME = "media-player-pro-shell-v2";
const BASE_URL = self.registration.scope;
const APP_SHELL = [
    BASE_URL,
    BASE_URL + "index.html",
    BASE_URL + "manifest.webmanifest",
    BASE_URL + "icons/icon-192.png",
    BASE_URL + "icons/icon-512.png",
    BASE_URL + "icons/icon-512-maskable.png"
];

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(APP_SHELL);
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.map(key => {
            if (key.startsWith("media-player-pro-") && key !== CACHE_NAME) {
                return caches.delete(key);
            }
        }));
        await self.clients.claim();
    })());
});

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (request.headers.has("range")) return;

    // Navegação: tenta a versão publicada e usa a cópia local se estiver offline.
    if (request.mode === "navigate") {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                const response = await fetch(request);
                if (response && response.ok) {
                    cache.put(BASE_URL + "index.html", response.clone());
                }
                return response;
            } catch (error) {
                return (await cache.match(request)) ||
                       (await cache.match(BASE_URL + "index.html")) ||
                       new Response("Você está offline. Abra o app novamente quando houver conexão.", {
                           status: 503,
                           headers: {"Content-Type": "text/plain; charset=utf-8"}
                       });
            }
        })());
        return;
    }

    // Recursos do próprio app: rede primeiro, cache como alternativa.
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            const response = await fetch(request);
            if (response && response.ok) {
                cache.put(request, response.clone());
            }
            return response;
        } catch (error) {
            const cached = await cache.match(request);
            if (cached) return cached;
            throw error;
        }
    })());
});
