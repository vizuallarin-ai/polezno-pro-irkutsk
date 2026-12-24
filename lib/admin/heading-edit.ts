import {createHash} from "node:crypto";
import {APIError,createLocalReq,type Payload,type RequestContext,type PayloadRequest,type GlobalBeforeOperationHook,type GlobalBeforeChangeHook,type GlobalAfterChangeHook} from "payload";
import {sql,type SQL} from "drizzle-orm";
import type {User} from "@/payload-types";
import {getAdminPageFields,type RegistryPrincipal} from "./page-field-registry";
import {canonicalHeadingValue,directHeadingEligible,headingDefault,headingRenderedValue,type HeadingSaveCommand,type HeadingSnapshot} from "./heading-edit-contract";
import {isEditorialRole,roleOf,type UserWithRole} from "@/payload/roles";
import {revalidateGlobalAfterChange} from "@/payload/hooks/revalidate";
import {PUBLIC_HEADING_DEFAULTS} from "@/lib/public-headings";

const commandKey=Symbol("public-headings-direct-write");
type InternalCommand=HeadingSaveCommand&{locked:boolean;checked:boolean;beforeValues?:Record<string,string>};
function commandFrom(context:RequestContext):InternalCommand|undefined{
  const cmd=Reflect.get(context,commandKey);
  return cmd&&typeof cmd==="object"?cmd as InternalCommand:undefined;
}
const digest=(s:string)=>createHash("sha256").update(s,"utf8").digest("hex");
export function headingSnapshot(field:string,row:unknown):HeadingSnapshot{
  const value=canonicalHeadingValue(field,row);
  return {field,value,defaultValue:headingDefault(field)!,version:digest(JSON.stringify([field,value])),renderedHash:digest(headingRenderedValue(field,value))};
}
export function canDirectEdit(user:RegistryPrincipal|null|undefined,field:string){
  return directHeadingEligible(getAdminPageFields(user)?.find(f=>f.id===field));
}
export class HeadingConflict extends APIError{
  readonly snapshot:HeadingSnapshot;
  constructor(snapshot:HeadingSnapshot){super("Heading changed",409,{},true);this.snapshot=snapshot;}
}
export class HeadingUnchanged extends APIError{
  readonly snapshot:HeadingSnapshot;
  constructor(snapshot:HeadingSnapshot){super("Heading unchanged",409,{},true);this.snapshot=snapshot;}
}
/** Native update and native full-version restore share this lock before their
 * own originalDoc read. Never use a pooled fallback outside the active tx. */
export async function acquireHeadingWriteLock(req:PayloadRequest,attempts=25){
  const tx=await req.transactionID;
  const session=tx!=null?req.payload.db.sessions?.[String(tx)]:undefined;
  const db=session?.db as {execute?:(query:SQL)=>Promise<unknown>}|undefined;
  if(!db||typeof db.execute!=="function")throw new APIError("Heading transaction unavailable",503,{},true);
  const isolation=await db.execute(sql`SHOW transaction_isolation`);
  if((isolation as {rows?:Array<{transaction_isolation?:string}>}).rows?.[0]?.transaction_isolation!=="read committed")throw new APIError("Heading transaction isolation unavailable",503,{},true);
  for(let i=0;i<attempts;i++){
    const result=await db.execute(sql`SELECT pg_try_advisory_xact_lock(191451205, 20261224) AS acquired`);
    if((result as {rows?:Array<{acquired?:boolean}>}).rows?.[0]?.acquired===true)return;
    if(i+1<attempts)await new Promise(resolve=>setTimeout(resolve,200));
  }
  throw new APIError("Heading write busy",409,{},true);
}
export const lockPublicHeadingsWrite:GlobalBeforeOperationHook=async ({args,context,operation,overrideAccess,req})=>{
  if(operation!=="update"&&operation!=="restoreVersion")return args;
  const command=commandFrom(context);
  if(command){
    const data=args?.data;
    if(operation!=="update"||overrideAccess!==false||!canDirectEdit(req.user as RegistryPrincipal,command.field)||!data||Object.keys(data).length!==1||data[command.field]!==command.value)
      throw new APIError("Invalid heading write scope",403,{},true);
  }
  // Unauthorized native requests reach existing Payload ACL without holding a lock.
  if(overrideAccess||isEditorialRole(roleOf(req.user as UserWithRole))){
    await acquireHeadingWriteLock(req);
    if(command)command.locked=true;
  }
  return args;
};
export function checkHeadingScope(command:InternalCommand,originalDoc:unknown,data:Record<string,unknown>){
  if(!command.locked||command.checked)throw new APIError("Heading lock unavailable",503,{},true);
  const current=headingSnapshot(command.field,originalDoc);
  if(current.version!==command.expected)throw new HeadingConflict(current);
  if(current.value===command.value)throw new HeadingUnchanged(current);
  for(const key of Object.keys(PUBLIC_HEADING_DEFAULTS)){
    if(key!==command.field&&Object.prototype.hasOwnProperty.call(data,key)&&canonicalHeadingValue(key,data)!==canonicalHeadingValue(key,originalDoc))
      throw new APIError("Unexpected heading change",409,{},true);
  }
  command.beforeValues=Object.fromEntries(Object.keys(PUBLIC_HEADING_DEFAULTS).filter(key=>key!==command.field).map(key=>[key,canonicalHeadingValue(key,originalDoc)]));
  command.checked=true;
}
export const comparePublicHeadingWrite:GlobalBeforeChangeHook=({context,originalDoc,data})=>{
  const command=commandFrom(context);
  if(command)checkHeadingScope(command,originalDoc,data);
  return data;
};
/** Native CMS writes keep their existing revalidation hook. Direct saves
 * revalidate from the route only AFTER the explicit transaction commits. */
