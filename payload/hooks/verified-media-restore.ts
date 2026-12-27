import { createHash } from "node:crypto";
import { lstatSync, statSync } from "node:fs";
import sharp from "sharp";
import path from "node:path";
import type { PayloadRequest, Where } from "payload";
import cityManifest from "@/docs/owner-content/licensed-city-media/manifest.json";
import ownerManifest from "@/docs/owner-content/photo-manifest.json";

type Row = Record<string, unknown>;
const record=(value:unknown):Row|undefined=>value && typeof value==="object" && !Array.isArray(value)?value as Row:undefined;
export type ApprovedRestore = {ownerMediaId:string; filename:string; sha256:string; mimeType:string; sourceReference?:string};
// One native geometry contract used by Media config and restore collision checks.
export const MEDIA_IMAGE_SIZES = [{name:"thumbnail",width:400,height:300},{name:"card",width:800,height:600},{name:"hero",width:1920,height:1080}] as const;
export type VerifiedRestore = {focalX?:number;focalY?:number};

/** Only two historical approved missing-file import scripts need in-place
 * restoration. Their immutable input manifest is the proof, not a caller flag.
 * No path, digest or provenance supplied by a browser can grant override. */
function approvedRestore(ownerMediaId:unknown):ApprovedRestore|undefined {
  if (typeof ownerMediaId!=="string") return;
  const city=cityManifest.photos.find(photo=>photo.id===ownerMediaId);
  if(city)return {ownerMediaId,filename:city.filename,sha256:city.sha256,mimeType:"image/webp",sourceReference:city.sourcePage};
  const owner=ownerManifest.rightsConfirmed===true?ownerManifest.photos.find(photo=>photo.ownerMediaId===ownerMediaId):undefined;
  if(owner)return {ownerMediaId,filename:owner.filename,sha256:owner.sha256,mimeType:"image/jpeg"};
}

const safeName=(value:unknown):value is string=>typeof value==="string" && Boolean(value) && value!=="." && value!==".." && !/[\\/\u0000-\u001f\u007f]/u.test(value);
function sameStoredFile(filename:unknown,entry:ApprovedRestore):boolean {
  // Legacy format conversions do not prove that the name will be preserved.
  return safeName(filename) && filename===entry.filename;
}

/** An approved missing original is not permission to change file identity. */
export function matchesApprovedMissingRestore(input:{expected:ApprovedRestore;existing:Row;incoming:Row;file:unknown;storedFileMissing:boolean}):boolean {
  const {expected,existing,incoming,storedFileMissing}=input, file=record(input.file);
  if(!storedFileMissing || !file || !Buffer.isBuffer(file.data) || !safeName(expected.filename) ||
    existing.ownerMediaId!==expected.ownerMediaId || incoming.ownerMediaId!==expected.ownerMediaId ||
    !sameStoredFile(existing.filename,expected) || file.name!==expected.filename || file.mimetype!==expected.mimeType ||
    existing.mimeType!==expected.mimeType || existing.filesize!==file.data.length ||
    typeof existing.sourceReference!=="string" || !existing.sourceReference || incoming.sourceReference!==existing.sourceReference ||
    (expected.sourceReference && existing.sourceReference!==expected.sourceReference))return false;
  // This is a byte restoration, not an editorial or visibility change.
  for(const key of ["filename","mimeType","filesize","width","height","visibility","alt","caption"]){
    if(incoming[key]!==undefined&&incoming[key]!==existing[key])return false;
  }
  if(incoming.sizes!=null)return false;
  return /^[a-f0-9]{64}$/.test(expected.sha256) && createHash("sha256").update(file.data).digest("hex")===expected.sha256;
}

function missingOriginal(filename:string,mediaRoot:string):boolean {
  if(!safeName(filename))return false;
  try {if(!statSync(mediaRoot).isDirectory())return false;}catch{return false;}
  try {lstatSync(path.join(mediaRoot,filename));return false;}
  catch(error){return (error as NodeJS.ErrnoException).code==="ENOENT";}
}

