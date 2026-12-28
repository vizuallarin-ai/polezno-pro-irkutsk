import test from "node:test";
import assert from "node:assert/strict";
import {buildTopNavigationEntries, isCompactNavLinkActive, MY_IRKUTSK_LINK, uniqueNavigationLinks} from "../lib/navigation-presentation";
import {resolveNavigationItems} from "../lib/navigation";

const liveClub="https://boosty.to/polezno_irkutsk"; // owner/root read-only live CMS club row, 59fc source.
const all=()=>resolveNavigationItems([{itemId:"club",visible:true,placement:"opportunities",externalUrl:liveClub,label:""}]);
const flattened=(entries:ReturnType<typeof buildTopNavigationEntries>)=>entries.flatMap(e=>e.kind==="link"?[e.link]:e.group.sections.flatMap(section=>section.items));
test("approved four top entries and three Irkutsk sections retain real distinct destinations",()=>{
 const entries=buildTopNavigationEntries(all());
 assert.deepEqual(entries.map(e=>e.kind==="link"?e.link.label:e.group.label),["Паспорт","Иркутск","Байкал","На память"]);
 const passport=entries[0];assert(passport.kind==="group");
 assert.equal(passport.group.id,"passport");
 assert.deepEqual(passport.group.sections.flatMap(s=>s.items.map(x=>[x.label,x.href])),[["О паспорте","/passport"],["Где поставить печать","/passport#partners"]]);
 assert.equal(all().find(x=>x.id==="passport")?.href,"/passport");
 assert(!all().some(x=>x.id==="passport-partners"));
 const irkutsk=entries[1];assert(irkutsk.kind==="group");
 assert.deepEqual(irkutsk.group.sections.map(s=>s.label),["Куда пойти","Самостоятельно","Жителям и гостям"]);
 assert.deepEqual(irkutsk.group.sections[0].items.map(x=>[x.label,x.href]),[["Экскурсии с гидом","/map?filter=guided"],["Мероприятия","/events"]]);
 assert.deepEqual(irkutsk.group.sections[1].items.map(x=>[x.label,x.href]),[["Готовые маршруты","/map?filter=self-guided"],["Достопримечательности","/places"],["Истории города","/stories"],["Фотоархив","/explore/photos"]]);
 const club=irkutsk.group.sections[2].items.find(x=>x.id==="club");assert.equal(club?.href,liveClub);assert.equal(club?.external,true);
 assert.deepEqual(irkutsk.group.sections[2].items.map(x=>x.label),["Для иркутян","Для гостей города","Клуб отчаянных краеведов"]);
 const entriesFlat=flattened(entries);
 assert.equal(entriesFlat.find(x=>x.id==="baikal")?.href,"/contact?intent=baikal&sourceBlock=baikal#lead-form");
 assert.equal(entriesFlat.some(x=>x.href==="/updates"),false);
 assert.equal(all().find(x=>x.id==="press")?.href,"/press");
 assert.equal(uniqueNavigationLinks(entriesFlat).length,entriesFlat.length);
 assert.equal(entriesFlat.some(x=>x.href==="/my"),false);assert.equal(MY_IRKUTSK_LINK.href,"/my");
});
test("CMS optional visibility, actual club override and legacy rows stay independent of compact placement",()=>{
 const custom="https://boosty.to/polezno_irkutsk/posts/approved";
 const source=resolveNavigationItems([{itemId:"club",visible:true,placement:"keepsakes",externalUrl:custom,label:"Редакционная подпись"},{itemId:"photos",visible:false},{itemId:"business",visible:true}]);
 const flat=flattened(buildTopNavigationEntries(source));
 assert.equal(flat.find(x=>x.id==="club")?.href,custom);assert.equal(flat.find(x=>x.id==="club")?.label,"Клуб отчаянных краеведов");
 assert.equal(source.find(x=>x.id==="club")?.label,"Редакционная подпись");
 assert(!flat.some(x=>x.id==="photos"));assert(!flattened(buildTopNavigationEntries(resolveNavigationItems([{itemId:"articles",visible:false}]))).some(x=>x.id==="articles"));assert(!flattened(buildTopNavigationEntries(resolveNavigationItems([{itemId:"club",visible:false}]))).some(x=>x.id==="club"));
 for(const id of ["about","guides","press","business","contact"]) assert(source.some(x=>x.id===id)); // kept in footer/context read model.
});
test("places native navigation and legacy administrative rows remain consistent",async()=>{
 const {resolveNavigationEditorRows}=await import("../lib/navigation-constants");
 assert.equal(all().find(x=>x.id==="places")?.href,"/places");
 for(const legacy of ["/#home-places","/discover/guest#places"]) {
  const rows=resolveNavigationEditorRows([{href:legacy,visible:false}]);
  assert.equal(rows.filter(row=>row.itemId==="places").length,1);
  assert.equal(rows.find(row=>row.itemId==="places")?.visible,false);
 }
 assert(!flattened(buildTopNavigationEntries(resolveNavigationItems([{itemId:"places",visible:false}]))).some(x=>x.id==="places"));
});
test("map filters and contact intents never all claim current page; anchor is not duplicate active state",()=>{
 const flat=flattened(buildTopNavigationEntries(all()));
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/passport",null,null)).map(x=>x.id),["passport"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/passport/partners/12",null,null)).map(x=>x.id),["passport-partners"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/map","all",null)).map(x=>x.href),[]);
 assert.equal(flat.some(x=>x.href==="/map?filter=all"),false);
 for(const filter of ["guided","self-guided"]) assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/map",filter,null)).map(x=>x.href),["/map?filter="+filter]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/map/route",null,null)),[]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/contact",null,"baikal")).map(x=>x.id),["baikal"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/contact",null,null)),[]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/discover/guest",null,null)).map(x=>x.id),["guest"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/places",null,null)).map(x=>x.id),["places"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/places/karl-marx-street-irkutsk",null,null)).map(x=>x.id),["places"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/explore/photos/street",null,null)).map(x=>x.id),["photos"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/explore/history",null,null)).map(x=>x.id),["articles"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/explore/story",null,null)).map(x=>x.id),["articles"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/stories",null,null)).map(x=>x.id),["articles"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/explore/streets",null,null)).map(x=>x.id),["articles"]);
 assert.deepEqual(flat.filter(x=>isCompactNavLinkActive(x,"/explore",null,null)).map(x=>x.id),[]);
 assert.equal(isCompactNavLinkActive({id:"club",href:liveClub,label:"Club",external:true},"/my",null,null),false);
});
test("city stories entry points at an all-article catalogue while broad explore remains separate",async()=>{
 const {CITY_STORIES_PATH,CITY_STORIES_TITLE}=await import("../lib/city-stories");
 const native=all().find(x=>x.id==="articles");assert.equal(native?.href,"/explore");
 const top=flattened(buildTopNavigationEntries(all())).find(x=>x.id==="articles")!;
 assert.equal(top.href,CITY_STORIES_PATH);assert.equal(top.label,CITY_STORIES_TITLE);
});
test("explore topic typography avoids automatic word hyphenation",async()=>{
 const {readFileSync}=await import("node:fs");
 const css=readFileSync(new URL("../app/design-system/soft-heritage.css",import.meta.url),"utf8");
 const rule=/\.e5-topic-title,\.e5-topic-description\{([^}]+)\}/.exec(css)?.[1];
 assert(rule);assert.match(rule,/hyphens:none/);assert.match(rule,/overflow-wrap:break-word/);
});
