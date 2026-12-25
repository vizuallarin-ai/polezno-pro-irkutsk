import test from "node:test";
import assert from "node:assert/strict";
import {collectUpdatesStream,updateStreams,updatesKeysetWhere,getUpdatesPage} from "@/lib/home-freshness/updates-server";
import {parseUpdatesFilter,pageMergedUpdates,compareUpdateKey,type UpdateCandidate} from "@/lib/home-freshness/feed-policy";
import {freshArticle,freshEvent} from "@/lib/home-freshness/policy";
const now=new Date("2026-12-25T04:00:00Z"),pub="2026-12-23T04:00:00Z",older="2026-12-22T04:00:00Z";
const all=parseUpdatesFilter(),stream={kind:"articles",clock:"publishedAt"} as const;
function article(id:number,date=pub,announcement?:string):UpdateCandidate{
 return {card:{key:"article:"+id,kind:"article",scope:"irkutsk-baikal",title:"История "+id,canonicalHref:"/explore/article-"+id},publicReady:true,
 publication:{value:date,precision:"instant"},placement:announcement?{announcementAt:announcement}:undefined};
}
test("keyset predicate same timestamp numeric ID and cross-kind tie, never offset",()=>{
 const b={time:Date.parse(pub),key:"article:2"};
 assert.deepEqual(updatesKeysetWhere("publishedAt","article",false,b),{or:[{publishedAt:{less_than:new Date(pub).toISOString()}},
  {and:[{publishedAt:{equals:new Date(pub).toISOString()}},{id:{greater_than:2}}]}]});
 assert.deepEqual(updatesKeysetWhere("firstPublishedAt","route",false,b),{or:[{firstPublishedAt:{less_than:new Date(pub).toISOString()}},{firstPublishedAt:{equals:new Date(pub).toISOString()}}]});
 assert.deepEqual(updatesKeysetWhere("publishedAt","article",false,{time:b.time,key:"press:press-abc"}),{publishedAt:{less_than:new Date(pub).toISOString()}});
 assert.deepEqual(updatesKeysetWhere("startDate","event",true,{time:b.time,key:"event:7"}),{or:[{startDate:{greater_than:new Date(pub).toISOString()}},{and:[{startDate:{equals:new Date(pub).toISOString()}},{id:{greater_than:7}}]}]});
 assert(compareUpdateKey("article:2","article:10")<0);
 const page=pageMergedUpdates([article(10),article(2),article(11)],all,now,{limit:1});
 assert.equal(page.items[0].key,"article:2");assert.equal(pageMergedUpdates([article(10),article(2),article(11)],all,now,{cursor:page.nextCursor,limit:1}).items[0].key,"article:10");
});
test("explicit distinct streams for editorial publication vs announcement and upcoming",()=>{
 assert.deepEqual(updateStreams(parseUpdatesFilter({type:"events"})),[{kind:"events",clock:"startDate"}]);
 assert.deepEqual(updateStreams(parseUpdatesFilter({type:"events",view:"announced"})),[{kind:"events",clock:"freshness.announcementAt"}]);
 assert.deepEqual(updateStreams(parseUpdatesFilter({type:"announcements"})).map(s=>s.clock),Array(3).fill("freshness.announcementAt"));
 assert.equal(updateStreams(parseUpdatesFilter({type:"press"})).length,0);
 assert.equal(updateStreams(all).length,5);
});
test("bounded raw keyset scan continues past denied and wrong-clock rows, exact cursor advance",async()=>{
 const seen:unknown[]=[];
 const result=await collectUpdatesStream(stream,all,now,2,async(after)=>{
  seen.push(after);
  return after==null?{rows:[{id:1,publishedAt:pub},{id:2,publishedAt:pub}],hasMore:true,candidates:new Map([[2,article(2,pub,"2026-12-24T00:00:00Z")]])}:
   {rows:[{id:3,publishedAt:older},{id:4,publishedAt:older}],hasMore:false,candidates:new Map([[3,article(3,older)],[4,article(4,older)]])};
 });
 assert.equal(result.state,"ready");assert.deepEqual(result.candidates.map(x=>x.card.key),["article:3","article:4"]);
 assert.deepEqual(seen,[undefined,{time:Date.parse(pub),id:2}]);
});
test("explicit limited scan budget and source drift never false complete",async()=>{
 let calls=0;
 const limited=await collectUpdatesStream(stream,all,now,3,async()=>{calls++;return {rows:[{id:calls,publishedAt:pub}],hasMore:true,candidates:new Map()};});
 assert.equal(calls,4);assert.equal(limited.state,"limited");assert.deepEqual(limited.candidates,[]);
 const drift=await collectUpdatesStream(stream,all,now,3,async()=>({rows:[{id:1,publishedAt:pub},{id:2,publishedAt:older}],hasMore:false,
  candidates:new Map([[1,article(1,older)],[2,article(2,older)]])}));
 assert.equal(drift.state,"limited");assert.deepEqual(drift.candidates.map(x=>x.card.key),["article:2"]);
 const failed=await collectUpdatesStream(stream,all,now,3,async()=>{throw Error("offline");});
 assert.equal(failed.state,"unavailable");
});
test("existing home caps unchanged, archive mode uses same readiness but old date and far schedule eligible",()=>{
 const raw={id:1,status:"published",_status:"published",title:"История",slug:"article-one",publishedAt:"2025-12-01T00:00:00Z"};
 assert.equal(freshArticle(raw,now),undefined);assert(freshArticle(raw,now,undefined,true));
 assert.equal(freshArticle({...raw,status:"hidden"},now,undefined,true),undefined);
 const evt={id:2,status:"published",title:"Лекция",slug:"event-one",startDate:"2027-05-01T04:00:00Z",endDate:null};
 assert.equal(freshEvent(evt,now),undefined);assert(freshEvent(evt,now,undefined,true));
});
test("actual adapter invalid cursor and unavailable environment fail closed without source query",async()=>{
 const invalid=await getUpdatesPage(all,{cursor:"bad",now});assert.equal(invalid.invalidCursor,true);
 const unavailable=await getUpdatesPage(all,{now:new Date(NaN)});assert.equal(unavailable.completeness,"unavailable");assert.deepEqual(unavailable.items,[]);
});