/** Exact derivative filenames admitted by the current Media imageSizes. */
export function verifiedDerivativeNames(existing:Row,expected:ApprovedRestore,width:number,height:number):{name:string;bytes:number}[]|undefined {
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0||existing.width!==width||existing.height!==height)return;
  const sizes=record(existing.sizes),cut=expected.filename.lastIndexOf(".");if(!sizes||cut<=0)return;
  if(Object.keys(sizes).some(k=>!MEDIA_IMAGE_SIZES.some(size=>size.name===k)))return;
  const stem=expected.filename.slice(0,cut),ext=expected.filename.slice(cut),out:{name:string;bytes:number}[]=[];
  for(const size of MEDIA_IMAGE_SIZES){
    const old=record(sizes[size.name]);
    // Payload omits a configured size only when both dimensions are smaller.
    if(width<size.width&&height<size.height){if(old?.filename!=null&&old.filename!=="")return;continue;}
    const name=stem+"-"+size.width+"x"+size.height+ext;
    if(!old||old.filename!==name||old.width!==size.width||old.height!==size.height||old.mimeType!==expected.mimeType||typeof old.filesize!=="number"||!Number.isSafeInteger(old.filesize)||old.filesize<=0)return;
    out.push({name,bytes:old.filesize});
  }
  if(new Set(out.map(x=>x.name)).size!==out.length)return;
  return out;
}

function derivativeOwnedOrMissing(filename:string,bytes:number,mediaRoot:string):boolean {
  if(!safeName(filename))return false;
  try {const current=lstatSync(path.join(mediaRoot,filename));return current.isFile()&&!current.isSymbolicLink()&&current.nlink===1&&current.size===bytes;}
  catch(error){return (error as NodeJS.ErrnoException).code==="ENOENT";}
}

/** No other Media row may own any original or derivative name. */
export function restoreCollisionWhere(id:number|string,names:string[]):Where {
  return {and:[{id:{not_equals:id}},{or:[{filename:{in:names}},...MEDIA_IMAGE_SIZES.map(size=>({["sizes."+size.name+".filename"]:{in:names}}))]}]};
}

export function scopedRestoreUpdateArgs<T extends object>(args:T,verified:VerifiedRestore|null):T {
  if(!verified)return args;
  const row=record(args),data=record(row?.data);if(!data)throw Error("Expected verified restore update data");
  return {...args,overwriteExistingFiles:true,data:{...data,...verified}};
}

export async function verifyPrivilegedMissingMediaRestore(args:unknown,req:PayloadRequest):Promise<VerifiedRestore|null> {
  const update=record(args), incoming=record(update?.data), id=update?.id;
  if(!incoming||!req.file||!((typeof id==="number"&&Number.isSafeInteger(id)&&id>0)||(typeof id==="string"&&/^[1-9]\d*$/.test(id))))return null;
  const expected=approvedRestore(incoming.ownerMediaId);
  if(!expected)return null;
  try {
    const existing=record(await req.payload.findByID({collection:"media",id,depth:0,overrideAccess:true,req}));
    if(!existing||String(existing.id)!==String(id)||!sameStoredFile(existing.filename,expected))return null;
    const mediaRoot=path.resolve(process.env.PAYLOAD_ROOT?.trim()||process.cwd(),"public/media");
    if(!matchesApprovedMissingRestore({expected,existing,incoming,file:req.file,storedFileMissing:missingOriginal(existing.filename as string,mediaRoot)}))return null;
    // Do not combine missing-file restore with requested crop or a different focal point.
    if(req.query?.uploadEdits!=null || incoming.focalX!=null&&incoming.focalX!==existing.focalX || incoming.focalY!=null&&incoming.focalY!==existing.focalY)return null;
    const file=record(req.file);if(!file||!Buffer.isBuffer(file.data))return null;
    const dimensions=await sharp(file.data).metadata();
    if(dimensions.orientation&&dimensions.orientation!==1||dimensions.pages&&dimensions.pages!==1||
       (expected.mimeType==="image/webp"?dimensions.format!=="webp":dimensions.format!=="jpeg")||!dimensions.width||!dimensions.height)return null;
    const derivatives=verifiedDerivativeNames(existing,expected,dimensions.width,dimensions.height);if(!derivatives)return null;
    if(derivatives.some(size=>!derivativeOwnedOrMissing(size.name,size.bytes,mediaRoot)))return null;
    const names=[expected.filename,...derivatives.map(size=>size.name)];
    const conflicts=await req.payload.find({collection:"media",where:restoreCollisionWhere(id,names),depth:0,limit:1,overrideAccess:true,req,select:{filename:true}});
    if(conflicts.totalDocs!==0||conflicts.docs.length!==0)return null;
    const fx=existing.focalX,fy=existing.focalY;
    if(fx==null&&fy==null)return {};
    if(typeof fx!=="number"||typeof fy!=="number"||!Number.isFinite(fx)||!Number.isFinite(fy)||fx<=0||fy<=0||fx>100||fy>100)return null;
    return {focalX:fx,focalY:fy};
  }catch{return null;}
}
