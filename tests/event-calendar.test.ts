import assert from "node:assert/strict";
import test from "node:test";
import {agendaCalendarHref,isCalendarRequested,addCalendarDays,calendarDateLabel,calendarEventDayTime,calendarEventRange,calendarHref,calendarMonthBounds,calendarMonthGroups,calendarMonthLabel,calendarMonthWhere,calendarSelection,calendarWeeks,daysInMonth,eventListWhere,eventsOnDate,formatEventCivilRange,irkutskDay,irkutskMidnight,monthDate,moveCalendarMonth,projectCalendarEvent,validCalendarDay,validCalendarMonth} from "../lib/events/calendar";
const base={id:1,slug:"calendar-qa-event",title:"Вечер в городе",category:"culture",status:"published",startDate:"2026-12-31T16:30:00.000Z",venue:"Городской зал",price:"350 ₽"};
test("Irkutsk current civil day and exact month boundaries, independent of TZ",()=>{
 assert.equal(irkutskDay(new Date("2026-12-31T15:59:59.999Z")),"2026-12-31");
 assert.equal(irkutskDay(new Date("2026-12-31T16:00:00Z")),"2027-01-01");
 assert.equal(irkutskMidnight("2027-01-01"),"2026-12-31T16:00:00.000Z");
 assert.deepEqual(calendarMonthBounds("2028-02"),{start:"2028-01-31T16:00:00.000Z",end:"2028-02-29T16:00:00.000Z",firstDay:"2028-02-01",lastDay:"2028-02-29"});
 // Historical Irkutsk offset differs; must match Intl timezone database, not +08 hardcode.
 const historical=irkutskMidnight("2012-07-01");assert.equal(irkutskDay(new Date(historical)),"2012-07-01");assert.equal(irkutskDay(Date.parse(historical)-1),"2012-06-30");
});
test("Gregorian month grid Monday-first 4/5/6 rows and leap day",()=>{
 assert.equal(daysInMonth("2028-02"),29);assert.equal(daysInMonth("2027-02"),28);
 const four=calendarWeeks("2021-02");assert.equal(four.length,4);assert.equal(four[0][0],"2021-02-01");assert.equal(four.at(-1)!.at(-1),"2021-02-28");
 const six=calendarWeeks("2026-08");assert.equal(six.length,6);assert.deepEqual(six[0],[null,null,null,null,null,"2026-08-01","2026-08-02"]);assert.equal(six.at(-1)![0],"2026-08-31");
 const five=calendarWeeks("2027-01");assert.equal(five.length,5);assert.equal(five.flat().filter(Boolean).length,31);assert(five.every(w=>w.length===7));
 assert.equal(moveCalendarMonth("2026-12",1),"2027-01");assert.equal(moveCalendarMonth("2027-01",-1),"2026-12");assert.equal(moveCalendarMonth("2100-12",1),null);
 assert.equal(monthDate("2027-02",31),"2027-02-28");
 assert.equal(addCalendarDays("2026-12-31",1),"2027-01-01");
});
test("Query selection is strict and date links preserve month/view without PII",()=>{
 const now=new Date("2026-12-31T16:01:00Z");
 assert.deepEqual(calendarSelection({},now),{today:"2027-01-01",month:"2027-01",day:"2027-01-01",view:"auto"});
 assert.deepEqual(calendarSelection({month:["2026-12"],day:"2027-02-30",view:"invalid"},now),calendarSelection({},now));
 assert.equal(calendarSelection({month:"2027-02",day:"2027-01-02"},now).day,"2027-02-01");
 assert.equal(calendarSelection({day:"2027-02-14",view:"list"},now).month,"2027-02");
 assert.equal(calendarHref("2027-01","2027-01-02","list"),"/events?month=2027-01&day=2027-01-02&view=list#event-calendar");
 assert.equal(validCalendarDay("2027-02-29"),false);assert.equal(validCalendarMonth("2027-13"),false);assert.equal(validCalendarMonth("1900-00"),false);
 assert.equal(calendarMonthLabel("2027-01"),"Январь 2027");assert.match(calendarDateLabel("2027-01-01"),/1 января 2027/);
});
test("publication/readiness gate, no invented time, place or price",()=>{
 for(const status of ["draft","hidden","archived"])assert.equal(projectCalendarEvent({...base,status}),null);
 assert.equal(projectCalendarEvent({...base,slug:"demo-calendar-qa"}),null);
 assert.equal(projectCalendarEvent({...base,startDate:"2027-01-01T10:00:00"}),null);
 assert.equal(projectCalendarEvent({...base,startDate:"2027-02-30T10:00:00Z"}),null);
 const event=projectCalendarEvent({...base,venue:undefined,address:"",price:null,startDate:"2027-01-01"})!;
 assert.equal(event.firstDay,"2027-01-01");assert.equal(event.lastDay,"2027-01-01");assert.equal(event.startTime,null);assert.equal(event.endTime,null);
 assert.equal(event.venue,null);assert.equal(event.address,null);assert.equal(event.price,null);assert.equal(calendarEventDayTime(event,"2027-01-01"),null);
 const timed=projectCalendarEvent(base)!;assert.equal(timed.firstDay,"2027-01-01");assert.equal(timed.startTime,"00:30");assert.equal(timed.price,"350 ₽");
});
test("Timed multi-day overlap uses exclusive end, date-only end uses civil day",()=>{
 const crossing=projectCalendarEvent({...base,id:2,startDate:"2026-12-31T14:30:00Z",endDate:"2027-01-01T16:00:00Z"})!;
 assert.equal(crossing.firstDay,"2026-12-31");assert.equal(crossing.lastDay,"2027-01-01");assert.equal(eventsOnDate([crossing],"2027-01-01").length,1);assert.equal(eventsOnDate([crossing],"2027-01-02").length,0);
 assert.equal(calendarEventDayTime(crossing,"2027-01-01"),null);
 const multi=projectCalendarEvent({...base,id:3,startDate:"2027-01-01T15:30:00Z",endDate:"2027-01-01T17:00:00Z"})!;
 assert.equal(multi.firstDay,"2027-01-01");assert.equal(multi.lastDay,"2027-01-02");assert.equal(calendarEventDayTime(multi,"2027-01-01"),"23:30");assert.equal(calendarEventDayTime(multi,"2027-01-02"),"До 01:00");
 const inclusive=projectCalendarEvent({...base,id:4,startDate:"2027-01-01",endDate:"2027-01-03"})!;assert.equal(inclusive.lastDay,"2027-01-03");assert.equal(calendarEventRange(inclusive),"1 - 3 января");
 const invalidEnd=projectCalendarEvent({...base,endDate:"2026-12-01T08:00:00Z"})!;assert.equal(invalidEnd.endDate,null);assert.equal(invalidEnd.lastDay,"2027-01-01");
 const groups=calendarMonthGroups([crossing,multi,inclusive],"2027-01");assert.equal(groups.length,1);assert.equal(groups[0].items.length,3);assert.equal(eventsOnDate([crossing,multi,inclusive],"2027-01-02").length,2);
 assert.match(formatEventCivilRange("2026-12-31T16:30:00Z"),/1 января/);
});
test("Month query overlap and list look at actual dates, not stale isPast",()=>{
 assert.deepEqual(calendarMonthWhere("2027-01"),{and:[{status:{equals:"published"}},{startDate:{less_than:"2027-01-31T16:00:00.000Z"}},{or:[{startDate:{greater_than_equal:"2026-12-31T16:00:00.000Z"}},{endDate:{greater_than:"2026-12-31T16:00:00.000Z"}}]}]});
 const now=new Date("2027-01-01T00:00:00Z"),future=eventListWhere(now,"upcoming"),past=eventListWhere(now,"past");
 assert(!JSON.stringify(future).includes("isPast"));assert(!JSON.stringify(past).includes("isPast"));
 assert.match(JSON.stringify(future),/published/);assert.match(JSON.stringify(past),/less_than_equal/);
});


