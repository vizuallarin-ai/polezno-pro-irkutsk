import {parseNativeLeadId} from "./native-id";
import { LEAD_SOURCE_OPTIONS } from "../content-labels";
import { REQUEST_TYPE_OPTIONS } from "../leads-constants";
import { LEAD_STATUS_VALUES, OWNER_TIMEZONE } from "./crm";

export const CRM_QUEUE_BUCKETS = [
  { value: "all", label: "Все" }, { value: "overdue", label: "Просрочено" },
  { value: "new", label: "Новые" }, { value: "today", label: "На сегодня" },
  { value: "unscheduled", label: "Без следующего шага" },
  { value: "in_progress", label: "Нужно связаться" }, { value: "replied", label: "Обсуждение" },
  { value: "booked", label: "Забронировано" }, { value: "closed", label: "Завершено" },
  { value: "declined", label: "Отказ" }, { value: "spam", label: "Спам" },
] as const;
export const CRM_QUEUE_PERIODS = [{value:"all",label:"Весь период"},{value:"7",label:"7 дней"},{value:"30",label:"30 дней"}] as const;
export const CRM_REQUEST_TYPES = REQUEST_TYPE_OPTIONS;
export const CRM_SOURCES = LEAD_SOURCE_OPTIONS;
export const CRM_PAGE_SIZE = 20;
export const CRM_HISTORY_SIZE = 20;
const MAX_PAGE = 10000;
export type CrmQueueBucket = typeof CRM_QUEUE_BUCKETS[number]["value"];
export type CrmQueueFilters = {bucket:CrmQueueBucket;requestType:string;source:string;assignee:string;period:string;page:number};
export const DEFAULT_CRM_FILTERS:CrmQueueFilters = {bucket:"all",requestType:"all",source:"all",assignee:"all",period:"all",page:1};
export type CrmReadQuery = {mode:"queue";filters:CrmQueueFilters}|{mode:"detail";leadId:number;historyPage:number};
const asPositiveInt=(raw:string|null,max=Number.MAX_SAFE_INTEGER):number|null=>raw!==null&&/^[1-9]\d*$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)<=max?Number(raw):null;
const inOptions=(value:string,options:readonly {value:string}[])=>options.some(x=>x.value===value);
export function parseCrmReadQuery(params:URLSearchParams,role:"admin"|"coordinator"):CrmReadQuery|null{
 const detail=params.has("leadId");
 const allowed=detail?["leadId","historyPage"]:["bucket","requestType","source","assignee","period","page"];
 if([...params.keys()].some(key=>!allowed.includes(key)||params.getAll(key).length!==1))return null;
 if(detail){const leadId=parseNativeLeadId(params.get("leadId"));const historyPage=asPositiveInt(params.get("historyPage")??"1",MAX_PAGE);return leadId&&historyPage?{mode:"detail",leadId,historyPage}:null;}
 const bucket=params.get("bucket")??"all",requestType=params.get("requestType")??"all",source=params.get("source")??"all",assignee=params.get("assignee")??"all",period=params.get("period")??"all",page=asPositiveInt(params.get("page")??"1",MAX_PAGE);
 if(!inOptions(bucket,CRM_QUEUE_BUCKETS)||!["all","unknown"].includes(requestType)&&!inOptions(requestType,CRM_REQUEST_TYPES)||!inOptions(period,CRM_QUEUE_PERIODS)||page===null)return null;
 if(role==="coordinator"?(source!=="all"||!["all","mine","unassigned"].includes(assignee)):(!["all","unknown"].includes(source)&&!inOptions(source,CRM_SOURCES)||!["all","unassigned"].includes(assignee)&&asPositiveInt(assignee)===null))return null;
 return {mode:"queue",filters:{bucket:bucket as CrmQueueBucket,requestType,source,assignee,period,page}};
}
export function crmQueueParams(filters:CrmQueueFilters):string{
 return new URLSearchParams(Object.entries(filters).map(([k,v])=>[k,String(v)])).toString();
}
export const CRM_QUEUE_STATUS_VALUES=LEAD_STATUS_VALUES;
/** Future operator contact time is explicitly Irkutsk wall time (UTC+8), never browser timezone. */
export function irkutskContactIso(value:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;
 const date=new Date(value+":00+08:00");if(!Number.isFinite(date.getTime()))return null;
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:OWNER_TIMEZONE,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const part=(type:string)=>parts.find(p=>p.type===type)?.value;
 if(`${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`!==value)return null;
 return date.toISOString();
}
