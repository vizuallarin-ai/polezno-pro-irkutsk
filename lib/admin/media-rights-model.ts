import { getPhotoLicenseHref } from "@/lib/photo-license";
import { numericId, mediaFileState } from "./page-records";

export type RightsStatus = "unconfirmed" | "review" | "ready";
export type RightsPublication = "published" | "draft" | "catalog" | "global";
export type RightsField = { path: string; kind: "upload" | "lexical" };
export type RightsUse = {
  source: string; recordId: string; label: string; field: string;
  publication: RightsPublication; href: string; mediaId: number | null; occurrences: number;
};
type Row = Record<string, unknown>;
export type PhotoEvidence = {
  id: number; mediaId: number; status: RightsStatus; publication: RightsPublication;
  rightsType: string; permissionConfirmed: boolean; author: string | null;
  sourceLabel: string | null; sourceUrlPresent: boolean; licensePresent: boolean;
  moderationDate: string | null; reasons: string[]; href: string;
};
export type RightsRow = {
  key: string; mediaId: number | null; label: string; visibility: "public" | "private" | "unknown";
  fileSourceRecorded: boolean; status: RightsStatus; reasons: string[];
  mediaHref?: string; evidence: PhotoEvidence[]; evidenceCount: number;
  uses: RightsUse[]; usageCount: number; occurrences: number;
};
export const asRow = (value: unknown): Row =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
export const cleanText = (value: unknown, limit = 160): string =>
  typeof value === "string" ? value.trim().slice(0, limit) : "";
const typedId = (value: unknown): number | null =>
  numericId(typeof value === "object" && value !== null ? asRow(value).id : value);
const GRANT_TYPES = new Set(["own_photo", "user_permission", "public_domain", "licensed"]);

const INVALID_REFERENCE=Symbol("invalid-media-reference");
function pathValues(row: unknown, path: string): unknown[] {
  if(row===INVALID_REFERENCE)return [INVALID_REFERENCE];
  const [head, ...tail] = path.split(".");
  if (!head) return [];
  let values: unknown[];
  if (head.endsWith("[]")) {
    const list = asRow(row)[head.slice(0, -2)];
    values = Array.isArray(list) ? list : list == null ? [] : [INVALID_REFERENCE];
  } else values = [asRow(row)[head]];
  return tail.length ? values.flatMap(value => pathValues(value, tail.join("."))) : values;
}

/** Only Lexical upload nodes referring to the Media collection, not user text,
 * URLs, arbitrary relationships, inline HTML, or external images. */
export function extractLexicalMedia(value: unknown): { ids: Array<number | null>; partial: boolean } {
  const ids: Array<number | null> = [];
  if (value == null) return {ids, partial: false};
  const root = asRow(value).root;
  if (!root || typeof root !== "object") return {ids: [null], partial: false};
  const pending = [root]; let visited = 0;
  while (pending.length && visited < 10000) {
    const node = asRow(pending.pop()); visited++;
    if (node.type === "upload") {
      if (node.relationTo === "media") ids.push(typedId(node.value));
      else if (node.relationTo == null) ids.push(null);
    }
    if (Array.isArray(node.children)) {
      // Bound the walk, including adversarially wide trees.
      if (node.children.length > 10000 || pending.length + node.children.length > 10000) return {ids, partial: true};
      pending.push(...node.children.slice().reverse());
    }
  }
  return {ids, partial: pending.length > 0};
}

export function extractRightsUses(row: Row, fields: readonly RightsField[], record: Omit<RightsUse, "field" | "mediaId" | "occurrences">): {uses: RightsUse[]; partial: boolean} {
  const uses: RightsUse[] = []; let partial = false;
  for (const field of fields) {
    const counts = new Map<number | null, number>();
    const add = (id: number | null) => counts.set(id, (counts.get(id) || 0) + 1);
    const values = pathValues(row, field.path);
    if (values.length > 10000) partial = true;
    for (const value of values.slice(0, 10000)) {
      if (field.kind === "lexical") {
        const res = extractLexicalMedia(value); partial ||= res.partial;
        res.ids.forEach(add);
      } else if (value != null && value !== "") {
        if (Array.isArray(value)) { if(value.length>10000)partial=true; value.slice(0,10000).forEach(item => add(typedId(item))); }
        else add(typedId(value));
      }
    }
    for (const [mediaId, occurrences] of counts) uses.push({...record,field:field.path,mediaId,occurrences});
  }
  return {uses,partial};
}

const validSourceUrl = (value: unknown): boolean => {
  if(typeof value !== "string" || value.length > 2048) return false;
  try { const u=new URL(value); return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password; } catch{return false;}
};
const validDate = (value: unknown, now: Date): string|null => {
  if(typeof value!=="string")return null;
  const n=Date.parse(value);return Number.isFinite(n)&&n<=now.getTime()+300000?new Date(n).toISOString():null;
};

/** Complete recorded metadata is not proof of legal authority. ReviewedAt is a
 * moderation timestamp, never a separately invented rights-verification date. */
