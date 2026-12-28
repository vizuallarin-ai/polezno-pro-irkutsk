import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {test} from "node:test";
import {travelerSection,canSelectTravelerSection} from "../lib/traveler/section-navigation";

const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("app/(traveler)/my/page.tsx"), layout=read("app/(traveler)/layout.tsx"), current=read("components/traveler/traveler-current.tsx"), nav=read("components/traveler/traveler-sections.tsx"), saved=read("components/traveler/guest-saved.tsx"), saveControl=read("components/traveler/save-control.tsx"), css=read("components/traveler/traveler.module.css"), config=read("next.config.ts");

test("guest PWA shell delegates to canonical native current and saved sources and no synthetic activity/auth",()=>{
 assert.match(page,/await getHomeFreshness\(\)/);assert.match(page,/dynamic = "force-dynamic"/);
 assert.match(page,/<TravelerInstall\/>/);assert.equal((page.match(/<TravelerInstall\/>/g)||[]).length,1);
 assert.match(page,/<TravelerSections current=\{<TravelerCurrent freshness=\{freshness\}/);
 assert.match(page,/saved=\{<GuestSaved\/>\}/);
 assert.match(page,/href="\/my\/places"/);assert.match(page,/href="\/my\/routes"/);
 assert.match(page,/robots: \{ index: false, follow: false \}/);
 assert.match(current,/\{ FreshnessCard \} from "@\/components\/home\/home-freshness"/);
 assert.match(current,/<FreshnessCard item=\{item\} dataKey=\{item.key\} siteDisclosure\/>/);
 assert.match(read("components/home/home-freshness.tsx"),/export function FreshnessCard\(/);
 for(const state of ["ready","partial","unavailable"])assert(current.includes('freshness.state === "'+state+'"'));
 assert.match(current,/<form action="\/my" method="get">/);assert.match(current,/href="\/my\/updates"/);
 for(const source of [page,layout,current,nav,saved])assert.doesNotMatch(source,/VisitorAuth|GuestActivity|closedPreview|IRKPORTAL_VISITOR|test_confirmed|test_pending|Notification\.|PushManager|navigator.geolocation/);
 assert.doesNotMatch(page,/fetch\(|localStorage|payment|login/);
});

test("only supported app hashes resolve; normal click uses stable panel and native modified/history behaviour",()=>{
 for(const [hash,expected] of [["","current"],["#current","current"],["#city","city"],["#saved","saved"],["#activity","current"],["#unknown","current"],["#%73aved","current"],["#saved?x=1","current"]])assert.equal(travelerSection(hash),expected);
 const ordinary={button:0,metaKey:false,ctrlKey:false,shiftKey:false,altKey:false,defaultPrevented:false};
 assert.equal(canSelectTravelerSection(ordinary),true);
 for(const key of ["metaKey","ctrlKey","shiftKey","altKey","defaultPrevented"] as const)assert.equal(canSelectTravelerSection({...ordinary,[key]:true}),false);
 for(const button of [1,2])assert.equal(canSelectTravelerSection({...ordinary,button}),false);
 for(const id of ["current","city","saved"])assert(nav.includes('id: "'+id+'"'));
 for(const event of ["hashchange","popstate"])assert(nav.includes(event));
 assert.match(nav,/window.history.pushState\(null/);assert.match(nav,/useSyncExternalStore/);
 assert.match(nav,/hidden=\{active !== null && active !== id\}/);assert.match(nav,/aria-current=\{active === id \? "location"/);
 assert.match(nav,/href=\{"#" \+ id\}/);assert.doesNotMatch(nav,/scrollIntoView|scrollTo|location.href=/);
 assert.match(current,/id="current"/);assert.match(page,/id="city"/);assert.match(saved,/id="saved"/);
 assert.match(css,/sectionPanel\[hidden\]/);assert.match(css,/:has\(\[data-section-panel="saved"\] > :target\)/);
 assert.match(css,/word-break: normal/);assert.match(css,/transition-property: none !important/);
 assert.match(css,/\.currentGrid \{ align-items:stretch/);assert.match(css,/@media \(max-width:680px\) \{ \.currentGrid li > \[data-card-layout="text"\] \{ min-block-size:0/);
 assert.match(css,/\.saveControl \.myAction:hover/);assert.doesNotMatch(css,/activityNav/);
});

test("existing local guest namespace, public anonymous catalog and direct saved link retained",()=>{
 const g=read("lib/traveler/guest.ts"),use=read("components/traveler/use-saved.ts"),api=read("app/api/public/traveler-catalog/route.ts");
 assert.match(g,/GUEST_KEY = "irkportal:guest-saved:v1"/);assert.match(g,/MAX_SAVED = 120/);
 assert.match(use,/fetch\("\/api\/public\/traveler-catalog"/);assert.match(use,/credentials: "omit"/);assert.match(use,/cache: "no-store"/);assert.doesNotMatch(use,/same-origin|preview\./);
 assert.match(saved,/useSaved\(\)/);assert.match(saved,/fetchPublicCatalog\(req.signal\)/);assert.match(saved,/projectSaved\(refs, catalog.items\)/);assert.match(saved,/travelerHref\(item\)/);
 assert.match(saved,/change\(ref, false\)/);assert.match(saved,/clear\(\)/);assert.match(saved,/На другом устройстве он не/);
 assert.match(saveControl,/<a href="\/my#saved" className=/);assert.match(saveControl,/extraAction/);
 assert.match(api,/Cache-Control": "no-store"/);assert.doesNotMatch(api,/export async function POST|req\.user/);
});

test("guest install and offline worker confined to traveler route, canonical owner headers untouched",()=>{
 assert.match(layout,/manifest: "\/my\/manifest.webmanifest"/);assert.match(layout,/url: "\/my\/apple-icon.png"/);
 assert.match(config,/source: "\/owner-control\/:path\*", headers: \[\{ key: "Cache-Control", value: "private, no-store, max-age=0"/);
 assert.match(config,/source: "\/my", headers: \[\{ key: "Cache-Control", value: "private, no-store, max-age=0"/);
 assert.match(config,/source: "\/my\/sw.js", headers: \[\s*\{ key: "Service-Worker-Allowed", value: "\/my"/);
 assert.match(config,/source: "\/my\/manifest.webmanifest"/);assert.match(config,/application\/manifest\+json/);
 assert(!existsSync(new URL("../app/manifest.webmanifest",import.meta.url)));assert(!existsSync(new URL("../app/manifest.ts",import.meta.url)));
 const install=read("components/traveler/traveler-install.tsx"),sw=read("public/my/sw.js");
 assert.match(install,/scope: SW_SCOPE, updateViaCache: "none"/);assert.match(install,/traveler-activate-update/);
 assert.doesNotMatch(install,/PushManager|Notification\.|localStorage|fetch\(/);
 assert.doesNotMatch(sw,/addEventListener\(["'](?:push|notificationclick|sync|periodicsync)["']/);
 assert.match(sw,/cache.put\(OFFLINE, response\)/);assert.match(sw,/credentials: "omit"/);
});
