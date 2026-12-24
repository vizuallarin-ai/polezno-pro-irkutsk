import test from "node:test";
import assert from "node:assert/strict";
import type { PayloadRequest, Where } from "payload";
import { fetchOwnerDashboard } from "../payload/dashboard/fetch-owner-dashboard";
import { todayFilters, todayListHref, todayPeriod } from "../payload/dashboard/today-filters";

const now=new Date("2026-12-24T03:30:00.000Z"); // 11:30 Irkutsk
type Row=Record<string,unknown>;
type Call={op:string;collection:string;where?:Where;select?:Record<string,unknown>;limit?:number;req?:unknown;user?:unknown;overrideAccess?:boolean;sort?:string};
function matches(row:Row,where:Where|undefined):boolean{
  if(!where)return true;
  return Object.entries(where).every(([key,condition])=>{
    if(key==="and")return (condition as Where[]).every(part=>matches(row,part));
    if(key==="or")return (condition as Where[]).some(part=>matches(row,part));
    const v=row[key];
    return Object.entries(condition as Row).every(([op,x])=>{
      switch(op){
        case "exists":return x===true?v!==undefined&&v!==null:v===undefined||v===null;
        case "equals":return v===x;
        case "not_equals":return v!==x;
        case "in":return Array.isArray(x)&&x.includes(v);
        case "less_than":return typeof v==="string"&&typeof x==="string"&&v<x;
        case "less_than_equal":return typeof v==="string"&&typeof x==="string"&&v<=x;
        case "greater_than_equal":return typeof v==="string"&&typeof x==="string"&&v>=x;
        default:throw Error(op);
      }
    });
  });
}
function fixture(role:string,rows:Record<string,Row[]>={},fail:(c:Call)=>boolean=()=>false){
  const calls:Call[]=[];
  const request={user:{id:123,role},payload:{}} as unknown as PayloadRequest;
  function project(row:Row, select:Record<string,unknown>):Row {
    return Object.fromEntries(Object.entries(row)
      .filter(([key])=>key==="id"||Object.hasOwn(select,key))
      .map(([key,v])=>[key,v&&typeof v==="object"&&!Array.isArray(v)&&typeof select[key]==="object"?project(v as Row,select[key] as Record<string,unknown>):v]));
  }
  function verify(c:Call){
    calls.push(c);assert.equal(c.req,request);assert.equal(c.user,request.user);assert.equal(c.overrideAccess,false);
    if(fail(c))throw Error("synthetic unavailable");
  }
  Object.assign(request.payload,{
    count:async(a:Omit<Call,"op">)=>{const c={...a,op:"count"};verify(c);return {totalDocs:(rows[a.collection]??[]).filter(r=>matches(r,a.where)).length}},
    find:async(a:Omit<Call,"op">)=>{
      const c={...a,op:"find"};verify(c);
      let list=(rows[a.collection]??[]).filter(r=>matches(r,a.where));
      if(a.sort){const field=a.sort.replace(/^-/,"");list=[...list].sort((x,y)=>String(x[field]??"").localeCompare(String(y[field]??""))*(a.sort?.startsWith("-")?-1:1))}
      const docs=list.slice(0,a.limit??5).map(r=>a.select?project(r,a.select):r);
      return {docs,totalDocs:list.length};
    },
    findGlobal:async(a:Omit<Call,"op"|"collection">)=>{verify({...a,op:"global",collection:"site-settings"});return {contact:{phone:"SYNTHETIC_PUBLIC_CONTACT"},leadSettings:{leadNotificationEnabled:false}}},
  });
  return {request,calls};
}
function value(d:Awaited<ReturnType<typeof fetchOwnerDashboard>>,id:string){return d.metrics.find(x=>x.id===id)!.value}
const publishedArticle=(id:number,title="Реальный материал")=>({id,title,slug:"real-"+id,status:"published",_status:"published",updatedAt:new Date(now.getTime()+id*1000).toISOString()});
const syntheticLead=(id:number,status="in_progress",nextContactAt?:string)=>({id,status,createdAt:"2026-12-23T00:00:00.000Z",nextContactAt,name:"SYNTHETIC_PRIVATE_NAME",contact:"SYNTHETIC_PRIVATE_PHONE",message:"SYNTHETIC_PRIVATE_TEXT"});

