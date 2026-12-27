import type { Route, RoutePoint } from "@/lib/data/routes";
import { formatRussianText } from "@/lib/typography/russian";

/** Only exact source-approved stop associations for the initial route pilot.
 * IDs observed on live R1 on 27.12.2026, titles and addresses from original 25.12 author document.
 * Deliberately fail closed on missing, duplicate, renamed or relocated records; no proximity inference.
 */
export const R1_PASSPORT_ROUTE={id:"2",slug:"sekrety-karla-marksa-chast-1"} as const;
export const isR1PassportRoute=(route:Pick<Route,"id"|"slug">)=>route.id===R1_PASSPORT_ROUTE.id&&route.slug===R1_PASSPORT_ROUTE.slug;
const sourceStops=[
 {pointId:"6b2e334454dca2abc31bfbd7",pointTitle:"Дом-музей Волконских",name:"Дом Волконских",stamp:"Печать Дома Волконских",address:"Иркутск, пер. Волконского, 10",lat:52.2876492,lng:104.3048253},
 {pointId:"6b2e334454dca2abc31bfbd9",pointTitle:"Дом-музей Трубецких",name:"Дом Трубецких",stamp:"Печать Дома Трубецких",address:"Иркутск, ул. Дзержинского, 64",lat:52.2889011,lng:104.3019807},
] as const;
export type RoutePassportStamp = {partnerId:string; partnerName:string; stampConditions:string};
type PublicPartner = {id:string;name:string;status:string;address:string;stampConditions:string};
const canonical=(s:string)=>s.trim().replace(/\s+/gu," ");
export function attachR1PassportStamps(route: Route, partners: readonly PublicPartner[]):Route {
  if(!isR1PassportRoute(route))return route;
  const points=route.points.map((input):RoutePoint=>{
    // Never preserve a previous decoration after catalogue withdrawal or changed conditions.
    const point={...input};
    delete point.passportStamp;
    const source=sourceStops.find(s=>s.pointId===point.id&&s.pointTitle===canonical(point.title)&&s.lat===point.coordinates?.lat&&s.lng===point.coordinates?.lng);
    if(!source||route.points.filter(p=>p.id===point.id).length!==1)return point;
    const matches=partners.filter(p=>p.status==="published"&&canonical(p.name)===source.name&&canonical(p.address)===source.address);
    if(matches.length!==1)return point;
    const partner=matches[0];
    // The first line is the named, published seal (not an availability claim).
    // Remaining lines may explain hours or restrictions; unknown/removed seals do not get a marker.
    const stampName=canonical(partner.stampConditions.split(/\r?\n/u)[0]??"").replace(/\.$/u,"");
    if(!/^\d+$/.test(partner.id)||stampName!==source.stamp)return point;
    return {...point,passportStamp:{partnerId:partner.id,partnerName:partner.name,stampConditions:partner.stampConditions}};
  });
  return {...route,points};
}
export function passportStampHref(stamp:RoutePassportStamp):string {
  return `/passport#stamp-${encodeURIComponent(stamp.partnerId)}`;
}

/** Backlink only if the same exact association is present on a real public route. */
export function routePassportBacklinks(route:Route,partners:readonly PublicPartner[]):Map<string,string> {
  const matched=attachR1PassportStamps(route,partners);
  const backlinks=new Map<string,string>();
  if(!isR1PassportRoute(matched))return backlinks;
  for(const point of matched.points)if(point.passportStamp) {
    backlinks.set(point.passportStamp.partnerId,`/map/${matched.slug}#point-${encodeURIComponent(point.id)}`);
  }
  return backlinks;
}

/** Presentation only: one source-approved logistics sentence predates the published seal.
 * Keep editorial author body and underlying whatToNotice unchanged. The stamp panel
 * provides the current name and still-pending collection conditions. */
export function routePointLogistics(point:Pick<RoutePoint,"whatToNotice"|"passportStamp">):string {
  const notice=point.whatToNotice;
  if(!point.passportStamp)return notice;
  const sourceSentence="Печать планируется; наличие и условия уточняйте отдельно.";
  // The actual public route DTO already applies Russian typography (including NBSP).
  // Only the exact source sentence or its deterministic display variant may be omitted.
  const stale=[sourceSentence,formatRussianText(sourceSentence)].find(sentence=>notice.includes(sentence));
  if(!stale)return notice;
  const index=notice.indexOf(stale);
  const before=notice.slice(0,index),after=notice.slice(index+stale.length);
  // Only a standalone exact sentence, not a quoted phrase or a fragment of other advice.
  if(before&&!/(?:[.!?][ \t\u00a0\u202f]+|\r?\n[ \t\u00a0\u202f]*)$/u.test(before))return notice;
  if(after&&!/^\s/u.test(after))return notice;
  if(!after.trim())return before.trimEnd();
  if(!before.trim())return after.trimStart();
  return before+after.replace(/^[ \t\u00a0\u202f]+/u,"");
}
/** Presentation only: reconcile the exact former planning notice with proven catalogue marks. */
export function routePassportIntro(route: Pick<Route,"id"|"slug"|"points"|"fullDescription">): string {
  const intro=route.fullDescription;
  if(!isR1PassportRoute(route))return intro;
  const marks=sourceStops.filter(source=>route.points.some(point=>point.id===source.pointId&&point.passportStamp));
  if(!marks.length)return intro;
  const sourceSentence="Две музейные печати планируются, получение ещё не подтверждено.";
  const stale=[sourceSentence,formatRussianText(sourceSentence)].find(sentence=>intro.includes(sentence));
  if(!stale)return intro;
  const index=intro.indexOf(stale), before=intro.slice(0,index), after=intro.slice(index+stale.length);
  if(after.includes(stale))return intro;
  if(before&&!/(?:[.!?][ \t\u00a0\u202f]+|\r?\n[ \t\u00a0\u202f]*)$/u.test(before))return intro;
  if(after&&!/^\s/u.test(after))return intro;
  const current=marks.length===2
    ?"Две музейные печати отмечены в каталоге; условия получения уточняйте перед посещением."
    :"Печать на музейной остановке отмечена в каталоге; условия получения уточняйте перед посещением.";
  return before+(stale===sourceSentence?current:formatRussianText(current))+after;
}
