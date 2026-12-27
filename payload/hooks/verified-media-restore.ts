import { createHash, randomUUID } from "node:crypto";
import { closeSync, fchmodSync, fsyncSync, linkSync, lstatSync, openSync, realpathSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import path from "node:path";
import type { Payload, Where } from "payload";
import cityManifest from "@/docs/owner-content/licensed-city-media/manifest.json";
import ownerManifest from "@/docs/owner-content/photo-manifest.json";

type Row = Record<string, unknown>;
const record=(value:unknown):Row|undefined=>value && typeof value==="object" && !Array.isArray(value)?value as Row:undefined;
export type ApprovedRestore = {ownerMediaId:string; filename:string; sha256:string; mimeType:string; sourceReference?:string};
// One native geometry contract used by Media config and restore collision checks.
export const MEDIA_IMAGE_SIZES = [{name:"thumbnail",width:400,height:300},{name:"card",width:800,height:600},{name:"hero",width:1920,height:1080}] as const;

/** Only two historical approved missing-file import scripts need in-place
 * restoration. Their immutable input manifest is the proof, not a caller flag.
 * No browser or native upload can use this dedicated importer helper. */
function approvedRestore(ownerMediaId:unknown):ApprovedRestore|undefined {
  if (typeof ownerMediaId!=="string") return;
  const city=cityManifest.photos.find(photo=>photo.id===ownerMediaId);
  if(city)return {ownerMediaId,filename:city.filename,sha256:city.sha256,mimeType:"image/webp",sourceReference:city.sourcePage};
  const owner=ownerManifest.rightsConfirmed===true?ownerManifest.photos.find(photo=>photo.ownerMediaId===ownerMediaId):undefined;
  if(owner)return {ownerMediaId,filename:owner.filename,sha256:owner.sha256,mimeType:"image/jpeg",sourceReference:`owner-content-private/фото на сайт/${owner.filename}`};
}

const safeName=(value:unknown):value is string=>typeof value==="string" && Boolean(value) && value!=="." && value!==".." && !/[\\/\u0000-\u001f\u007f]/u.test(value);
function sameStoredFile(filename:unknown,entry:ApprovedRestore):boolean {
  // Legacy format conversions do not prove that the name will be preserved.
  return safeName(filename) && filename===entry.filename;
}

/** Source identity only. Native WebP may have a different stored size.
 * Selection of an unambiguous exact stored representation is an additional gate. */
export function matchesApprovedMissingRestore(input:{expected:ApprovedRestore;existing:Row;incoming:Row;file:unknown;storedFileMissing:boolean}):boolean {
  const {expected,existing,incoming,storedFileMissing}=input, file=record(input.file);
  if(!storedFileMissing || !file || !Buffer.isBuffer(file.data) || !safeName(expected.filename) ||
    existing.ownerMediaId!==expected.ownerMediaId || incoming.ownerMediaId!==expected.ownerMediaId ||
    !sameStoredFile(existing.filename,expected) || file.name!==expected.filename || file.mimetype!==expected.mimeType ||
    existing.mimeType!==expected.mimeType || typeof existing.filesize!=="number" || !Number.isSafeInteger(existing.filesize) || existing.filesize<=0 ||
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

function derivativeOwnedAndPresent(filename:string,bytes:number,mediaRoot:string):boolean {
  if(!safeName(filename))return false;
  try {const current=lstatSync(path.join(mediaRoot,filename));return current.isFile()&&!current.isSymbolicLink()&&current.nlink===1&&current.size===bytes;}
  catch{return false;}
}

/** No other Media row may own any original or derivative name. */
export function restoreCollisionWhere(id:number|string,names:string[]):Where {
  return {and:[{id:{not_equals:id}},{or:[{filename:{in:names}},...MEDIA_IMAGE_SIZES.map(size=>({["sizes."+size.name+".filename"]:{in:names}}))]}]};
}

/** Exact candidates for historical raw storage and pinned native storage.
 * Payload 3.94.2 classifies WebP as potentially animated and always normalizes it
 * with Sharp animated=true/rotate/toBuffer. No conversion/rotation guess.
 * If two distinct representations match the persisted metadata, fail closed. */
export async function selectStoredOriginal(expected:ApprovedRestore,existing:Row,bytes:Buffer):Promise<{bytes:Buffer;representation:"raw"|"native"}|undefined> {
  if(createHash("sha256").update(bytes).digest("hex")!==expected.sha256)return;
  const dimensions=await sharp(bytes).metadata();
  if(dimensions.orientation&&dimensions.orientation!==1||dimensions.pages&&dimensions.pages!==1||
    (expected.mimeType==="image/webp"?dimensions.format!=="webp":expected.mimeType==="image/jpeg"?dimensions.format!=="jpeg":true)||
    !dimensions.width||!dimensions.height||existing.width!==dimensions.width||existing.height!==dimensions.height)return;
  const raw={bytes,representation:"raw" as const};
  const candidates=[raw] as {bytes:Buffer;representation:"raw"|"native"}[];
  if(expected.mimeType==="image/webp"){
    const normalized=await sharp(bytes,{animated:true}).rotate().toBuffer({resolveWithObject:true});
    if(normalized.info.format!=="webp"||normalized.info.width!==existing.width||normalized.info.height!==existing.height)return;
    if(!normalized.data.equals(bytes))candidates.push({bytes:normalized.data,representation:"native"});
  }
  const matches=candidates.filter(candidate=>candidate.bytes.length===existing.filesize);
  return matches.length===1?matches[0]:undefined;
}

/** Dedicated guarded import operation. Not a CMS endpoint or hook. Never
 * invokes Payload upload (which unlinks/recreates derivative files), and never
 * mutates any row. Only a missing original can be linked into place. Caller
 * must run in an exclusive maintenance window under the existing import
 * target/backup checks; production additionally requires explicit recovery
 * authorization in the importer. Existing derivatives must all be present. */
export async function restoreApprovedMissingOriginal(input:{payload:Payload;root:string;id:number;incoming:Row;file:unknown}):Promise<Row> {
  const {payload,root,id,incoming}=input;
  const expected=approvedRestore(incoming.ownerMediaId),file=record(input.file);
  const fail=()=>{throw Error("Approved missing original recovery refused; metadata or file identity is not proven.");};
  if(!expected||!file||!Buffer.isBuffer(file.data)||!Number.isSafeInteger(id)||id<=0)return fail();
  const bytes=file.data;
  const configuredRoot=realpathSync(path.resolve(process.env.PAYLOAD_ROOT?.trim()||process.cwd()));
  if(realpathSync(path.resolve(root))!==configuredRoot)return fail();
  const mediaRoot=realpathSync(path.join(configuredRoot,"public/media"));
  if(!statSync(mediaRoot).isDirectory())return fail();
  const original=path.join(mediaRoot,expected.filename);
  const readExisting=async()=>record(await payload.findByID({collection:"media",id,depth:0,overrideAccess:true}));
  const existing=await readExisting();
  if(!existing||existing.id!==id||!matchesApprovedMissingRestore({expected,existing,incoming,file,storedFileMissing:missingOriginal(expected.filename,mediaRoot)}))return fail();
  const normalized=await selectStoredOriginal(expected,existing,bytes);
  if(!normalized)return fail();
  const derivatives=verifiedDerivativeNames(existing,expected,existing.width as number,existing.height as number);
  if(!derivatives)return fail();
  const names=[expected.filename,...derivatives.map(size=>size.name)];
  const guard=async()=>{
    const conflicts=await payload.find({collection:"media",where:restoreCollisionWhere(id,names),depth:0,limit:1,overrideAccess:true,select:{filename:true}});
    const current=await readExisting();
    if(conflicts.totalDocs||conflicts.docs.length||JSON.stringify(current)!==JSON.stringify(existing)||
      !missingOriginal(expected.filename,mediaRoot)||derivatives.some(size=>!derivativeOwnedAndPresent(size.name,size.bytes,mediaRoot))||
      realpathSync(path.join(configuredRoot,"public/media"))!==mediaRoot)return fail();
  };
  await guard();
  // Publish only through a same-directory atomic exclusive link. No target is
  // removed or overwritten; a racing pre-existing path fails with EEXIST.
  const temporary=path.join(mediaRoot,`.approved-restore-${randomUUID()}.tmp`);
  let created=false, fd:number|undefined;
  try{
    fd=openSync(temporary,"wx",0o600);created=true;
    writeFileSync(fd,normalized.bytes);fchmodSync(fd,0o644);fsyncSync(fd);closeSync(fd);fd=undefined;
    await guard();
    linkSync(temporary,original);
    const published=lstatSync(original);
    if(!published.isFile()||published.isSymbolicLink()||published.size!==normalized.bytes.length)return fail();
    return existing;
  }finally{
    if(fd!==undefined)closeSync(fd);
    if(created)unlinkSync(temporary);
  }
}
