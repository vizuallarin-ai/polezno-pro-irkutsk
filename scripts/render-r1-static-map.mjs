/* Offline-only OSM cartography generator. See docs/product-evolution/R1_STATIC_MAP_SOURCE.md. */
import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import sharp from "sharp";
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error("Usage: node scripts/render-r1-static-map.mjs source.json.gz map.webp");
const source=JSON.parse(gunzipSync(readFileSync(input)));
const W=960,H=580,bbox=[104.289,52.2857,104.3075,52.2925];
const project=(lon,lat)=>[(lon-bbox[0])/(bbox[2]-bbox[0])*W,(bbox[3]-lat)/(bbox[3]-bbox[1])*H];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const coords=e=>e.geometry?.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>project(p.lon,p.lat))??[];
const pathD=ps=>ps.map(([x,y],i)=>(i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)).join(" ");
const highway=e=>e.tags?.highway;
const major=new Set(["primary","secondary","tertiary","primary_link","secondary_link","tertiary_link","trunk"]);
const minor=new Set(["residential","unclassified","living_street","service","pedestrian"]);
const paths=new Set(["footway","path","steps","cycleway"]);
const roads=source.elements.filter(e=>highway(e)&&coords(e).length>=2);
const closed=e=>coords(e).length>=4&&e.geometry[0].lat===e.geometry.at(-1).lat&&e.geometry[0].lon===e.geometry.at(-1).lon;
const parks=source.elements.filter(e=>e.tags?.leisure&&closed(e)),buildings=source.elements.filter(e=>e.tags?.building&&closed(e));
const drawWays=(es,stroke,w,fill="none",extra="")=>es.map(e=>'<path d="'+pathD(coords(e))+(fill==="none"?"":" Z")+'" stroke="'+stroke+'" stroke-width="'+w+'" fill="'+fill+'" '+extra+'/>').join("");
const labels=[],used=new Set(),candidate=[];
for(const e of roads.filter(e=>e.tags?.name&&(major.has(highway(e))||minor.has(highway(e))&&highway(e)!=="service"))){
 const ps=coords(e);
 for(let i=1;i<ps.length;i++){
  const [x1,y1]=ps[i-1],[x2,y2]=ps[i];const x=(x1+x2)/2,y=(y1+y2)/2,len=Math.hypot(x2-x1,y2-y1);
  if(len<62||x<85||x>W-85||y<40||y>H-40)continue;
  let angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;
  candidate.push({name:e.tags.name,x,y,angle,len,major:major.has(highway(e)),id:e.id});
 }
}
candidate.sort((a,b)=>Number(b.name.includes("Карла Маркса"))-Number(a.name.includes("Карла Маркса"))+(Number(b.major)-Number(a.major))*0.001||b.len-a.len);
for(const c of candidate){if(used.has(c.name)||labels.length>=13||labels.some(m=>Math.hypot(c.x-m.x,c.y-m.y)<110))continue;used.add(c.name);labels.push(c)}
const roadsMajor=roads.filter(e=>major.has(highway(e))),roadsMinor=roads.filter(e=>minor.has(highway(e))),roadPaths=roads.filter(e=>paths.has(highway(e)));
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><defs><clipPath id="clip"><rect width="'+W+'" height="'+H+'"/></clipPath></defs><rect width="'+W+'" height="'+H+'" fill="#f5f2ea"/><g clip-path="url(#clip)" stroke-linejoin="round" stroke-linecap="round">'+drawWays(parks,"#cddcc1",1,"#dce7d4")+drawWays(buildings,"#d5d0c2",.45,"#e6e0d2")+drawWays(roadPaths,"#d3c8b9",1.2,"none",'stroke-dasharray="3 3"')+drawWays(roadsMinor,"#c6beb0",6)+drawWays(roadsMinor,"#fffef8",4)+drawWays(roadsMajor,"#c3ad83",10)+drawWays(roadsMajor,"#fff8e4",7)+labels.map(c=>'<text x="'+c.x.toFixed(1)+'" y="'+(c.y-5).toFixed(1)+'" transform="rotate('+c.angle.toFixed(1)+' '+c.x.toFixed(1)+' '+c.y.toFixed(1)+')" text-anchor="middle" fill="#43534e" stroke="#fffef8" stroke-width="3.5" paint-order="stroke" font-size="18" font-family="DejaVu Sans,Arial,sans-serif">'+esc(c.name)+'</text>').join("")+'</g></svg>';
const result=await sharp(Buffer.from(svg),{density:144}).resize(1920,1160).webp({quality:90}).toBuffer();
writeFileSync(output,result);
console.log(JSON.stringify({timestamp:source.osm3s?.timestamp_osm_base,sourceElements:source.elements.length,roads:roads.length,buildings:buildings.length,parks:parks.length,labels:labels.map(x=>({name:x.name,way:x.id})),bytes:result.length}));
