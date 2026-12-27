import type { PayloadRequest } from "payload";
import { CONTENT_VERSIONS } from "../versioning";

type Row=Record<string,unknown>;
const record=(x:unknown):Row|undefined=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:undefined;
const instant=(x:unknown)=>typeof x==="string"?Date.parse(x):NaN;
const parentId=(x:unknown)=>record(x)?.id??x;

/** A bounded native history must start at original creation and have no
 * prior published version. Missing/truncated/uncertain history is not proof.
 * Retained histories at the cap cannot prove that old rows were not pruned. */
export function provesNeverPublished(previous:Row,raw:unknown):boolean {
  const page=record(raw), created=instant(previous.createdAt), limit=CONTENT_VERSIONS.maxPerDoc;
  if(!page||!Array.isArray(page.docs)||page.page!==1||page.hasNextPage!==false||
    page.totalDocs!==page.docs.length||!page.docs.length||page.docs.length>=limit||!Number.isFinite(created))return false;
  const ids=new Set<unknown>();let earliest=Infinity;
  for(const entry of page.docs){
    const row=record(entry), version=record(row?.version), when=instant(row?.createdAt);
    if(!row||!version||typeof row.id!=="number"||!Number.isSafeInteger(row.id)||row.id<=0||ids.has(row.id)||
      String(parentId(row.parent))!==String(previous.id)||!Number.isFinite(when)||instant(version.createdAt)!==created||
      !["draft","hidden","archived"].includes(String(version.status))||version.publishedAt!=null&&version.publishedAt!=="")return false;
    ids.add(row.id);earliest=Math.min(earliest,when);
  }
  // Native create/version timestamps can differ slightly within one operation.
  // A legacy version chain starting later than creation is not sufficient.
  return earliest>=created && earliest-created<=60_000;
}

export async function proveFirstPhotoPublication(previous:Row,req:PayloadRequest):Promise<boolean>{
  const id=previous.id;
  if(typeof id!=="number"||!Number.isSafeInteger(id)||id<=0)return false;
  try{
    const history=await req.payload.findVersions({collection:"photos",where:{parent:{equals:id}},page:1,limit:CONTENT_VERSIONS.maxPerDoc,depth:0,overrideAccess:true,req});
    return provesNeverPublished(previous,history);
  }catch{return false;}
}
