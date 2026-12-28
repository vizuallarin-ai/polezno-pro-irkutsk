import {updatesHref,type UpdatesFilter} from "@/lib/home-freshness/feed-policy";
export type UpdatesScope="site"|"traveler";
/** Same bounded filter/cursor codec; only the known native archive prefix differs. */
export function archiveHref(scope:UpdatesScope,filter:UpdatesFilter,cursor?:string){
 return (scope==="traveler"?"/my":"")+updatesHref(filter,cursor);
}
