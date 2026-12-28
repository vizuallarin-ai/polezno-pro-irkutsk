import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const read=(p)=>readFileSync(join(root,p),"utf8");
const sources=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
 const path=join(dir,entry.name);
 return entry.isDirectory()?sources(path):/\.(?:tsx|ts|jsx|js|mjs)$/.test(entry.name)?[path]:[];
});

test("public routes and shared controls no longer render decorative diagonal/external-link arrows",()=>{
 const files=["app/(site)","app/(traveler)","components"].flatMap(dir=>sources(join(root,dir)));
 const forbidden=/<(?:ArrowUpRight|ExternalLink|MoveUpRight|ArrowUpRightSquare|SquareArrowOutUpRight)\b|[\u2197\u21d7\u2b08\u2b00]|&#(?:8599|x2197);/u;
 const found=files.filter(file=>forbidden.test(readFileSync(file,"utf8"))).map(file=>relative(root,file));
 assert.deepEqual(found,[]);
});

test("external destinations retain targets, security and screen reader information",()=>{
 const cases=[
 ["components/places/place-detail.tsx",/href=\{\x60https:\/\/yandex\.ru\/maps\/\?pt=\$\{lng\},\$\{lat\}&z=17&l=map\x60\}/u],
 ["components/places/place-detail.tsx",/href=\{website\} target="_blank" rel="noopener noreferrer"/u],
 ["components/places/place-detail.tsx",/href=\{place\.editorialNoteSource\} target="_blank" rel="noopener noreferrer"/u],
 ["app/(site)/events/[slug]/page.tsx",/href=\{ticketUrl\} target="_blank" rel="noopener noreferrer"/u],
 ["app/(site)/souvenirs/[slug]/page.tsx",/href=\{product\.externalLink\}\s+target="_blank"\s+rel="noopener noreferrer"/u],
 ["components/ar-postcards/postcard-effect-player.tsx",/href=\{postcard\.effectUrl\}\s+target="_blank"\s+rel="noopener noreferrer"/u],
 ["components/passport/passport-partner-card.tsx",/<NavigatorIconLinks yandex=\{directions\.yandex\} gis=\{directions\.gis\} label=\{p\.name\}/u],
 ["components/visual/navigator-icon-links.tsx",/href=\{yandex\} target="_blank" rel="noopener noreferrer"\s+aria-label=/u],
 ["components/visual/navigator-icon-links.tsx",/href=\{gis\} target="_blank" rel="noopener noreferrer"\s+aria-label=/u],
 ["components/layout/header.tsx",/href=\{link\.href\}\s+target="_blank"\s+rel="noopener noreferrer"/u],
 ["components/layout/header.tsx",/\{label\}<span className="sr-only">, [^<]+<\/span>/u],
 ["components/passport/passport-media.tsx",/href=\{item\.url\} target="_blank" rel="noopener noreferrer"/u],
 ["components/passport/passport-media.tsx",/<span className="sr-only"> \u043d\u0430 \u0432\u043d\u0435\u0448\u043d\u0435\u043c \u0441\u0430\u0439\u0442\u0435<\/span>/u],
 ["components/visual/editorial-card.tsx",/if\(external\)return <a href=\{href\} target="_blank" rel="noopener noreferrer"[^>]+aria-label=\{ariaLabel\}>\{children\}<\/a>/u],
 ];
 for(const [path,pattern] of cases)assert.match(read(path),pattern,path);
 // Text actions no longer append decorative arrows; functional menu chevrons remain.
 assert.doesNotMatch(read("components/visual/editorial-card.tsx"),/<ArrowRight\b/u);
 assert.match(read("components/layout/header.tsx"),/<ChevronDown\b/u);
 assert.match(read("components/ar-postcards/postcard-effect-player.tsx"),/<Play\b/u);
});
