// Compatibility predecessor / retirement for the traveler PWA only.
// No page registers this worker on the compatibility version. A previously
// installed /my worker may fetch this URL when returning from a later release.
const TRAVELER_CACHE_PREFIX = "irkportal:traveler-shell:";
function exactTravelerScope() {
  return self.registration.scope === new URL("/my", self.location.origin).href;
}
self.addEventListener("install", event => {
  event.waitUntil(exactTravelerScope() ? self.skipWaiting() : Promise.reject(new Error("Unexpected traveler worker scope")));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    if (!exactTravelerScope()) throw Error("Unexpected traveler worker scope");
    // The prior worker stored only a neutral offline page. Even if the browser
    // blocks CacheStorage, retire the worker; never touch other client data.
    try {
      const names = await caches.keys();
      await Promise.allSettled(names.filter(name => name.startsWith(TRAVELER_CACHE_PREFIX)).map(name => caches.delete(name)));
    } catch { /* A storage denial cannot justify deleting anything else. */ }
    await self.registration.unregister();
  })());
});
// Deliberately no fetch/message/push handlers, no client claiming, reload,
// navigation, storage clearing, other registration discovery or networking.
