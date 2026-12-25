import { APIError, type CollectionBeforeChangeHook } from "payload";
import { sql } from "drizzle-orm";
import { canManageContent } from "../access";
import { normalizePlacement, updatePlacement, routeFirstPublication, type FreshnessPlacement } from "@/lib/home-freshness/placement";
type Row = Record<string, unknown>;
const row = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
const group = (value: unknown): FreshnessPlacement | undefined => value == null ? undefined : value as FreshnessPlacement;
function actor(req: Parameters<CollectionBeforeChangeHook>[0]["req"]) {
  const id = req.user?.id;
  return canManageContent({req}) && typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}
function change(old: FreshnessPlacement | undefined, next: FreshnessPlacement | undefined, user: number | undefined, now: Date) {
  try { return updatePlacement(old,next,user,now); }
  catch(error){throw new APIError(error instanceof Error ? error.message : "Некорректное размещение",409);}
}
/** Events have no native versions. Lock actual current row within Payload's existing transaction
 * on every explicit event placement update; never fall back to a separate DB connection.
 */
async function lockedEventPlacement(req: Parameters<CollectionBeforeChangeHook>[0]["req"], id: unknown): Promise<FreshnessPlacement> {
  if(typeof id!=="number"||!Number.isSafeInteger(id))throw new APIError("Не удалось проверить версию размещения",409);
  const txId=await req.transactionID;
  type Locked = { execute: (q: ReturnType<typeof sql>) => Promise<{rows: Row[]}> };
  const adapter=req.payload.db as unknown as {sessions?:Record<string,{db?:Locked}>};
  const tx=txId==null?undefined:adapter.sessions?.[String(txId)]?.db;
  if(!tx)throw new APIError("Не удалось безопасно проверить версию размещения. Повторите позже.",409);
  const result=await tx.execute(sql`SELECT freshness_mode AS mode,freshness_announcement_at AS "announcementAt",
    freshness_pin_order AS "pinOrder",freshness_pin_until AS "pinUntil",freshness_revision AS revision,
    freshness_changed_at AS "changedAt",freshness_changed_by AS "changedBy" FROM events WHERE id=${id} FOR UPDATE`);
  const old=result.rows[0];if(!old)throw new APIError("Запись больше недоступна",409);
  const date=(v:unknown)=>v instanceof Date?v.toISOString():typeof v==="string"?new Date(v).toISOString():null;
  return normalizePlacement({mode:old.mode as FreshnessPlacement["mode"],announcementAt:date(old.announcementAt),pinOrder:old.pinOrder==null?null:Number(old.pinOrder),
    pinUntil:date(old.pinUntil),revision:Number(old.revision??0),changedAt:date(old.changedAt),changedBy:old.changedBy==null?null:Number(old.changedBy)});
}
export const nativeFreshnessHook: CollectionBeforeChangeHook=async({data,originalDoc,operation,collection,req})=>{
 if(!data)return data;
 const now=new Date();
 if(collection.slug==="routes")data.firstPublishedAt=routeFirstPublication(originalDoc?.status,originalDoc?.firstPublishedAt,data.status??originalDoc?.status,operation==="create",now);
 if(!Object.hasOwn(data,"freshness"))return data;
 const old=collection.slug==="events"&&operation==="update" ? await lockedEventPlacement(req,originalDoc?.id) : group(originalDoc?.freshness);
 data.freshness=change(old,group(data.freshness),actor(req),now);
 return data;
};
/** Press rows stay inside versioned PassportPages. Existing row IDs identify edits,
 * and previous placement is preserved if a trusted import edits only source metadata.
 */
export const pressFreshnessHook: CollectionBeforeChangeHook=({data,originalDoc,req})=>{
 if(!data||!Array.isArray(data.mediaCoverage))return data;
 const oldRows=Array.isArray(originalDoc?.mediaCoverage)?originalDoc.mediaCoverage:[];
 const oldById=new Map<unknown,Row>(oldRows.map((item:unknown)=>[row(item).id,row(item)] as const));
 data.mediaCoverage=data.mediaCoverage.map((item:unknown)=>{
  const next=row(item),old=next.id==null?undefined:oldById.get(next.id);
  if(!Object.hasOwn(next,"freshness"))return old?.freshness?{...next,freshness:old.freshness}:next;
  return {...next,freshness:change(group(old?.freshness),group(next.freshness),actor(req),new Date())};
 });
 return data;
};