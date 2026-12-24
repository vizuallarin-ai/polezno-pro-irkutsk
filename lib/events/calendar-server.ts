import {calendarMonthWhere,projectCalendarEvent,type CalendarEvent} from "@/lib/events/calendar";
export type MonthCalendarData={state:"ready"|"unavailable"|"limited";events:CalendarEvent[]};
const PAGE_SIZE=100,MAX_PAGES=12;
export async function getMonthCalendarEvents(month:string):Promise<MonthCalendarData>{
 if(!process.env.DATABASE_URL)return {state:"unavailable",events:[]};
 try{
  const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
  const events:CalendarEvent[]=[];const seen=new Set<string>();let page=1;
  while(page<=MAX_PAGES){
   const response=await payload.find({collection:"events",where:calendarMonthWhere(month),overrideAccess:false,depth:1,
    page,limit:PAGE_SIZE,sort:["startDate","id"],select:{status:true,title:true,slug:true,category:true,startDate:true,endDate:true,venue:true,address:true,price:true,description:true,coverImage:true}});
   for(const doc of response.docs){const event=projectCalendarEvent(doc);if(event&&!seen.has(event.id)){seen.add(event.id);events.push(event);}}
   if(!response.hasNextPage)return {state:"ready",events};
   page++;
  }
  // Don't claim incomplete counts are comprehensive.
  return {state:"limited",events};
 }catch{return {state:"unavailable",events:[]};}
}

