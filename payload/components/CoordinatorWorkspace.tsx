"use client";
import {useEffect,useRef,useState} from "react";
import {REQUEST_TYPE_OPTIONS} from "@/lib/leads-constants";
import {OWNER_TIMEZONE} from "@/lib/leads/crm";
import {CRM_QUEUE_BUCKETS,CRM_QUEUE_PERIODS,CRM_REQUEST_TYPES,CRM_SOURCES,DEFAULT_CRM_FILTERS,crmQueueParams,irkutskContactIso,type CrmQueueFilters} from "@/lib/leads/queue-contract";
import styles from "./coordinator-workspace.module.css";
type Lead={id:number;name:string|null;status:string;request_type:string|null;next_contact_at:string|null;last_contact_at?:string|null;created_at:string;coordinator_id:number|null;contact?:string;email?:string;phone?:string;message?:string;follow_up?:string};
type Entry={id:string;kind:string;actor_id:number;coordinator_id:number|null;next_contact_at:string|null;created_at:string};
type Data={role:"admin"|"coordinator";actorId:number;leads:Lead[];coordinators:{id:number;name:string|null}[];coordinatorTotal:number;total:number;page:number;pageSize:number;totals:Record<string,number>};
type Detail={lead:Lead;history:Entry[];historyTotal:number;historyPage:number;historyPageSize:number};
type QueueResult={key:string;revision:number;data:Data|null;error:string};
const endpoint="/api/admin/coordinator-crm";
const requestLabel=(value:string|null)=>REQUEST_TYPE_OPTIONS.find(option=>option.value===value)?.label||"Обращение";
const contacts=(lead:Lead)=>[...new Set([lead.contact,lead.email,lead.phone].map(value=>value?.trim()).filter(Boolean))].join(" · ");
const labels:Record<string,string>={new:"Новая",in_progress:"Нужно связаться",replied:"Обсуждение",booked:"Бронь",closed:"Завершено",declined:"Отказ",spam:"Спам",claim:"Принята в работу",assign:"Назначена",follow_up:"Назначен контакт",decline:"Отказ",withdraw:"Отозвана"};
const followUpLabel:Record<string,string>={overdue:"Просрочено",today:"На сегодня",unscheduled:"Без следующего шага"};
const date=(v:string|null|undefined)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat("ru-RU",{dateStyle:"short",timeStyle:"short",timeZone:OWNER_TIMEZONE}).format(new Date(v)):"Не назначен";
async function get<T>(url:string,signal?:AbortSignal):Promise<T>{const r=await fetch(url,{cache:"no-store",signal});if(!r.ok)throw Error("CRM недоступна");return r.json();}
export function CoordinatorWorkspace(){
 const [filters,setFilters]=useState<CrmQueueFilters>(DEFAULT_CRM_FILTERS),[revision,setRevision]=useState(0),[result,setResult]=useState<QueueResult|null>(null);
 const [detail,setDetail]=useState<Detail|null>(null),[detailLoading,setDetailLoading]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false),[when,setWhen]=useState(""),[assign,setAssign]=useState("");
 const detailRequest=useRef<AbortController|null>(null);
 const query=crmQueueParams(filters);
 const current=result?.key===query&&result.revision===revision?result:null;
 const data=current?.data??null;
 // Keep filter controls stable while the next page loads; never reuse stale lead rows or counts.
 const optionsData=data??(!current?result?.data:null);
 useEffect(()=>{
  const controller=new AbortController();
  void get<Data>(endpoint+"?"+query,controller.signal).then(data=>{if(!controller.signal.aborted)setResult({key:query,revision,data,error:""});}).catch(()=>{if(!controller.signal.aborted)setResult({key:query,revision,data:null,error:"Не удалось загрузить CRM"});});
  return ()=>controller.abort();
 },[query,revision]);
 useEffect(()=>()=>detailRequest.current?.abort(),[]);
 function clearDetail(){detailRequest.current?.abort();setDetail(null);setDetailLoading(false);setError("");setWhen("");setAssign("");}
 function change(next:Partial<CrmQueueFilters>){clearDetail();setFilters(prev=>({...prev,...next,page:next.page??1}));}
 function refresh(){clearDetail();setRevision(n=>n+1);}
 async function open(id:number,historyPage=1){
  detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;
  setError("");setDetail(null);setDetailLoading(true);setWhen("");setAssign("");
  try{const item=await get<Detail>(endpoint+"?"+new URLSearchParams({leadId:String(id),historyPage:String(historyPage)}),controller.signal);if(!controller.signal.aborted)setDetail(item);}
  catch{if(!controller.signal.aborted)setError("Заявка недоступна");}finally{if(!controller.signal.aborted)setDetailLoading(false);}
 }
 async function command(body:Record<string,unknown>,id:number){
  setBusy(true);setError("");try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("command");
   setRevision(n=>n+1);await open(id);
  }catch{clearDetail();setRevision(n=>n+1);setError("Действие не выполнено. Обновите список.");}finally{setBusy(false);}
 }
 const action=(kind:string,extra:Record<string,unknown>={})=>detail&&command({kind,leadId:detail.lead.id,...extra},detail.lead.id);
 const contactIso=irkutskContactIso(when);
 const pages=data?Math.max(1,Math.ceil(data.total/data.pageSize)):1;
 const historyPages=detail?Math.max(1,Math.ceil(detail.historyTotal/detail.historyPageSize)):1;
 return <section aria-labelledby="crm-coordinator-heading" className={styles.workspace} data-crm-workspace>
  <h2 id="crm-coordinator-heading">Заявки и координатор</h2><p>Иркутск · рабочая очередь. Не является системой бронирования или оплаты.</p>
  <div className={styles.toolbar}><button type="button" disabled={busy} onClick={refresh}>Обновить очередь</button><span>Время Иркутска (UTC+8)</span></div>
  <fieldset className={styles.filters} disabled={busy}><legend>Фильтры очереди</legend>
   <label>Статус / следующий шаг<select value={filters.bucket} onChange={e=>change({bucket:e.target.value as CrmQueueFilters["bucket"]})}>{CRM_QUEUE_BUCKETS.map(b=><option key={b.value} value={b.value}>{b.label}{data?` (${data.totals[b.value]})`:""}</option>)}</select></label>
   <label>Тип заявки<select value={filters.requestType} onChange={e=>change({requestType:e.target.value})}><option value="all">Все типы</option><option value="unknown">Не указан</option>{CRM_REQUEST_TYPES.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
   <label>Период создания<select value={filters.period} onChange={e=>change({period:e.target.value})}>{CRM_QUEUE_PERIODS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
   {optionsData&&<label>Ответственный<select value={filters.assignee} onChange={e=>change({assignee:e.target.value})}><option value="all">Все доступные</option><option value="unassigned">Без назначения</option>{optionsData.role==="coordinator"?<option value="mine">Мои заявки</option>:optionsData.coordinators.map(o=><option key={o.id} value={String(o.id)}>{o.name||"Координатор №"+o.id}</option>)}</select></label>}
   {optionsData?.role==="admin"&&optionsData.coordinatorTotal>optionsData.coordinators.length&&<p>В списке первые {optionsData.coordinators.length} из {optionsData.coordinatorTotal} координаторов.</p>}
   {optionsData?.role==="admin"&&<label>Источник<select value={filters.source} onChange={e=>change({source:e.target.value})}><option value="all">Все источники</option><option value="unknown">Не указан</option>{CRM_SOURCES.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
   <button type="button" onClick={()=>change(DEFAULT_CRM_FILTERS)}>Сбросить фильтры</button>
  </fieldset>
  {current?.error&&<p role="alert">{current.error}. Счётчики недоступны.</p>}
  {!current&&<p role="status">Загрузка CRM…</p>}
  <div className={styles.summary} aria-label="Счётчики по выбранным фильтрам">{CRM_QUEUE_BUCKETS.filter(b=>["overdue","new","today","unscheduled","booked","all"].includes(b.value)).map(b=><button type="button" key={b.value} disabled={busy} aria-pressed={filters.bucket===b.value} onClick={()=>change({bucket:b.value})}>{b.label} <strong>{data?.totals[b.value]??"—"}</strong></button>)}</div>
  {data&&<>
   <p role="status">Найдено: {data.total} · {data.total?`Страница ${data.page} из ${pages}`:"Нет заявок по выбранным фильтрам"}</p>
   {data.leads.length>0&&<ul className={styles.queue}>{data.leads.map(l=><li key={l.id} data-lead-id={l.id}>
    <strong>{l.name||"Новая заявка"} №{l.id}</strong><span>{labels[l.status]||l.status} · {requestLabel(l.request_type)} · {date(l.created_at)}</span>
    {l.follow_up&&followUpLabel[l.follow_up]&&<span className={styles.signal}>{followUpLabel[l.follow_up]}</span>}
    {l.next_contact_at&&<span>Связь: {date(l.next_contact_at)}</span>}
    {data.role==="coordinator"&&l.coordinator_id===null?<button disabled={busy} onClick={()=>command({leadId:l.id,kind:"claim"},l.id)}>Взять в работу</button>:<button disabled={busy} onClick={()=>open(l.id)}>Карточка</button>}
   </li>)}</ul>}
   {pages>1&&<nav aria-label="Страницы заявок" className={styles.pager}><button disabled={busy||data.page<=1} onClick={()=>change({page:data.page-1})}>Предыдущая</button><span>{data.page} / {pages}</span><button disabled={busy||data.page>=pages} onClick={()=>change({page:data.page+1})}>Следующая</button></nav>}
  </>}
  {error&&<p role="alert">{error}</p>}
  {detailLoading&&<p role="status">Загрузка карточки…</p>}
  {detail&&<article className={styles.detail}><h3>{detail.lead.name} · №{detail.lead.id}</h3>
   <button type="button" disabled={busy} onClick={clearDetail}>Закрыть карточку</button>
   <p>{labels[detail.lead.status]||detail.lead.status} · {requestLabel(detail.lead.request_type)}</p><p>{contacts(detail.lead)}</p><p>{detail.lead.message}</p><p>Следующий контакт: {date(detail.lead.next_contact_at)}</p><p>Последний контакт: {date(detail.lead.last_contact_at)}</p>
   {data?.role==="admin"&&<><label>Координатор <select value={assign} onChange={e=>setAssign(e.target.value)}><option value="">Выбрать</option>{data.coordinators.map(c=><option key={c.id} value={c.id}>{c.name||"Координатор №"+c.id}</option>)}</select></label> <button disabled={busy||!assign} onClick={()=>action("assign",{coordinatorId:Number(assign)})}>Назначить</button></>}
   {!["closed","declined","spam"].includes(detail.lead.status)&&<><p><label>Следующий контакт (время Иркутска) <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label> <button disabled={busy||!contactIso} onClick={()=>contactIso&&action("follow_up",{nextContactAt:contactIso})}>Сохранить</button></p>
    <button disabled={busy} onClick={()=>window.confirm("Подтвердить отказ без запроса отзыва?")&&action("decline")}>Отказ</button> <button disabled={busy} onClick={()=>window.confirm("Подтвердить отзыв заявки без запроса отзыва?")&&action("withdraw")}>Отозвана</button></>}
   <h4>История действий · {detail.historyTotal}</h4>{detail.history.length===0?<p>Нет действий координатора</p>:<ol>{detail.history.map(e=><li key={e.id}>{date(e.created_at)} · {labels[e.kind]} · сотрудник №{e.actor_id}{e.next_contact_at?" · "+date(e.next_contact_at):""}</li>)}</ol>}
   {historyPages>1&&<nav aria-label="Страницы истории" className={styles.pager}><button disabled={busy||detail.historyPage<=1} onClick={()=>open(detail.lead.id,detail.historyPage-1)}>Предыдущая</button><span>{detail.historyPage} / {historyPages}</span><button disabled={busy||detail.historyPage>=historyPages} onClick={()=>open(detail.lead.id,detail.historyPage+1)}>Следующая</button></nav>}
  </article>}
 </section>;
}
