import { createHash } from "node:crypto";
import { lstatSync, statSync } from "node:fs";
import path from "node:path";
import type { PayloadRequest } from "payload";
import cityManifest from "@/docs/owner-content/licensed-city-media/manifest.json";
import ownerManifest from "@/docs/owner-content/photo-manifest.json";

type Row = Record<string, unknown>;
const record=(value:unknown):Row|undefined=>value && typeof value==="object" && !Array.isArray(value)?value as Row:undefined;
export type ApprovedRestore = {ownerMediaId:string; filename:string; sha256:string; mimeType:string; sourceReference?:string};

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
  return safeName(filename) && (filename===entry.filename || (entry.mimeType==="image/jpeg" && filename===entry.filename.replace(/\.jpe?g$/i,".webp")));
}

/** All conditions must match. The existing original filename must be missing,
 * never overwritten. Old source provenance may not be silently changed. */
export function matchesApprovedMissingRestore(input:{expected:ApprovedRestore;existing:Row;incoming:Row;file:unknown;storedFileMissing:boolean}):boolean {
  const {expected,existing,incoming,storedFileMissing}=input, file=record(input.file);
  if(!storedFileMissing || !file || !Buffer.isBuffer(file.data) || !safeName(expected.filename) ||
    existing.ownerMediaId!==expected.ownerMediaId || incoming.ownerMediaId!==expected.ownerMediaId ||
    !sameStoredFile(existing.filename,expected) || file.name!==expected.filename || file.mimetype!==expected.mimeType ||
    typeof existing.sourceReference!=="string" || !existing.sourceReference || incoming.sourceReference!==existing.sourceReference ||
    (expected.sourceReference && existing.sourceReference!==expected.sourceReference))return false;
  return /^[a-f0-9]{64}$/.test(expected.sha256) && createHash("sha256").update(file.data).digest("hex")===expected.sha256;
}

function missingOriginal(filename:string,mediaRoot:string):boolean {
  if(!safeName(filename))return false;
  try {if(!statSync(mediaRoot).isDirectory())return false;}catch{return false;}
  try {lstatSync(path.join(mediaRoot,filename));return false;}
  catch(error){return (error as NodeJS.ErrnoException).code==="ENOENT";}
}

export async function verifyPrivilegedMissingMediaRestore(args:unknown,req:PayloadRequest):Promise<boolean> {
  const update=record(args), incoming=record(update?.data), id=update?.id;
  if(!incoming||!req.file||!((typeof id==="number"&&Number.isSafeInteger(id)&&id>0)||(typeof id==="string"&&/^[1-9]\d*$/.test(id))))return false;
  const expected=approvedRestore(incoming.ownerMediaId);
  if(!expected)return false;
  try {
    const existing=record(await req.payload.findByID({collection:"media",id,depth:0,overrideAccess:true,req}));
    if(!existing||!sameStoredFile(existing.filename,expected))return false;
    const mediaRoot=path.resolve(process.env.PAYLOAD_ROOT?.trim()||process.cwd(),"public/media");
    return matchesApprovedMissingRestore({expected,existing,incoming,file:req.file,storedFileMissing:missingOriginal(existing.filename as string,mediaRoot)});
  }catch{return false;}
}
