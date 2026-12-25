import type {Where} from "payload";
import {isCmsDocPublicReady} from "@/lib/content-readiness";
import {formatPublicTextFields} from "@/lib/typography/russian";

export const EVENT_TIME_ZONE="Asia/Irkutsk";
const MIN_YEAR=1900,MAX_YEAR=2100;
const DAY_MS=86400000;
const dayFormatter=new Intl.DateTimeFormat("en-CA",{timeZone:EVENT_TIME_ZONE,year:"numeric",month:"2-digit",day:"2-digit"});
const timeFormatter=new Intl.DateTimeFormat("ru-RU",{timeZone:EVENT_TIME_ZONE,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const civilDateFormatter=new Intl.DateTimeFormat("ru-RU",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"});
const civilShortFormatter=new Intl.DateTimeFormat("ru-RU",{timeZone:"UTC",day:"numeric",month:"long"});
const monthFormatter=new Intl.DateTimeFormat("ru-RU",{timeZone:"UTC",month:"long",year:"numeric"});
export type CalendarView="auto"|"calendar"|"list";
export type CalendarSelection={month:string;day:string;view:CalendarView;today:string};

function civilTimestamp(day:string):number{
 const [y,m,d]=day.split("-").map(Number);return Date.UTC(y,m-1,d);
}
function utcDay(ms:number):string{return new Date(ms).toISOString().slice(0,10);}
export function validCalendarDay(value:unknown):value is string{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const year=Number(value.slice(0,4));if(year<MIN_YEAR||year>MAX_YEAR+1)return false;
 return utcDay(civilTimestamp(value))===value;
}
export function validCalendarMonth(value:unknown):value is string{
 if(typeof value!=="string"||!/^\d{4}-\d{2}$/.test(value))return false;
 const year=Number(value.slice(0,4));return year>=MIN_YEAR&&year<=MAX_YEAR&&validCalendarDay(value+"-01");
}
export function irkutskDay(value:Date|number):string{
 const parts=dayFormatter.formatToParts(value);const get=(type:string)=>parts.find(p=>p.type===type)?.value??"";
 return get("year")+"-"+get("month")+"-"+get("day");
}
// First instant of the requested civil day in Asia/Irkutsk. Binary search the
// zone's date instead of assuming today's +08 offset or browser/server TZ.
export function irkutskMidnight(day:string):string{
 if(!validCalendarDay(day))throw new Error("Invalid calendar date");
 const center=civilTimestamp(day);let lo=center-2*DAY_MS,hi=center+2*DAY_MS;
 while(lo<hi){const middle=Math.floor((lo+hi)/2);if(irkutskDay(middle)<day)lo=middle+1;else hi=middle;}
 if(irkutskDay(lo)!==day)throw new Error("Calendar date does not exist in city timezone");
 return new Date(lo).toISOString();
}
export function addCalendarDays(day:string,amount:number):string{
 if(!validCalendarDay(day)||!Number.isInteger(amount))throw new Error("Invalid day");
 return utcDay(civilTimestamp(day)+amount*DAY_MS);
}
function uncheckedNextMonth(month:string,delta:number){
 const [y,m]=month.split("-").map(Number);return utcDay(Date.UTC(y,m-1+delta,1)).slice(0,7);
}
export function moveCalendarMonth(month:string,delta:number):string|null{
 if(!validCalendarMonth(month)||!Number.isInteger(delta))return null;
 const target=uncheckedNextMonth(month,delta);return validCalendarMonth(target)?target:null;
}
export function daysInMonth(month:string):number{
 if(!validCalendarMonth(month))throw new Error("Invalid calendar month");
 const [y,m]=month.split("-").map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate();
}
export function monthDate(month:string,dayNumber:number):string{
 return month+"-"+String(Math.min(Math.max(dayNumber,1),daysInMonth(month))).padStart(2,"0");
}
export function calendarSelection(query:{month?:unknown;day?:unknown;view?:unknown},now=new Date()):CalendarSelection{
 const today=irkutskDay(now);const explicitDay=validCalendarDay(query.day)&&validCalendarMonth(query.day.slice(0,7))?query.day:null;
 const month=validCalendarMonth(query.month)?query.month:explicitDay?.slice(0,7)??today.slice(0,7);
 const day=explicitDay?.startsWith(month+"-")?explicitDay:today.startsWith(month+"-")?today:month+"-01";
 return {month,day,today,view:query.view==="calendar"||query.view==="list"?query.view:"auto"};
}
/** Plain /events is the agenda. Existing valid calendar links remain addressable. */
export function isCalendarRequested(query:{month?:unknown;day?:unknown;view?:unknown}):boolean{
 return query.view==="calendar"||query.view==="list"||validCalendarMonth(query.month)||
  (validCalendarDay(query.day)&&validCalendarMonth(query.day.slice(0,7)));
}
/** Open at the nearest known upcoming civil date, not at an empty month.
 * Ongoing events start at today for this purpose. Explicit month navigation
 * is still handled solely by calendarSelection and never overwritten. */
export function agendaCalendarHref(events:readonly Pick<CalendarEvent,"firstDay"|"lastDay">[],today:string){
 const candidates=events.filter(e=>e.lastDay>=today&&validCalendarMonth(e.firstDay.slice(0,7)))
  .map(e=>e.firstDay<today?today:e.firstDay).filter(validCalendarDay).sort();
 const day=candidates[0]??today;
 return calendarHref(day.slice(0,7),day,"calendar").replace(/#event-calendar$/u,"");
}
export function calendarHref(month:string,day:string,view:CalendarView="auto"){
 const q=new URLSearchParams({month,day});if(view!=="auto")q.set("view",view);
 return "/events?"+q.toString()+"#event-calendar";
}
export function calendarDateLabel(day:string,short=false){
 return (short?civilShortFormatter:civilDateFormatter).format(civilTimestamp(day));
}
export function calendarMonthLabel(month:string){
 const label=monthFormatter.format(civilTimestamp(month+"-01")).replace(/\s*г\.$/u,"");
 return label.charAt(0).toLocaleUpperCase("ru")+label.slice(1);
}
export function calendarWeeks(month:string):(string|null)[][]{
 const first=month+"-01",days=daysInMonth(month);
 const mondayOffset=(new Date(civilTimestamp(first)).getUTCDay()+6)%7;
 const flat:(string|null)[]=Array.from({length:mondayOffset},()=>null);
 for(let n=1;n<=days;n++)flat.push(monthDate(month,n));
 while(flat.length%7)flat.push(null);
 return Array.from({length:flat.length/7},(_,i)=>flat.slice(i*7,i*7+7));
}
export function calendarMonthBounds(month:string){
 const start=month+"-01",next=uncheckedNextMonth(month,1)+"-01";
 return {start:irkutskMidnight(start),end:irkutskMidnight(next),firstDay:start,lastDay:monthDate(month,daysInMonth(month))};
}
/** Include only published records overlapping the selected city month, including
 * a multi-day event begun before it. End at exact midnight is exclusive. */
export function calendarMonthWhere(month:string):Where{
 const {start,end}=calendarMonthBounds(month);
 return {and:[{status:{equals:"published"}},{startDate:{less_than:end}},
 {or:[{startDate:{greater_than_equal:start}},{endDate:{greater_than:start}}]}]};
}
type Instant={ms:number;dateOnly:boolean};
export function parseEventInstant(value:unknown):Instant|null{
 if(validCalendarDay(value))return {ms:Date.parse(irkutskMidnight(value)),dateOnly:true};
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)||!validCalendarDay(value.slice(0,10)))return null;
 const ms=Date.parse(value);return Number.isFinite(ms)?{ms,dateOnly:false}:null;
}
export type CalendarEvent={id:string;slug:string;title:string;category:string|null;venue:string|null;address:string|null;price:string|null;startDate:string;endDate:string|null;firstDay:string;lastDay:string;startTime:string|null;endTime:string|null;endDay:string|null;};
const optionalText=(value:unknown)=>typeof value==="string"&&value.trim()?value.trim():null;
export function projectCalendarEvent(input:object):CalendarEvent|null{
 // Same publication/readiness gate as the existing public event detail.
 if(!isCmsDocPublicReady("event",input))return null;
 const doc=formatPublicTextFields(input) as Record<string,unknown>;
 const title=optionalText(doc.title),slug=optionalText(doc.slug),id=doc.id;
 if(!title||!slug||!["number","string"].includes(typeof id))return null;
 const start=parseEventInstant(doc.startDate);if(!start)return null;
 const end=parseEventInstant(doc.endDate);
 const validEnd=end&&end.ms>=start.ms?end:null;
 const startDay=irkutskDay(start.ms);
 // Date-only ends are civil days; timed ends are exclusive instants.
 const endExclusive=validEnd?.dateOnly?Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(validEnd.ms),1))):validEnd?.ms;
 const lastDay=endExclusive!==undefined&&endExclusive>start.ms?irkutskDay(endExclusive-1):startDay;
 return {id:String(id),slug,title,category:optionalText(doc.category),venue:optionalText(doc.venue),address:optionalText(doc.address),price:optionalText(doc.price),
 startDate:String(doc.startDate),endDate:validEnd?String(doc.endDate):null,firstDay:startDay,lastDay,
 startTime:start.dateOnly?null:timeFormatter.format(start.ms),endTime:validEnd&&!validEnd.dateOnly&&validEnd.ms>start.ms?timeFormatter.format(validEnd.ms):null,
 endDay:validEnd?irkutskDay(validEnd.ms):null};
}
export function calendarEventRange(event:Pick<CalendarEvent,"firstDay"|"lastDay">){
 const {firstDay,lastDay}=event;
 if(firstDay===lastDay)return calendarDateLabel(firstDay,true);
 if(firstDay.slice(0,7)===lastDay.slice(0,7))return Number(firstDay.slice(-2))+" - "+calendarDateLabel(lastDay,true);
 const sameYear=firstDay.slice(0,4)===lastDay.slice(0,4);
 return calendarDateLabel(firstDay,sameYear)+" - "+calendarDateLabel(lastDay,sameYear);
}
export function calendarEventDayTime(event:CalendarEvent,day:string):string|null{
 if(day===event.firstDay){
  if(event.startTime&&event.endTime&&event.endDay===day)return event.startTime+" - "+event.endTime;
  return event.startTime;
 }
 if(day===event.endDay&&event.endTime)return "До "+event.endTime;
 return null;
}
export function eventsOnDate(events:readonly CalendarEvent[],day:string):CalendarEvent[]{
 return events.filter(event=>event.firstDay<=day&&event.lastDay>=day);
}
export function calendarMonthGroups(events:readonly CalendarEvent[],month:string){
 const first=month+"-01",last=monthDate(month,daysInMonth(month));
 const groups=new Map<string,CalendarEvent[]>();
 for(const event of events){
  if(event.firstDay>last||event.lastDay<first)continue;
  const key=event.firstDay<first?first:event.firstDay;
  const list=groups.get(key)||[];list.push(event);groups.set(key,list);
 }
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([day,items])=>({day,items}));
}
/** Existing list display uses the same explicit city date, even if host TZ differs. */
export function formatEventCivilRange(startDate:string,endDate?:string|null):string{
 const start=parseEventInstant(startDate);if(!start)return "";
 const end=parseEventInstant(endDate);const firstDay=irkutskDay(start.ms);
 const lastDay=end&&end.ms>=start.ms?irkutskDay(end.dateOnly?end.ms:end.ms>start.ms?end.ms-1:end.ms):firstDay;
 return calendarEventRange({firstDay,lastDay});
}

/** Page-specific list classification uses actual instants, not stale isPast
 * saved at edit time. Existing discovery/search contracts remain unchanged. */
export function eventListWhere(now:Date,mode:"upcoming"|"past"):Where {
 const at=now.toISOString();
 return mode==="upcoming"
  ? {and:[{status:{equals:"published"}},{or:[{startDate:{greater_than_equal:at}},{endDate:{greater_than:at}}]}]}
  : {and:[{status:{equals:"published"}},{startDate:{less_than:at}},{or:[{endDate:{exists:false}},{endDate:{less_than_equal:at}}]}]};
}
