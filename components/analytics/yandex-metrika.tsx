import Script from "next/script";

const YANDEX_METRIKA_ID =
  process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID ?? "109995467";

/**
 * Counter boot is deferred (`lazyOnload`) so it does not compete with LCP.
 * Webvisor is off on first paint — session replay is a known main-thread cost;
 * clickmap / bounce / links stay enabled for product analytics.
 */
const METRIKA_INIT = `
(function(m,e,t,r,i,k,a){
    m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
})(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=${YANDEX_METRIKA_ID}', 'ym');

ym(${YANDEX_METRIKA_ID}, 'init', {ssr:true, webvisor:false, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
if (typeof window.__irkportalFlushMetrikaQueue === 'function') { window.__irkportalFlushMetrikaQueue(); }
`.trim();

/** Яндекс.Метрика — отложенная загрузка после window load. */
export function YandexMetrikaHead() {
  if (!YANDEX_METRIKA_ID) return null;
  return (
    <Script id="yandex-metrika" strategy="lazyOnload">
      {METRIKA_INIT}
    </Script>
  );
}

export function YandexMetrikaNoscript() {
  return (
    <noscript>
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://mc.yandex.ru/watch/${YANDEX_METRIKA_ID}`}
          style={{ position: "absolute", left: "-9999px" }}
          alt=""
        />
      </div>
    </noscript>
  );
}