export const headingAfterChange:GlobalAfterChangeHook=async(args)=>{
  const command=commandFrom(args.context);
  if(command)return args.doc;
  return revalidateGlobalAfterChange(args);
};
export async function readHeading(payload:Payload,user:RegistryPrincipal,field:string){
  if(!canDirectEdit(user,field))throw new APIError("Access denied",403,{},true);
  const select:Record<string,true>={[field]:true};
  const doc=await payload.findGlobal({slug:"public-headings",depth:0,overrideAccess:false,user,select});
  return headingSnapshot(field,doc);
}
export function assertHeadingResult(command:InternalCommand,updated:unknown):HeadingSnapshot{
  if(!command.locked||!command.checked||!command.beforeValues)throw new APIError("Heading write guard unavailable",503,{},true);
  const snapshot=headingSnapshot(command.field,updated);
  if(snapshot.value!==command.value)throw new APIError("Unexpected saved heading",409,{},true);
  for(const [key,value] of Object.entries(command.beforeValues))if(canonicalHeadingValue(key,updated)!==value)throw new APIError("Unrelated heading changed",409,{},true);
  return snapshot;
}
export async function saveHeading(payload:Payload,user:User&{collection?:unknown},input:HeadingSaveCommand):Promise<HeadingSnapshot>{
  if(!canDirectEdit(user,input.field))throw new APIError("Access denied",403,{},true);
  const transactionID=await payload.db.beginTransaction({isolationLevel:"read committed"});
  if(transactionID==null)throw new APIError("Heading transaction unavailable",503,{},true);
  const command:InternalCommand={...input,locked:false,checked:false};
  const context:RequestContext={[commandKey]:command};
  let committed=false;
  try{
    // Explicit outer tx: if context or hook execution is missing, the scoped update
    // and version cannot commit. Payload can roll it back itself on hook failure.
    const req=await createLocalReq({user,context,req:{transactionID}},payload);
    // Do not project the write response: Payload may persist the DB result as a full version.
    const updated=await payload.updateGlobal({slug:"public-headings",data:{[input.field]:input.value},depth:0,user,req,context,overrideAccess:false,overrideLock:false});
    if(!command.locked||!command.checked||!payload.db.sessions?.[String(transactionID)])throw new APIError("Heading write guard unavailable",503,{},true);
    const snapshot=assertHeadingResult(command,updated);
    await payload.db.commitTransaction(transactionID);committed=true;
    return snapshot;
  }finally{if(!committed)await payload.db.rollbackTransaction(transactionID).catch(()=>undefined);}
}
