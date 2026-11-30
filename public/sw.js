const CACHE = "arxion-shell-v1";
const PRECACHE = ["/", "/saved", "/offline", "/glossary", "/privacy", "/terms", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        PRECACHE.map(async (path) => {
          try {
            const response = await fetch(path);
            if (response.ok) await cache.put(path, response);
          } catch {
            // A missing page should not block installation.
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("arxion-shell-") && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const offline = await cache.match("/offline");
      if (offline) return offline;
    }
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/video/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      })(),
    );
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag !== "arxion-digest") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open("arxion-prefs");
      const stored = await cache.match("/__arxion_prefs");
      const prefs = stored ? await stored.json() : null;
      if (!prefs?.notifications) return;
      const hour = new Date().getHours();
      if (typeof prefs.hour === "number" && Math.abs(hour - prefs.hour) > 1 && hour !== prefs.hour) return;
      await self.registration.showNotification("Arxion", {
        body: "Today’s research digest is ready.",
        icon: "/icons/icon-192.png",
        data: { path: "/digest" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path || "/digest";
  event.waitUntil(self.clients.openWindow(path));
});
