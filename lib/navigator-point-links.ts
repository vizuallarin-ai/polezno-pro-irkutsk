import { landmarkMapHref } from "@/lib/route-geometry/landmark-scheme";
import type { RoutePoint } from "@/lib/data/routes";

/** A verified point wins; a supplied, verified physical address can be searched without an API key. */
export function navigatorPointLinks({coordinates,address,title}: { coordinates?: RoutePoint["coordinates"]; address?:string; title?:string }) {
  const yandexPoint=coordinates?landmarkMapHref({coordinates}):null;
  if(yandexPoint&&coordinates) {
    return {yandex:yandexPoint,gis:`https://2gis.ru/geo/${coordinates.lng},${coordinates.lat}`};
  }
  const physicalAddress=address?.trim();
  if(!physicalAddress) return {yandex:null,gis:null};
  const organization=title?.trim();
  const query=encodeURIComponent(organization?`${organization}, ${physicalAddress}`:physicalAddress);
  return {yandex:`https://yandex.ru/maps/?text=${query}`,gis:`https://2gis.ru/irkutsk/search/${query}`};
}
