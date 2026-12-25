export const CRM_COMMAND_VERSION=1 as const;
export const CRM_COMMAND_KINDS=["claim","assign","follow_up","decline","withdraw","contact_attempt","contact_received"] as const;
export const CRM_CONTACT_CHANNELS=[{value:"phone",label:"Телефон"},{value:"email",label:"Email"},{value:"telegram",label:"Telegram"},{value:"max",label:"MAX"},{value:"whatsapp",label:"WhatsApp"},{value:"in_person",label:"Лично"},{value:"other",label:"Другое"}] as const;
export const CRM_ATTEMPT_OUTCOMES=[{value:"no_response",label:"Без ответа"},{value:"unavailable",label:"Недоступен"},{value:"message_left",label:"Сообщение оставлено"},{value:"other_attempt",label:"Другая попытка"}] as const;
export type CrmCommandKind=typeof CRM_COMMAND_KINDS[number];
export const CRM_REVISION_PATTERN=/^[a-f0-9]{64}$/;
const KEY_PATTERN=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export type CrmCommand={version:1;leadId:number;kind:CrmCommandKind;commandKey:string;expectedRevision:string;coordinatorId?:number;nextContactAt?:string;occurredAt?:string;channel?:string;outcome?:string;attested?:true};
const validId=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const kindValid=(v:unknown):v is CrmCommandKind=>typeof v==="string"&&(CRM_COMMAND_KINDS as readonly string[]).includes(v);
export function missingCrmPrecondition(value:unknown):boolean{
 return isRecord(value)&&validId(value.leadId)&&kindValid(value.kind)&&["version","commandKey","expectedRevision"].some(k=>!Object.hasOwn(value,k));
}
function canonicalIso(value:unknown):string|null{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value))return null;
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return null;
 const iso=date.toISOString();return iso===(value.length===20?value.slice(0,-1)+".000Z":value)?iso:null;
}
export function parseCrmCommand(value:unknown):CrmCommand|null{
 if(!isRecord(value)||!validId(value.leadId)||!kindValid(value.kind)||value.version!==CRM_COMMAND_VERSION||typeof value.commandKey!=="string"||!KEY_PATTERN.test(value.commandKey)||typeof value.expectedRevision!=="string"||!CRM_REVISION_PATTERN.test(value.expectedRevision))return null;
 const v=value,kind=v.kind as CrmCommandKind,base={version:CRM_COMMAND_VERSION,leadId:v.leadId as number,kind,commandKey:(v.commandKey as string).toLowerCase(),expectedRevision:v.expectedRevision as string};
 const extra=kind==="assign"?["coordinatorId"]:kind==="follow_up"?["nextContactAt"]:kind==="contact_attempt"?["occurredAt","channel","outcome","attested"]:kind==="contact_received"?["occurredAt","channel","attested"]:[];
 const keys=["version","leadId","kind","commandKey","expectedRevision",...extra];if(Object.keys(v).some(k=>!keys.includes(k)))return null;
 if(kind==="assign")return validId(v.coordinatorId)?{...base,coordinatorId:v.coordinatorId}:null;
 if(kind==="follow_up"){const nextContactAt=canonicalIso(v.nextContactAt);return nextContactAt?{...base,nextContactAt}:null;}
 if(kind==="contact_attempt"||kind==="contact_received"){
  const occurredAt=canonicalIso(v.occurredAt);if(!occurredAt||v.attested!==true||typeof v.channel!=="string"||!CRM_CONTACT_CHANNELS.some(x=>x.value===v.channel))return null;
  if(kind==="contact_attempt"&&(typeof v.outcome!=="string"||!CRM_ATTEMPT_OUTCOMES.some(x=>x.value===v.outcome)))return null;
  return {...base,occurredAt,channel:v.channel,outcome:kind==="contact_received"?"customer_response":v.outcome as string,attested:true};
 }
 return base;
}