export function photoEvidence(row: Row, publication: RightsPublication, now: Date): PhotoEvidence|null {
  const id=numericId(row.id),mediaId=typedId(row.image);
  if(!id||!mediaId)return null;
  const rightsType=cleanText(row.rightsType,40),permissionConfirmed=row.permissionConfirmed===true,
    author=cleanText(row.authorName)||null,sourceLabel=cleanText(row.sourceName)||null,
    sourceUrlPresent=validSourceUrl(row.sourceUrl),license=cleanText(row.licenseText,1000),
    moderationDate=validDate(row.reviewedAt,now);
  const reasons:string[]=[];
  let status:RightsStatus="ready";
  if(!permissionConfirmed){reasons.push("permission-missing");status="unconfirmed";}
  if(!GRANT_TYPES.has(rightsType)){reasons.push("rights-unknown");status="unconfirmed";}
  const review=(reason:string)=>{reasons.push(reason);if(status==="ready")status="review";};
  if(!author)review("author-missing");
  if(!sourceLabel&&!sourceUrlPresent)review("source-missing");
  if(row.moderationStatus!=="approved")review("moderation-incomplete");
  if(!moderationDate)review("moderation-date-missing");
  if(rightsType==="licensed"){
    if(!sourceUrlPresent)review("license-source-missing");
    if(!license)review("license-missing");
    else if(!getPhotoLicenseHref(license))review("license-unrecognized");
  }
  if(rightsType==="public_domain"&&!license)review("basis-missing");
  // A published-state flag or the default own_photo/permission checkboxes alone
  // are not enough to call evidence complete.
  return {id,mediaId,status,publication,rightsType:GRANT_TYPES.has(rightsType)?rightsType:"unknown",
    permissionConfirmed,author,sourceLabel,sourceUrlPresent,licensePresent:!!license,
    moderationDate,reasons,href:"/admin/collections/photos/"+id};
}

const usageKey = (use: RightsUse) => [use.source,use.recordId,use.field,use.publication,use.mediaId??"unknown"].join("|");
export function deduplicateRightsUses(input: readonly RightsUse[]): RightsUse[] {
  const unique=new Map<string,RightsUse>();
  for(const use of input){
    const key=usageKey(use),prev=unique.get(key);
    // Duplicate scans of identical live/draft snapshots should not multiply the
    // occurrence count. Repeated entries inside one array have already counted.
    if(!prev||prev.occurrences<use.occurrences)unique.set(key,use);
  }
  return Array.from(unique.values());
}

export function buildRightsRows(input: {
  uses: readonly RightsUse[]; media: ReadonlyMap<number, Row>; evidence: readonly PhotoEvidence[];
  failedMediaIds: ReadonlySet<number>; evidenceComplete: boolean; evidenceConflicts: ReadonlySet<number>;
}): RightsRow[] {
  const grouped=new Map<string,RightsUse[]>(),photos=new Map<number,PhotoEvidence[]>();
  for(const evidence of input.evidence){
    const list=photos.get(evidence.mediaId)||[];list.push(evidence);photos.set(evidence.mediaId,list);
  }
  for(const use of deduplicateRightsUses(input.uses)){
    const key=use.mediaId==null?"unknown:"+usageKey(use):"media:"+use.mediaId;
    const list=grouped.get(key)||[];list.push(use);grouped.set(key,list);
  }
  const rows: RightsRow[]=[];
  for(const [key,uses] of grouped){
    const mediaId=uses[0].mediaId,media=mediaId==null?undefined:input.media.get(mediaId),evidence=mediaId==null?[]:photos.get(mediaId)||[];
    const reasons=new Set<string>();let status:RightsStatus="ready";
    const review=(reason:string)=>{reasons.add(reason);if(status==="ready")status="review";};
    const unconfirmed=(reason:string)=>{reasons.add(reason);status="unconfirmed";};
    if(mediaId==null)unconfirmed("reference-unknown");
    else if(input.failedMediaIds.has(mediaId))review("media-unavailable");
    else if(!media)unconfirmed("media-missing");
    if(!input.evidenceComplete)review("evidence-incomplete");
    else if(!evidence.length)unconfirmed("photo-evidence-missing");
    if(evidence.some(v=>v.status==="unconfirmed")){
      if(evidence.some(v=>v.status!=="unconfirmed"))review("evidence-disagrees");
      else unconfirmed("rights-unconfirmed");
    }
    if(evidence.some(v=>v.status==="review"))review("photo-review");
    if(mediaId!=null&&input.evidenceConflicts.has(mediaId))review("evidence-disagrees");
    if(evidence.length&&uses.some(use=>use.source!=="photos"||use.field!=="image"||!evidence.some(photo=>String(photo.id)===use.recordId))){
      // A file's attribution/permission record cannot establish a separate use.
      review("cross-use-unverified");
    }
    if(media&&uses.some(use=>use.publication!=="draft")&&mediaFileState(media).file!=="public-ready")review("public-file-not-ready");
    const visibility=media?.visibility==="public"||media?.visibility==="private"?media.visibility:"unknown";
    const label=mediaId==null?"Неопределённая ссылка":visibility==="public"
      ? cleanText(media?.alt)||cleanText(media?.filename)||"Файл #"+mediaId
      : visibility==="private"?"Закрытый файл #"+mediaId:"Файл #"+mediaId;
    rows.push({key,mediaId,label,visibility,fileSourceRecorded:!!cleanText(media?.sourceReference),status,reasons:[...reasons],
      ...(media?{mediaHref:"/admin/collections/media/"+mediaId}:{}),
      evidence:evidence.slice(0,20),evidenceCount:evidence.length,
      uses:uses.slice(0,60),usageCount:uses.length,occurrences:uses.reduce((n,use)=>n+use.occurrences,0)});
  }
  const order:Record<RightsStatus,number>={unconfirmed:0,review:1,ready:2};
  return rows.sort((a,b)=>order[a.status]-order[b.status]||b.occurrences-a.occurrences||(a.mediaId??0)-(b.mediaId??0)||a.key.localeCompare(b.key));
}
