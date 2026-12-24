// Private shell only. No CacheStorage, no IndexedDB, no fetch handler, no replay,
// no broad scope, no real push subscription. The browser uses network directly.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