test("Plain events route is agenda-first; existing calendar links remain explicit",()=>{
 assert.equal(isCalendarRequested({}),false);
 assert.equal(isCalendarRequested({month:"bad",day:["2027-01-04"],view:"bad"}),false);
 assert.equal(isCalendarRequested({view:"calendar"}),true);
 assert.equal(isCalendarRequested({view:"list"}),true);
 assert.equal(isCalendarRequested({month:"2027-01"}),true);
 assert.equal(isCalendarRequested({day:"2027-01-04"}),true);
});
test("Calendar entry opens nearest upcoming Irkutsk event, retains today fallback",()=>{
 const today="2026-12-25";
 const january=[{firstDay:"2027-01-09",lastDay:"2027-01-09"},{firstDay:"2027-01-04",lastDay:"2027-01-04"}];
 assert.equal(agendaCalendarHref(january,today),"/events?month=2027-01&day=2027-01-04&view=calendar");
 assert.equal(agendaCalendarHref([...january,{firstDay:"2026-12-23",lastDay:"2026-12-26"}],today),"/events?month=2026-12&day=2026-12-25&view=calendar");
 assert.equal(agendaCalendarHref([{firstDay:"2026-12-22",lastDay:"2026-12-23"}],today),"/events?month=2026-12&day=2026-12-25&view=calendar");
 assert.equal(agendaCalendarHref([],today),"/events?month=2026-12&day=2026-12-25&view=calendar");
});
