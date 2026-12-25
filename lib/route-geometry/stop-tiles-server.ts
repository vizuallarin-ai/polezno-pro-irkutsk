import {decodeTileSigningSecret,signTileRequestWithTTL} from "./tile-signature";
import {DEFAULT_SITE_URL} from "@/lib/site-url";
import {isEditorialRole,roleOf,type UserWithRole} from "@/payload/roles";
export const TILE_LOGO="/provider-assets/yandex-tiles-logo.png";
const MAX_TILE_BYTES=1024*1024;
export type TileXYZ={x:number;y:number;z:number};
export function canReadRouteTiles(user:UserWithRole|null|undefined){return Boolean(user?.id!=null&&isEditorialRole(roleOf(user)));}
export function parseTileXYZ(query:URLSearchParams):TileXYZ|null{
  if([...query.keys()].sort().join(",")!=="x,y,z")return null;
  const values=["x","y","z"].map(k=>query.get(k));
  if(values.some(v=>!v||!/^\d{1,7}$/.test(v)))return null;
  const [x,y,z]=values.map(Number);
  return z>=10&&z<=18&&x>=0&&y>=0&&x<2**z&&y<2**z?{x,y,z}:null;
}
export type TileConfig={key:string;referer:string;signatureMode:"with-ttl";signingSecret:Buffer};
export function readTileConfig(env:Readonly<Record<string,string|undefined>>,logoReady:boolean):TileConfig|null {
  if(env.YANDEX_TILES_ENABLED!=="true"||env.YANDEX_TILES_PROXY_APPROVED!=="true"||env.YANDEX_TILES_SINGLE_PROCESS!=="true"||!logoReady)return null;
  const key=env.YANDEX_TILES_API_KEY?.trim(),referer=env.YANDEX_TILES_REFERER;
  if(!key||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(key))return null;
  if(referer!==DEFAULT_SITE_URL&&!/^http:\/\/localhost:\d{1,5}$/.test(referer??""))return null;
  if(env.YANDEX_TILES_SIGNATURE_MODE!=="with-ttl")return null;
  const signingSecret=decodeTileSigningSecret(env.YANDEX_TILES_SIGNING_SECRET);
  if(!signingSecret)return null;
  return {key,referer:referer!,signatureMode:"with-ttl",signingSecret};
}
/** Explicit single-process deployment gate. Sliding window prevents bursts;
 * global 10/s and per-user 5/s, under provider 30/s. No unbounded user map. */
export class TileBudget {
  private requests:{at:number;user:string}[]=[];
  take(user:string,now=Date.now()){
    this.requests=this.requests.filter(r=>r.at>now-1000);
    if(this.requests.length>=10||this.requests.filter(r=>r.user===user).length>=5)return false;
    this.requests.push({at:now,user});return true;
  }
}
export async function fetchRouteTile(xyz:TileXYZ,config:TileConfig,fetcher:typeof fetch=fetch,signal?:AbortSignal,now:Date=new Date()):Promise<Uint8Array|null>{
  const url=new URL("https://tiles.api-maps.yandex.ru/v1/tiles/");
  url.search=new URLSearchParams({apikey:config.key,lang:"ru_RU",x:String(xyz.x),y:String(xyz.y),z:String(xyz.z),l:"map",scale:"1",projection:"web_mercator",maptype:"map"}).toString();
  try {
    if(config.signatureMode!=="with-ttl"||config.signingSecret.length<16)return null;
    const signature=signTileRequestWithTTL(url.pathname+url.search,config.signingSecret,now);
    // Append last without reserializing already signed path/query bytes.
    url.search += "&signature="+encodeURIComponent(signature);
    const response=await fetcher(url,{method:"GET",headers:{Referer:config.referer},redirect:"error",cache:"no-store",signal:signal?AbortSignal.any([signal,AbortSignal.timeout(5000)]):AbortSignal.timeout(5000)});
    if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="image/png"||Number(response.headers.get("content-length")??0)>MAX_TILE_BYTES||!response.body)return null;
    const reader=response.body.getReader();let length=0;const chunks:Uint8Array[]=[];
    try{for(;;){const next=await reader.read();if(next.done)break;length+=next.value.length;if(length>MAX_TILE_BYTES){await reader.cancel();return null;}chunks.push(next.value);}}finally{reader.releaseLock();}
    const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    if(bytes.length<8||![137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value))return null;
    return bytes;
  }catch{return null;}
}