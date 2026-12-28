import {constants} from "node:fs";
import {open,realpath} from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {photoDayGeometry} from "@/lib/photo-day-card-framing";
import {allowsNativeCardCover} from "@/lib/card-photo-framing";
import type {PhotoDoc} from "@/lib/photo-adapter";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {projectPublishedPhoto,type PhotoDayGeometryProof,PHOTO_DAY_LIMIT} from "./photo-day";

const MAX_NATIVE_BYTES=50_000_000; // CMS upload bound; compressed bytes only, never decode pixels.
const MAX_IN_FLIGHT=2;
let active=0;
const waiters:(()=>void)[]=[];
async function acquireNativeProbe(){
 if(active<MAX_IN_FLIGHT){active++;return;}
 await new Promise<void>(resolve=>waiters.push(resolve));
}
function releaseNativeProbe(){
 const next=waiters.shift();if(next)next();else active--;
}
const FORMATS:Readonly<Record<string,string>>={"image/jpeg":"jpeg","image/webp":"webp","image/png":"png"};
const pixel=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;

/** Original upload geometry must match the raw OR normalized dimensions in CMS.
 * A known EXIF transform is the only allowed axis swap. Unrecognized/corrupt,
 * animated, missing, or replaced/mismatched bytes fall back to text. */
export type PhotoDayNativeMetadata=Pick<Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>,"width"|"height"|"orientation"|"autoOrient"|"format"|"pages">;
export function verifiedNativeGeometry(metadata:PhotoDayNativeMetadata,width:number,height:number,mimeType:string){
 const w=metadata.width,h=metadata.height,o=metadata.orientation??1;
 if(!pixel(w)||!pixel(h)||!Number.isInteger(o)||o<1||o>8||metadata.format!==FORMATS[mimeType]||
  (metadata.pages!==undefined&&metadata.pages!==1))return;
 const oriented=o>=5?[h,w]:[w,h];
 if(!metadata.autoOrient||metadata.autoOrient.width!==oriented[0]||metadata.autoOrient.height!==oriented[1])return;
 if(!((width===w&&height===h)||(width===oriented[0]&&height===oriented[1])))return;
 return {width:oriented[0],height:oriented[1]};
}

async function probe(doc:PhotoDoc,day:string,now:Date,root:string):Promise<PhotoDayGeometryProof|undefined>{
 let file:Awaited<ReturnType<typeof open>>|undefined;
 let slot=false;
 try{
  // Exactly the same eligibility gate as the public day projection. Never
  // open an unpublished or private relation, a derivative or external URL.
  const admitted=projectPublishedPhoto(doc,day,now),image=doc.image;
  if(!admitted||!image||typeof image!=="object"||!pixel(image.id)||!pixel(image.width)||!pixel(image.height)||
   !pixel(image.filesize)||image.filesize>MAX_NATIVE_BYTES||typeof image.mimeType!=="string"||!Object.hasOwn(FORMATS,image.mimeType))return;
  const target=classifyMediaPath(admitted.media.url);
  if(target.kind!=="managed"||target.filename!==image.filename)return;
  // Skip proven-impossible framing even if orientation swaps the axes.
  const raw=photoDayGeometry(image.width,image.height),rotated=photoDayGeometry(image.height,image.width);
  if(!raw?.exact&&!rotated?.exact&&(!(raw?.canCover||rotated?.canCover)||!allowsNativeCardCover(doc,image.id,target.nativePath)))return;
  const filename=path.join(root,target.filename);
  if(path.dirname(filename)!==root)return;
  // Actual production/preview runs on Linux. FD-bound metadata reads prevent a
  // symlink/path replacement from redirecting the native reader; on other
  // platforms no trustworthy probe is performed, hence no automatic framing.
  if(process.platform!=="linux")return;
  await acquireNativeProbe();slot=true;
  file=await open(filename,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const before=await file.stat();
  if(!before.isFile()||before.size!==image.filesize)return;
  // libvips caches metadata by path, and /proc/self/fd/N is reused for
  // different files. Bind Sharp to exactly the opened bytes instead of a
  // recycled descriptor pathname; cap compressed bytes and concurrent reads.
  const bytes=Buffer.allocUnsafe(before.size);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await file.read(bytes,offset,bytes.length-offset,offset);if(bytesRead===0)return;offset+=bytesRead;}
  const metadata=await sharp(bytes,{failOn:"error"}).metadata();
  const after=await file.stat();
  if(after.ino!==before.ino||after.dev!==before.dev||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)return;
  // Recheck the public pathname still points to this exact opened original.
  const current=await open(filename,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
   const st=await current.stat();
   if(!st.isFile()||st.ino!==after.ino||st.dev!==after.dev||st.size!==after.size||st.mtimeMs!==after.mtimeMs||st.ctimeMs!==after.ctimeMs)return;
  }finally{await current.close();}
  const geometry=verifiedNativeGeometry(metadata,image.width,image.height,image.mimeType);
  if(geometry)return {mediaId:image.id,imageSrc:target.nativePath,...geometry};
 }catch{return;}
 finally{try{if(file)await file.close().catch(()=>{});}finally{if(slot)releaseNativeProbe();}}
}

/** Bounded concurrent metadata reads on a complete native day. No shared cache
 * survives a media replacement. The configured Payload upload root may itself
 * resolve to the deployment-managed shared media directory. */
export async function readPhotoDayGeometry(docs:readonly PhotoDoc[],day:string,now:Date):Promise<ReadonlyMap<number,PhotoDayGeometryProof>>{
 const proofs=new Map<number,PhotoDayGeometryProof>();
 if(!Array.isArray(docs)||docs.length>PHOTO_DAY_LIMIT||process.platform!=="linux")return proofs;
 try{
  const root=await realpath(path.resolve(process.env.PAYLOAD_ROOT?.trim()||process.cwd(),"public/media"));
  for(let offset=0;offset<docs.length;offset+=4){
   const rows=await Promise.all(docs.slice(offset,offset+4).map(async doc=>({id:doc.id,proof:await probe(doc,day,now,root)})));
   for(const {id,proof} of rows)if(typeof id==="number"&&proof)proofs.set(id,proof);
  }
 }catch{/* No orientation proof: retain text-led daily card, never guess. */}
 return proofs;
}
