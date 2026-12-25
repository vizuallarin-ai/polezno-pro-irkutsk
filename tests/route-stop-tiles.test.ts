import assert from "node:assert/strict";
import {test} from "node:test";
import {fitStopViewport,viewportPoint,visibleStopTiles} from "../lib/route-geometry/stop-picker";
import {canReadRouteTiles,parseTileXYZ,readTileConfig,TileBudget,fetchRouteTile} from "../lib/route-geometry/stop-tiles-server";
import {decodeTileSigningSecret,signTileRequestWithTTL} from "../lib/route-geometry/tile-signature";
const secret="AAECAwQFBgcICQoLDA0ODw=="; // Synthetic bytes 0..15 only.
const key="00000000-0000-0000-0000-000000000000";
const enabled={YANDEX_TILES_ENABLED:"true",YANDEX_TILES_PROXY_APPROVED:"true",YANDEX_TILES_SINGLE_PROCESS:"true",YANDEX_TILES_API_KEY:key,YANDEX_TILES_REFERER:"http://localhost:3236",YANDEX_TILES_SIGNATURE_MODE:"with-ttl",YANDEX_TILES_SIGNING_SECRET:secret};
test("fit close points with padding and only visible bounded tiles",()=>{
 const points=[{lat:52.284,lng:104.291},{lat:52.283,lng:104.293},{lat:52.282,lng:104.292}];
 for(const width of [640,320,260]){
  const height=240,fit=fitStopViewport(points,width,height);assert(fit);assert(fit.zoom>13);
  const view={...fit,width,height};for(const point of points){const p=viewportPoint(point,view);assert(p.x>=50&&p.x<=width-50&&p.y>=50&&p.y<=height-50);}
  const tiles=visibleStopTiles(view);assert(tiles.length>0&&tiles.length<=12);assert(tiles.every(t=>t.x>=0&&t.y>=0&&t.x<2**t.z&&t.y<2**t.z));
 }
});
test("closed tiles role, exact xyz, explicitly disabled config",()=>{
 for(const role of ["admin","editor","developer"] as const)assert(canReadRouteTiles({id:1,role}));
 assert(!canReadRouteTiles(null));assert(!canReadRouteTiles({id:1,role:"coordinator"}));assert(!canReadRouteTiles({role:"editor"}));
 assert.deepEqual(parseTileXYZ(new URLSearchParams("x=3&y=4&z=10")),{x:3,y:4,z:10});
 for(const q of ["x=-1&y=4&z=10","x=1024&y=4&z=10","x=1.1&y=4&z=10","x=1&y=2&z=9","x=1&x=2&y=3&z=10","x=1&y=2&z=10&url=https://evil.invalid"])assert.equal(parseTileXYZ(new URLSearchParams(q)),null);
 assert.equal(readTileConfig({},true),null);assert.equal(readTileConfig(enabled,false),null);assert.equal(readTileConfig({...enabled,YANDEX_TILES_PROXY_APPROVED:"false"},true),null);assert.equal(readTileConfig({...enabled,YANDEX_TILES_SINGLE_PROCESS:"false"},true),null);assert.equal(readTileConfig({...enabled,YANDEX_TILES_REFERER:"https://evil.invalid"},true),null);
 assert.deepEqual(readTileConfig(enabled,true),{key,referer:"http://localhost:3236",signatureMode:"with-ttl",signingSecret:Buffer.from(Array.from({length:16},(_,i)=>i))});
 assert.equal(readTileConfig({...enabled,YANDEX_TILES_SIGNATURE_MODE:"optional"},true),null);assert.equal(readTileConfig({...enabled,YANDEX_TILES_SIGNATURE_MODE:"without-ttl"},true),null);assert.equal(readTileConfig({...enabled,YANDEX_TILES_SIGNING_SECRET:""},true),null);
});
test("budget strictly bounds all requests per second and per user",()=>{
 const budget=new TileBudget();for(let i=0;i<5;i++)assert(budget.take("owner",100));
 assert(!budget.take("owner",101));for(let i=0;i<5;i++)assert(budget.take("editor",101));
 assert(!budget.take("developer",102));assert(budget.take("developer",1101));
});
test("fixed provider request with fake PNG sink, no external network",async()=>{
 const png=new Uint8Array([137,80,78,71,13,10,26,10,0]);
 let requests=0;
 const fake:typeof fetch=async (input,init)=>{requests++;const url=new URL(String(input));assert.equal(url.origin,"https://tiles.api-maps.yandex.ru");assert.equal(url.pathname,"/v1/tiles/");assert.equal(url.searchParams.get("projection"),"web_mercator");assert.equal(url.searchParams.get("z"),"10");assert.equal(url.searchParams.get("signature"),"sKM1F7rwILOnV8QBy5_e8VC9lvdJzOM8kkG8XNHSIzw=");assert.equal([...url.searchParams.keys()].at(-1),"signature");assert.equal(init?.redirect,"error");assert.equal(init?.cache,"no-store");return new Response(png,{headers:{"content-type":"image/png"}});};
 assert.deepEqual(await fetchRouteTile({x:3,y:4,z:10},readTileConfig(enabled,true)!,fake,undefined,new Date("2026-12-25T11:15:25Z")),png);assert.equal(requests,1);
 const invalid:typeof fetch=async()=>new Response("not a PNG",{headers:{"content-type":"image/png"}});
 assert.equal(await fetchRouteTile({x:3,y:4,z:10},readTileConfig(enabled,true)!,invalid),null);
});
test("WithTTL matches independent Python HMAC vector and UTC hour boundary",()=>{
 const unsigned="/v1/tiles/?apikey=00000000-0000-0000-0000-000000000000&lang=ru_RU&x=3&y=4&z=10&l=map&scale=1&projection=web_mercator&maptype=map";
 const decoded=decodeTileSigningSecret(secret)!;
 assert.deepEqual(decodeTileSigningSecret(secret.replace(/=+$/,"")),decoded);
 for(const invalid of ["","abc","AAECAwQFBgcICQoLDA0ODw=","AAECAwQFBgcICQoLDA0ODw== ","A!ECAwQFBgcICQoLDA0ODw==","AAAAAAAAAAAAAAAAAAAAAB"])assert.equal(decodeTileSigningSecret(invalid),null);
 const expected="sKM1F7rwILOnV8QBy5_e8VC9lvdJzOM8kkG8XNHSIzw=";
 assert.equal(signTileRequestWithTTL(unsigned,decoded,new Date("2026-12-25T11:59:59Z")),expected);
 assert.equal(signTileRequestWithTTL(unsigned,decoded,new Date("2026-12-25T19:00:00+08:00")),expected);
 assert.notEqual(signTileRequestWithTTL(unsigned,decoded,new Date("2026-12-25T12:00:00Z")),expected);
 assert.notEqual(signTileRequestWithTTL(unsigned.replace("x=3","x=4"),decoded,new Date("2026-12-25T11:00:00Z")),expected);
});