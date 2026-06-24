// Guardian PWA service worker.
// IMPORTANT: never caches page HTML — only static, content-hashed assets.
// Authenticated screens (dashboard, onboarding, login) must always reflect the
// live session, so a cached HTML copy would serve the wrong screen (the classic
// "stuck on the setup page" bug). Bumping the cache name purges old HTML caches.
const CACHE = "guardian-static-v2";
const PRECACHE = ["/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// Focus (or open) the dashboard when a Guardian notification is tapped.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/dashboard";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  // Page navigations: ALWAYS network, NEVER cached. If offline, show a minimal
  // message instead of a stale (and possibly wrong-auth-state) page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            "<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'><body style='font-family:system-ui;padding:2rem;text-align:center'><h1>Offline</h1><p>Guardian needs a connection to load. Please reconnect.</p></body>",
            { headers: { "Content-Type": "text/html" } },
          ),
      ),
    );
    return;
  }

  // Same-origin static assets (Next.js hashed JS/CSS, icons): cache-first.
  // These are content-hashed, so a new deploy = new URL — never stale.
  if (new URL(request.url).origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});
