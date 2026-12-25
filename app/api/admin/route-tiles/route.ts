import {readFileSync,statSync} from "node:fs";
import {createHash} from "node:crypto";
import path from "node:path";
import {getPayloadClient} from "@/lib/payload";
import {canReadRouteTiles,fetchRouteTile,parseTileXYZ,readTileConfig,TILE_LOGO,TileBudget} from "@/lib/route-geometry/stop-tiles-server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const budget=new TileBudget();
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
function approvedLogo(){
  const expected=process.env.YANDEX_TILES_LOGO_SHA256;
  if(!expected||!/^[a-f0-9]{64}$/i.test(expected))return false;
  try{const file=path.join(process.cwd(),"public",TILE_LOGO);const stat=statSync(file);if(!stat.isFile()||stat.size<8||stat.size>1024*1024)return false;const bytes=readFileSync(file);return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)&&createHash("sha256").update(bytes).digest("hex")===expected.toLowerCase();}catch{return false;}
}
export async function GET(req:Request){
  try{
    const payload=await getPayloadClient();const {user}=await payload.auth({headers:req.headers});
    if(!canReadRouteTiles(user))return json({ok:false},user?403:401);
    const query=new URL(req.url).searchParams;
    if(req.headers.get("sec-fetch-site")!=="same-origin")return json({ok:false},403);
    const config=readTileConfig(process.env,approvedLogo());
    if(query.size===0)return json({enabled:Boolean(config),logo:config?TILE_LOGO:null});
    const xyz=parseTileXYZ(query);if(!xyz)return json({ok:false},400);
    if(!config)return json({ok:false},503);
    if(!budget.take(String(user!.id)))return json({ok:false},429);
    const bytes=await fetchRouteTile(xyz,config,fetch,req.signal);
    return bytes?new Response(new Uint8Array(bytes),{headers:{...headers,"Content-Type":"image/png"}}):json({ok:false},503);
  }catch{return json({ok:false},503);}
}