/** Deterministically derive only public OSM vector geometry and street labels
 * from the already licensed exact source. No route snapshot or provider request. */
import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const source=new URL("../public/map-assets/r1/osm-source.json.gz",import.meta.url);
const output=new URL("../lib/route-geometry/r1-atlas-data.json",import.meta.url);
const raw=gunzipSync(readFileSync(source));
assert.equal(createHash("sha256").update(raw).digest("hex"),"1365418c80be1362589e1e03d687940c12a8ebc91d8ed940fbf895be7eaa0d94");
const osm=JSON.parse(raw);
assert.equal(osm.osm3s.timestamp_osm_base,"2026-12-26T02:08:49Z");
const W=960,H=580,bounds={west:104.289,south:52.2857,east:104.3075,north:52.2925};
const project=(lon,lat)=>[(lon-bounds.west)/(bounds.east-bounds.west)*W,(bounds.north-lat)/(bounds.north-bounds.south)*H];
const coords=e=>{
 if(!Array.isArray(e.geometry)||e.geometry.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon)))return [];
 return e.geometry.map(p=>project(p.lon,p.lat));
};
const closed=e=>Array.isArray(e.geometry)&&e.geometry.length>=4&&e.geometry[0].lat===e.geometry.at(-1).lat&&e.geometry[0].lon===e.geometry.at(-1).lon;
const highway=e=>e.tags?.highway;
const major=new Set(["primary","secondary","tertiary","primary_link","secondary_link","tertiary_link","trunk"]);
const minor=new Set(["residential","unclassified","living_street","service","pedestrian"]);
const paths=new Set(["footway","path","steps","cycleway"]);
const roads=osm.elements.filter(e=>highway(e)&&coords(e).length>=2);
const buildings=osm.elements.filter(e=>e.tags?.building&&closed(e)&&coords(e).length>=4);
const parks=osm.elements.filter(e=>e.tags?.leisure&&closed(e)&&coords(e).length>=4);
const groups={parks,buildings,major:roads.filter(e=>major.has(highway(e))),minor:roads.filter(e=>minor.has(highway(e))),paths:roads.filter(e=>paths.has(highway(e)))};
const pathD=(es,close=false)=>es.map(e=>coords(e).map(([x,y],i)=>(i?"L":"M")+x.toFixed(2)+" "+y.toFixed(2)).join("")+(close?"Z":"")).join("");
const geometry=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,pathD(v,k==="buildings"||k==="parks")]));
const candidates=[];
for(const e of roads.filter(e=>e.tags?.name&&(major.has(highway(e))||minor.has(highway(e))&&highway(e)!=="service"))){
 const ps=coords(e);
 for(let i=1;i<ps.length;i++){
  const [x1,y1]=ps[i-1],[x2,y2]=ps[i]; const x=(x1+x2)/2,y=(y1+y2)/2,len=Math.hypot(x2-x1,y2-y1);
  if(len<22||x<0||x>W||y<0||y>H)continue;
  let angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;
  candidates.push({name:e.tags.name,x,y,angle,len,major:major.has(highway(e)),way:e.id});
 }
}
candidates.sort((a,b)=>Number(b.name.includes("Карла Маркса"))-Number(a.name.includes("Карла Маркса"))||Number(b.major)-Number(a.major)||b.len-a.len);
const labels=candidates.map(c=>({...c,x:+c.x.toFixed(2),y:+c.y.toFixed(2),angle:+c.angle.toFixed(1),len:+c.len.toFixed(1)}));

const result={W,H,bounds,labels,geometry};
const encoded=JSON.stringify(result)+"\n";
if(process.argv.includes("--check"))assert.deepEqual(JSON.parse(readFileSync(output,"utf8")),result);
else writeFileSync(output,encoded);
console.log("R1_ATLAS_EXACT_SOURCE_PASS", {labels:labels.length, groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length]))});