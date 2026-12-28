// Traveler only. Canonical /my has no trailing slash, so SW scope is /my
// (URL-prefix semantics). The fetch and message allowlists below are exact.
const CACHE_PREFIX = "irkportal:traveler-shell:";
const CACHE_NAME = CACHE_PREFIX + "v1";
const OFFLINE = "/my/offline.html";
const ORIGIN = self.location.origin;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    // One public static asset, no live document, API or mutable user data.
    const response = await fetch(OFFLINE, {
      cache: "reload", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer"
    });
    if (!response.ok || response.redirected ||
        response.url !== new URL(OFFLINE, ORIGIN).href ||
        !response.headers.get("content-type")?.includes("text/html")) {
      throw new Error("Traveler offline asset unavailable");
    }
    const cache = await caches.open(CACHE_NAME);
    await cache.put(OFFLINE, response);
  })());
  // Updates wait until the user explicitly chooses to activate.
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (!await cache.match(OFFLINE)) throw new Error("Traveler shell not ready");
    await Promise.all((await caches.keys())
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function exactTravelerUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === ORIGIN && url.pathname === "/my" && !url.search;
  } catch { return false; }
}

// Only the new known native archive is allowed, and only its public filters.
function travelerDocumentUrl(value) {
  if (exactTravelerUrl(value)) return true;
  try {
    const url = new URL(value);
    if (url.origin !== ORIGIN) return false;
    const cityDetail=/^\/my\/(places|routes)\/([^/]+)$/.exec(url.pathname);
    if(cityDetail){
      const slug=decodeURIComponent(cityDetail[2]);
      return !url.search && !!slug.trim() && !/[/#?\\\u0000-\u001f\u007f]/u.test(slug) && slug!=="." && slug!=="..";
    }
    if (url.pathname === "/my/places" || url.pathname === "/my/routes") {
      const pairs=[...url.searchParams];
      return pairs.length===0 || pairs.length===1 && pairs[0][0]==="page" && /^[1-9]\d{0,8}$/.test(pairs[0][1]);
    }
    if (/^\/my\/(articles|events|photos)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname)) return !url.search;
    if(url.pathname==="/my/press")return !url.search;
    if(url.pathname==="/my/photos"){
      const pairs=[...url.searchParams];return pairs.length===0||pairs.length===1&&pairs[0][0]==="publishedDay"&&/^\d{4}-\d{2}-\d{2}$/.test(pairs[0][1]);
    }
    if (url.pathname !== "/my/updates") return false;
    const seen = new Set();
    for (const [key, val] of url.searchParams) {
      if (seen.has(key)) return false;
      seen.add(key);
      if (key === "type" && /^(all|events|routes|articles|photos|press|announcements)$/.test(val)) continue;
      if (key === "topic" && /^(all|baikal|history|passport|project|culture|excursions)$/.test(val)) continue;
      if (key === "view" && val === "announced") continue;
      if (key === "cursor" && /^[A-Za-z0-9_-]{1,512}$/.test(val)) continue;
      return false;
    }
    return true;
  } catch { return false; }
}

self.addEventListener("message", event => {
  if (event.data?.kind !== "traveler-activate-update" ||
      event.source?.type !== "window" || !exactTravelerUrl(event.source.url)) return;
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate" ||
      request.destination !== "document" || !travelerDocumentUrl(request.url) ||
      request.headers.has("RSC") || request.headers.has("Next-Router-Prefetch") ||
      request.headers.has("Next-Router-State-Tree")) return;
  event.respondWith((async () => {
    try {
      // Always use the network. Never store its HTML, even if it succeeds.
      return await fetch(request, { cache: "no-store" });
    } catch {
      let offline;
      try { offline = await (await caches.open(CACHE_NAME)).match(OFFLINE); } catch { /* CacheStorage may be unavailable. */ }
      return offline || new Response("Нет связи. Проверьте интернет и обновите страницу.", {
        status: 503,
        headers: {"Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store"}
      });
    }
  })());
});