test("no staff principal means no dashboard queries",async()=>{
  const {request,calls}=fixture("unknown");await assert.rejects(fetchOwnerDashboard(request,{now}),/authenticated staff/);assert.equal(calls.length,0);
});
test("request-bound role checks: editor never reads leads, doesn't serialize private CRM or controls",async()=>{
  const {request,calls}=fixture("editor",{leads:[syntheticLead(1,"new")]});
  const m=await fetchOwnerDashboard(request,{now});
  assert.equal(m.includeLeads,false);assert.equal(calls.some(c=>c.collection==="leads"),false);
  assert.equal(m.metrics.some(x=>x.id.startsWith("leads-")),false);
  assert.equal(m.actions.some(x=>x.href.includes("/leads")||x.href.includes("/partners/create")),false);
  assert.equal(m.notification,null);assert.ok(!JSON.stringify(m).includes("SYNTHETIC_PRIVATE"));
  assert.equal(m.queryCount,calls.length);
  assert.ok(calls.every(c=>c.overrideAccess===false&&c.user===request.user));
  assert.ok(!calls.find(c=>c.op==="global")?.select?.leadSettings);
});
test("151 active records produce exact DB totals, only five priority rows, no private text",async()=>{
  const rows=Array.from({length:151},(_,i)=>syntheticLead(i+1,"in_progress","2026-12-23T01:00:00.000Z"));
  const {request,calls}=fixture("admin",{leads:rows});
  const m=await fetchOwnerDashboard(request,{now,period:7});
  assert.equal(value(m,"leads-overdue"),151);assert.equal(value(m,"leads-received"),151);assert.equal(value(m,"leads-today"),0);
  assert.equal(m.tasks.length,5);assert.ok(m.tasks.every(t=>t.priority==="urgent"&&t.href.startsWith("/admin/collections/leads/")&&t.total===151));
  assert.ok(!JSON.stringify(m).includes("SYNTHETIC_PRIVATE"));
  assert.ok(calls.filter(c=>c.collection==="leads"&&c.op==="find").every(c=>!c.select?.name&&!c.select?.contact&&!c.select?.message&&c.limit===5));
  assert.ok(calls.length<=22,"bounded query plan");
});
test("41+ readiness records explicitly distinguish 40 inspected, total and uncertain absence",async()=>{
  const rows=[publishedArticle(1),...Array.from({length:40},(_,i)=>publishedArticle(i+2,"Демо-статья"))];
  const {request}=fixture("editor",{articles:rows,excursions:rows.map(r=>({...r,shortDescription:"Прогулка"}))});
  const m=await fetchOwnerDashboard(request,{now});
  const a=m.samples.find(x=>x.id==="articles")!;
  assert.equal(a.total,41);assert.equal(a.checked,40);assert.equal(a.ready,0);
  assert.equal(m.readiness.criteria.find(c=>c.id==="excursion")?.state,"unknown");
});
test("readiness projections preserve own media and descriptions used by canonical classifier",async()=>{
  const ready=(id:number)=>({id,title:"Local content",slug:"content-"+id,status:"published",_status:"published"});
  const demoAlt={id:100,alt:"demo-placeholder"};
  const demoSeo={image:{id:101,filename:"seed-example.jpg"}};
  const {request,calls}=fixture("editor",{
    routes:[{...ready(1),cover:demoAlt},{...ready(2),seo:demoSeo}],
    excursions:[{...ready(3),shortDescription:"Walk",seo:demoSeo},{...ready(4),shortDescription:"Walk"}],
    articles:[{...ready(5),seo:demoSeo},ready(6)],
    photos:[
      {...ready(7),moderationStatus:"approved",description:"demo-placeholder"},
      {...ready(8),moderationStatus:"approved",seo:demoSeo},
      {...ready(9),moderationStatus:"approved",image:demoAlt},
      {...ready(10),moderationStatus:"approved"},
      {...ready(11),moderationStatus:"approved"},
    ],
  });
  const m=await fetchOwnerDashboard(request,{now});
  const sample=(id:string)=>m.samples.find(x=>x.id===id)!;
  assert.equal(sample("routes").total,2);
  assert.equal(sample("routes").ready,0,"route cover.alt and seo.image must not disappear");
  assert.equal(m.readiness.criteria.find(c=>c.id==="route")?.state,"fail");
  assert.equal(sample("excursions").ready,1);
  assert.equal(sample("articles").ready,1);
  assert.equal(sample("photos").ready,2,"photo description, own image and seo.image all veto demo content");
  assert.equal(m.readiness.criteria.find(c=>c.id==="photos")?.state,"warn","two real photos are not enough");
  const photoQuery=calls.find(c=>c.collection==="photos"&&c.limit===40);
  assert.deepEqual(photoQuery?.select?.seo,{image:true});
  assert.equal(photoQuery?.select?.description,true);
  assert.ok(!photoQuery?.select?.submittedByName&&!photoQuery?.select?.submittedByContact&&!photoQuery?.select?.submittedByEmail);
});
test("today excludes elapsed contacts; links serialize same filters and timezone boundaries",async()=>{
  const rows=[syntheticLead(1,"in_progress","2026-12-24T03:29:59.999Z"),syntheticLead(2,"replied","2026-12-24T03:30:00.000Z"),syntheticLead(3,"booked","2026-12-24T15:59:59.999Z"),syntheticLead(4,"booked","2026-12-24T16:00:00.000Z"),syntheticLead(5,"closed","2026-12-23T01:00:00.000Z"),syntheticLead(6,"new"),syntheticLead(7,"replied")];
  const {request,calls}=fixture("developer",{leads:rows,events:[{id:20,title:"Синтетическое событие",status:"published",startDate:"2026-12-25T01:00:00.000Z",venue:"Синтетическое место"},{id:21,title:"Неполное событие",status:"draft"}],photos:[{id:30,title:"Проверить права",status:"draft",permissionConfirmed:false,rightsType:"unknown",moderationStatus:"needs_review"}]});
  const m=await fetchOwnerDashboard(request,{now,period:1});
  assert.equal(value(m,"leads-overdue"),1);assert.equal(value(m,"leads-today"),2);assert.equal(value(m,"leads-unscheduled"),1);assert.equal(value(m,"leads-new"),1);
  assert.equal(value(m,"event-issues"),1);assert.equal(value(m,"photo-rights"),1);assert.equal(value(m,"photos-pending"),1);
  assert.equal(m.agenda.some(a=>a.href==="/admin/collections/leads/1"),false);
  assert.equal(m.agenda.some(a=>a.href==="/admin/collections/leads/2"),true);
  assert.equal(m.agenda.some(a=>a.href==="/admin/collections/events/20"),true);
  const f=todayFilters(now,1);assert.equal(f.tomorrow,"2026-12-24T16:00:00.000Z");assert.equal(f.periodStart,"2026-12-23T16:00:00.000Z");
  const actual=calls.find(c=>c.collection==="leads"&&JSON.stringify(c.where)===JSON.stringify(f.filters.leadsDueToday));
  assert.ok(actual);assert.equal(m.metrics.find(x=>x.id==="leads-today")?.href,todayListHref("leads",actual.where,actual.sort));
  const qp=new URL(m.metrics.find(x=>x.id==="leads-today")!.href,"http://localhost").searchParams;
  assert.equal(qp.get("where[and][1][nextContactAt][greater_than_equal]"),now.toISOString());
  assert.equal(qp.get("where[and][2][nextContactAt][less_than]"),f.tomorrow);
  assert.equal(todayPeriod("1"),1);assert.equal(todayPeriod("30"),30);assert.equal(todayPeriod(["30"]),7);
});
test("photo rights filters preserve license/consent checks and serialize within Payload REST parser depth",async()=>{
  const ready={status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",licenseText:"CC",sourceUrl:"https://example.invalid",authorName:"Synthetic"};
  const rows=[
    {...ready,id:1,licenseText:undefined},
    {...ready,id:2,licenseText:""},
    {...ready,id:3,sourceUrl:""},
    {...ready,id:4,authorName:undefined},
    {...ready,id:5,rightsType:"unknown"},
    {...ready,id:6,rightsType:"own_photo",permissionConfirmed:false},
    {...ready,id:7},
    {...ready,id:8,status:"archived",rightsType:"unknown"},
    {...ready,id:9,rightsType:"own_photo"},
  ];
  const {request}=fixture("editor",{photos:rows});
  const m=await fetchOwnerDashboard(request,{now});
  const metric=m.metrics.find(x=>x.id==="photo-rights")!;
  assert.equal(metric.value,6);
  assert.equal(metric.href,todayListHref("photos",todayFilters(now,7).filters.photoRights,"-updatedAt"));
  const qs=new URL(metric.href,"http://localhost").searchParams;
  const keys=[...qs.keys()].filter(k=>k.startsWith("where["));
  assert.ok(keys.every(k=>(k.match(/\[/g)||[]).length<=10),"Payload REST qs parser must retain full property names");
  assert.ok(keys.some(k=>k.endsWith("[licenseText][exists]")));
  assert.ok(keys.some(k=>k.endsWith("[sourceUrl][equals]")));
  assert.ok(keys.some(k=>k.endsWith("[authorName][exists]")));
});
test("failed sources are null / unknown, and verified zero stays zero",async()=>{
  const {request}=fixture("admin",{},c=>c.collection==="excursions"||c.collection==="site-settings"||c.collection==="leads"||c.collection==="photos");
  const m=await fetchOwnerDashboard(request,{now});
  assert.equal(value(m,"leads-overdue"),null);assert.equal(value(m,"article-drafts"),0);assert.equal(value(m,"photos-pending"),null);
  assert.equal(m.readiness.criteria.find(c=>c.id==="excursion")?.state,"unknown");
  assert.equal(m.readiness.criteria.find(c=>c.id==="contacts")?.state,"unknown");
  assert.equal(m.samples.find(c=>c.id==="photos")?.checked,null);
  assert.ok(m.errors.length>0);assert.ok(m.tasks.every(t=>!t.href.includes("/leads/")&&!t.href.includes("/photos/")));
});
test("invalid paginated count is unavailable, rather than a guessed row length",async()=>{
  const {request}=fixture("editor");const old=request.payload.find.bind(request.payload);
  request.payload.find=(async (opts:Parameters<typeof request.payload.find>[0])=>opts.collection==="articles"?({docs:[],totalDocs:undefined} as never):old(opts)) as typeof request.payload.find;
  const m=await fetchOwnerDashboard(request,{now});
  assert.equal(value(m,"article-drafts"),null);assert.equal(m.samples.find(x=>x.id==="articles")?.total,null);
});
