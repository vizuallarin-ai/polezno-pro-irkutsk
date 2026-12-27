import styles from "./navigator-icon-links.module.css";

/** Local, unmodified provider favicon assets. Links never embed a map or request a provider before click. */
export function NavigatorIconLinks({yandex,gis,label,className,routeStop=false,activeStop=false}: {
  yandex:string|null; gis:string|null; label:string; className?:string; routeStop?:boolean; activeStop?:boolean;
}) {
  if(!yandex&&!gis)return null;
  return <div className={[styles.group,className].filter(Boolean).join(" ")} role="group" aria-label={`На карте: ${label}`}>
    {yandex&&<a data-navigator-yandex data-route-stop-map={routeStop||undefined} data-r1-active-stop-map={activeStop||undefined}
      className={`sh-button sh-button--secondary ${styles.link}`} href={yandex} target="_blank" rel="noopener noreferrer"
      aria-label={`Яндекс.Карты: ${label} (новая вкладка)`} title={`Яндекс.Карты: ${label}`}>
      {/* Exact provider favicon, not a proxied or dynamically loaded asset. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/provider-assets/yandex-maps-icon.svg" width="26" height="26" alt="" aria-hidden="true"/>
    </a>}
    {gis&&<a data-navigator-gis className={`sh-button sh-button--secondary ${styles.link}`} href={gis} target="_blank" rel="noopener noreferrer"
      aria-label={`2ГИС: ${label} (новая вкладка)`} title={`2ГИС: ${label}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/provider-assets/2gis-icon.png" width="26" height="26" alt="" aria-hidden="true"/>
    </a>}
  </div>;
}
