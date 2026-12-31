const CACHE = "kasir-v5";
const SHELL = ["/", "/manifest.webmanifest", "/icons.svg?v=2", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromNetwork(request, key) {
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(key, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    if (url.pathname === "/") event.respondWith(fromNetwork(request, "/").catch(() => caches.match("/")));
  } else if (
    url.pathname.startsWith("/_next/static/") ||
    SHELL.includes(url.pathname) ||
    SHELL.includes(url.pathname + url.search)
  ) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fromNetwork(request, request)));
  }
});
