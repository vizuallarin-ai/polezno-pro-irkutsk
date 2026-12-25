"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState,type KeyboardEvent} from "react";
import {ArrowLeft,ArrowRight,CalendarDays,List,MapPin,Clock3} from "lucide-react";
import {EVENT_CATEGORY_LABELS} from "@/lib/content-labels";
import {buildContactHref} from "@/lib/cta-constants";
import {addCalendarDays,calendarDateLabel,calendarEventDayTime,calendarEventRange,calendarHref,daysInMonth,calendarMonthGroups,calendarMonthLabel,calendarWeeks,eventsOnDate,monthDate,moveCalendarMonth,validCalendarMonth,type CalendarEvent,type CalendarSelection} from "@/lib/events/calendar";
import type {MonthCalendarData} from "@/lib/events/calendar-server";
import styles from "./event-calendar.module.css";

const weekdays=[["Пн","Понедельник"],["Вт","Вторник"],["Ср","Среда"],["Чт","Четверг"],["Пт","Пятница"],["Сб","Суббота"],["Вс","Воскресенье"]];
function EventItem({event,day,showRange=false}:{event:CalendarEvent;day:string;showRange?:boolean}){
 const time=calendarEventDayTime(event,day);
 const category=event.category?EVENT_CATEGORY_LABELS[event.category]:null;
 return <li className={styles.eventItem}>
  <Link href={"/events/"+encodeURIComponent(event.slug)} className={styles.eventLink}>
   <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
    {showRange&&<span>{calendarEventRange(event)}</span>}
    {time&&<span className="inline-flex items-center gap-1"><Clock3 size={14} aria-hidden="true"/>{time}</span>}
    {category&&<span>{category}</span>}
   </div>
   <span className="font-medium text-base text-foreground">{event.title}</span>
   {(event.venue||event.address)&&<span className="text-sm text-muted-foreground inline-flex items-start gap-1.5"><MapPin size={14} className="shrink-0 mt-0.5" aria-hidden="true"/>{[event.venue,event.address].filter(Boolean).join(", ")}</span>}
   {event.price&&<span className="text-sm font-medium">{event.price}</span>}
   <span className={styles.details}>Подробнее <ArrowRight size={14} aria-hidden="true"/></span>
  </Link>
 </li>;
}
export function EventCalendar({selection,data}:{selection:CalendarSelection;data:MonthCalendarData}){
 const {month,day,today,view}=selection;
 const router=useRouter();const [focusState,setFocusState]=useState({selected:day,focused:day});
 // Reset roving focus when the selected date changes, without cascading effect renders.
 if(focusState.selected!==day)setFocusState({selected:day,focused:day});
 const focused=focusState.selected===day?focusState.focused:day;
 const setFocused=(date:string)=>setFocusState({selected:day,focused:date});
 const pendingFocus=useRef(false);const days=useRef(new Map<string,HTMLAnchorElement>());
 const weeks=calendarWeeks(month);const bounds={firstDay:month+"-01",lastDay:monthDate(month,daysInMonth(month))};
 const selected=eventsOnDate(data.events,day);const groups=calendarMonthGroups(data.events,month);
 const prev=moveCalendarMonth(month,-1),next=moveCalendarMonth(month,1);
 const previousDay=(targetMonth:string)=>monthDate(targetMonth,Number(day.slice(-2)));
 useEffect(()=>{
  if(pendingFocus.current){pendingFocus.current=false;days.current.get(day)?.focus();}
 },[month,day]);
 function handleKeys(event:KeyboardEvent<HTMLAnchorElement>,date:string){
  const weekday=(new Date(date+"T00:00:00Z").getUTCDay()+6)%7;
  let target:string|null=null;
  switch(event.key){
   case "ArrowLeft":target=addCalendarDays(date,-1);break;
   case "ArrowRight":target=addCalendarDays(date,1);break;
   case "ArrowUp":target=addCalendarDays(date,-7);break;
   case "ArrowDown":target=addCalendarDays(date,7);break;
   case "Home":target=addCalendarDays(date,-weekday);break;
   case "End":target=addCalendarDays(date,6-weekday);break;
   case "PageUp":case "PageDown":{
    const newMonth=moveCalendarMonth(month,event.key==="PageUp"?-1:1);
    if(newMonth)target=monthDate(newMonth,Number(date.slice(-2)));break;
   }
   case " ":event.preventDefault();event.currentTarget.click();return;
   default:return;
  }
  event.preventDefault();
  if(!target)return;
  const targetMonth=target.slice(0,7);
  if(!validCalendarMonth(targetMonth))return;
  if(targetMonth!==month){
   pendingFocus.current=true;router.push(calendarHref(targetMonth,target,view),{scroll:false});
  }else{setFocused(target);days.current.get(target)?.focus();}
 }
 const tabDay=focused.startsWith(month+"-")?focused:day;
 return <section id="event-calendar" data-calendar-state={data.state} data-calendar-view={view} className={styles.calendar} aria-labelledby="event-calendar-title">
  <header className={styles.header}>
   <div>
    <p className="type-caption uppercase tracking-[0.12em] text-muted-foreground mb-2">Афиша города · время Иркутска</p>
    <h2 id="event-calendar-title" className="type-h2 text-foreground">Календарь событий</h2>
    <p className="text-sm text-muted-foreground mt-2 max-w-xl">Выберите дату и узнайте, какие события на неё опубликованы.</p>
   </div>
   <Link href={buildContactHref({intent:"event",sourceBlock:"event-calendar"})} className="sh-button sh-button--secondary">Обсудить мероприятие</Link>
  </header>
  <div className={styles.toolbar}>
   <nav className={styles.monthNav} aria-label="Выбор месяца">
    {prev?<Link prefetch={false} href={calendarHref(prev,previousDay(prev),view)} scroll={false} className={styles.navButton} aria-label="Предыдущий месяц"><ArrowLeft size={19} aria-hidden="true"/></Link>:<span className={styles.navButton} aria-hidden="true"><ArrowLeft size={19}/></span>}
    <h3 className={styles.monthTitle} aria-live="polite">{calendarMonthLabel(month)}</h3>
    {next?<Link prefetch={false} href={calendarHref(next,previousDay(next),view)} scroll={false} className={styles.navButton} aria-label="Следующий месяц"><ArrowRight size={19} data-ui-icon="" aria-hidden="true"/></Link>:<span className={styles.navButton} aria-hidden="true"><ArrowRight size={19}/></span>}
   </nav>
   <div className={styles.tools}>
    <Link prefetch={false} href={calendarHref(today.slice(0,7),today,view)} scroll={false} className={styles.todayButton}>Сегодня</Link>
    <nav className={styles.views} aria-label="Вид календаря">
     <Link prefetch={false} href={calendarHref(month,day,"calendar")} scroll={false} className={styles.viewButton} data-mode="calendar" aria-current={view==="calendar"?"page":undefined}><CalendarDays size={16} aria-hidden="true"/><span>Календарь</span></Link>
     <Link prefetch={false} href={calendarHref(month,day,"list")} scroll={false} className={styles.viewButton} data-mode="list" aria-current={view==="list"?"page":undefined}><List size={17} aria-hidden="true"/><span>Список</span></Link>
    </nav>
   </div>
  </div>
  {data.state==="unavailable"?<p className={styles.notice} role="status">Не удалось загрузить календарь. Попробуйте обновить страницу позже.</p>:<>
   {data.state==="limited"&&<p className={styles.notice} role="status">Показана часть опубликованных событий месяца. Список может быть неполным.</p>}
   <div className={styles.gridPanel}>
    <div role="grid" aria-label={calendarMonthLabel(month)} className={styles.grid}>
     <div className={styles.week} role="row">{weekdays.map(([short,full])=><div role="columnheader" key={short} aria-label={full} className={styles.weekday}>{short}</div>)}</div>
     {weeks.map((week,index)=><div role="row" key={index} className={styles.week}>{week.map((date,col)=>{
      if(!date)return <div role="gridcell" aria-disabled="true" key={"empty-"+col} className={styles.blank}/>;
      const count=eventsOnDate(data.events,date).length;const isSelected=date===day;
      return <div role="gridcell" aria-selected={isSelected} className={styles.cell} key={date}>
       <Link href={calendarHref(month,date,view)} prefetch={false} scroll={false}
        ref={node=>{if(node)days.current.set(date,node);else days.current.delete(date);}}
        tabIndex={date===tabDay?0:-1} onFocus={()=>setFocused(date)} onKeyDown={e=>handleKeys(e,date)}
        aria-current={date===today?"date":undefined} data-date={date} data-count={count} data-selected={isSelected} data-today={date===today}>
        <span className={styles.dayNumber}>{Number(date.slice(-2))}<span className="sr-only">{" "+calendarDateLabel(date).replace(/^\d+\s*/u,"")+(count===0?" События не опубликованы":"")}</span></span>
        {count>0&&<span className={styles.dayCount}><span className="sr-only"> Событий: </span>{count}</span>}
       </Link>
      </div>;
     })}</div>)}
    </div>
    <p className="text-xs text-muted-foreground mt-2"><span aria-hidden="true" className={styles.countLegend}>1</span> Число опубликованных событий</p>
   </div>
   <div className={styles.listPanel}>
    <form action="/events#event-calendar" method="get" className={styles.dateForm}>
      <input type="hidden" name="month" value={month}/><input type="hidden" name="view" value="list"/>
      <label htmlFor="event-calendar-date">Перейти к дате</label>
      <input key={day} id="event-calendar-date" type="date" name="day" min={bounds.firstDay} max={bounds.lastDay} defaultValue={day}/>
      <button type="submit" className={styles.todayButton}>Показать</button>
    </form>
   </div>
   <section className={styles.selected} data-selected-day={day} aria-labelledby="selected-day-title" aria-live="polite">
    <div className={styles.selectedHeader}><h3 id="selected-day-title" className="type-h3">{calendarDateLabel(day)}</h3><span className="text-xs text-muted-foreground">{selected.length>0?"Событий: "+selected.length:"Дата выбрана"}</span></div>
    {selected.length>0?<ul className={styles.events}>{selected.map(event=><EventItem key={event.id} event={event} day={day} showRange={event.firstDay!==event.lastDay}/>)}</ul>:<p className="text-sm text-muted-foreground py-2">{data.state==="limited"?"В загруженной части списка нет событий на эту дату.":"На эту дату события не опубликованы."}</p>}
   </section>
   <div className={styles.listPanel}>
    <h3 className="type-h3 mt-5 mb-3">События месяца</h3>
    {groups.length===0?<p className="text-sm text-muted-foreground">{data.state==="limited"?"В загруженной части нет событий.":"В этом месяце события пока не опубликованы."}</p>:groups.map(group=><section className={styles.listGroup} key={group.day}>
     <h4 className="text-sm font-medium"><Link prefetch={false} scroll={false} href={calendarHref(month,group.day,"list")} className={styles.dateLink}>{calendarDateLabel(group.day,true)}</Link></h4>
     <ul className={styles.events}>{group.items.map(event=><EventItem key={event.id} event={event} day={group.day} showRange/>)}</ul>
    </section>)}
   </div>
  </>}
  <p className="text-xs text-muted-foreground mt-4">Отсутствие событий в афише не означает свободные даты для записи.</p>
 </section>;
}

