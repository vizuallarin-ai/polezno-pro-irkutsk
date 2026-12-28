"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {REQUEST_TYPE_OPTIONS} from "@/lib/leads-constants";
import {OWNER_TIMEZONE} from "@/lib/leads/crm";
import {OWNER_BADGE_CHANNEL} from "@/lib/owner-inbox-badge";
import {ownerLeadFromLocation} from "@/lib/leads/owner-today";
import {CRM_QUEUE_BUCKETS,CRM_QUEUE_PERIODS,CRM_REQUEST_TYPES,CRM_SOURCES,DEFAULT_CRM_FILTERS,crmQueueParams,irkutskContactIso,type CrmQueueFilters} from "@/lib/leads/queue-contract";
import {CRM_COMMAND_VERSION,CRM_CONTACT_CHANNELS,CRM_ATTEMPT_OUTCOMES,type CrmCommandKind} from "@/lib/leads/command-contract";
import styles from "./coordinator-workspace.module.css";
type Lead={id:number;revision:string;name:string|null;status:string;request_type:string|null;next_contact_at:string|null;last_contact_at?:string|null;created_at:string;coordinator_id:number|null;contact?:string;email?:string;phone?:string;message?:string;follow_up?:string};
type Entry={id:string;kind:string;actor_id:number;coordinator_id:number|null;next_contact_at:string|null;created_at:string;previous_status:string|null;current_status:string|null;previous_coordinator_id:number|null;previous_next_contact_at:string|null;previous_last_contact_at:string|null;current_last_contact_at:string|null;occurred_at:string|null;contact_channel:string|null;contact_outcome:string|null;legacy:boolean};
type Data={role:"admin"|"coordinator";actorId:number;leads:Lead[];coordinators:{id:number;name:string|null}[];coordinatorTotal:number;total:number;page:number;pageSize:number;totals:Record<string,number>};
type Detail={lead:Lead;history:Entry[];historyTotal:number;historyPage:number;historyPageSize:number;consent:{request:string;version:string|null;recordedAt:string|null;review:string;marketing:string;partner:string}};
type Pending={leadId:number;body:Record<string,unknown>};
type QueueResult={key:string;revision:number;data:Data|null;error:string};
const endpoint="/api/admin/coordinator-crm";
const requestLabel=(value:string|null)=>REQUEST_TYPE_OPTIONS.find(option=>option.value===value)?.label||"Обращение";
const contacts=(lead:Lead)=>[...new Set([lead.contact,lead.email,lead.phone].map(value=>value?.trim()).filter(Boolean))].join(" · ");
const labels:Record<string,string>={new:"Новая",in_progress:"Нужно связаться",replied:"Обсуждение",booked:"Бронь",closed:"Завершено",declined:"Отказ",spam:"Спам",claim:"Принята в работу",assign:"Назначена",follow_up:"Назначен контакт",decline:"Отказ",withdraw:"Отозвана",contact_attempt:"Попытка связи",contact_received:"Получен ответ"};
const followUpLabel:Record<string,string>={overdue:"Просрочено",today:"На сегодня",unscheduled:"Без следующего шага"};
const date=(v:string|null|undefined)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat("ru-RU",{dateStyle:"short",timeStyle:"short",timeZone:OWNER_TIMEZONE}).format(new Date(v)):"Не назначен";
async function get<T>(url:string,signal?:AbortSignal,ownerId?:number):Promise<T>{const r=await fetch(url,{cache:"no-store",signal,headers:ownerId===undefined?undefined:{"X-Owner-Control-Actor":String(ownerId)}});if(!r.ok)throw Object.assign(Error("CRM недоступна"),{status:r.status});return r.json();}
export function CoordinatorWorkspace({initialBucket="all",ownerId,initialLeadId}: {initialBucket?:CrmQueueFilters["bucket"];ownerId?:number;initialLeadId?:number} = {}){
 const [filters,setFilters]=useState<CrmQueueFilters>(()=>({...DEFAULT_CRM_FILTERS,bucket:initialBucket})),[revision,setRevision]=useState(0),[result,setResult]=useState<QueueResult|null>(null);
 const [ownerAccessDenied,setOwnerAccessDenied]=useState(false);
 const [detail,setDetail]=useState<Detail|null>(null),[detailLoading,setDetailLoading]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false),[when,setWhen]=useState(""),[assign,setAssign]=useState("");
 const detailRequest=useRef<AbortController|null>(null);
 // Only the owner PWA can request auto-open. Retain the target across account
 // revalidation while it is still the active deep-link, not after user navigation.
 const deepLink=useRef(ownerId!==undefined?initialLeadId:undefined);
 const deepLinkHeading=useRef<HTMLHeadingElement|null>(null),deepLinkFocused=useRef(false),queueHeading=useRef<HTMLHeadingElement|null>(null),returnFocus=useRef<HTMLElement|null>(null);
 const queueRequest=useRef<AbortController|null>(null),contextEpoch=useRef(0),suspended=useRef(false),denied=useRef(false),workspaceRef=useRef<HTMLElement|null>(null);
 const inFlight=useRef(false);
 const [pending,setPending]=useState<Pending|null>(null),[staleLead,setStaleLead]=useState<number|null>(null);
 const [contactMode,setContactMode]=useState<"contact_attempt"|"contact_received">("contact_attempt"),[channel,setChannel]=useState(""),[attemptOutcome,setAttemptOutcome]=useState(""),[occurred,setOccurred]=useState(""),[attested,setAttested]=useState(false);
 const mutationBlocked=busy||pending!==null;
 useEffect(()=>{if(ownerId===undefined||!mutationBlocked)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[ownerId,mutationBlocked]);
 const query=crmQueueParams(filters);
 const current=result?.key===query&&result.revision===revision?result:null;
 const data=current?.data??null;
 // Keep filter controls stable while the next page loads; never reuse stale lead rows or counts.
 const optionsData=data??(ownerId===undefined&&!current?result?.data:null);
 const ownerVerified=ownerId===undefined||(!ownerAccessDenied&&Boolean(data?.role==="admin"&&data.actorId===ownerId));
 // Next's native history integration keeps the current queue/filter state, replaces
 // this history entry (so reload cannot reopen), and does not scroll or navigate.
 const clearDeepLink=useCallback(()=>{
  deepLink.current=undefined;
  if(ownerId===undefined)return;
  const url=new URL(window.location.href);
  if(url.pathname!=="/owner-control/inbox"||!url.searchParams.has("leadId"))return;
  url.searchParams.delete("leadId");
  const next=url.pathname+url.search+url.hash;
  try{window.history.replaceState(null,"",next);}catch{window.location.replace(next);}
 },[ownerId]);
 const conceal=useCallback(()=>{
  ++contextEpoch.current;suspended.current=true;
  workspaceRef.current?.setAttribute("data-owner-suspended","true");
  queueRequest.current?.abort();detailRequest.current?.abort();
  setResult(null);setDetail(null);setDetailLoading(false);setError("");setWhen("");setAssign("");setStaleLead(null);setChannel("");setAttemptOutcome("");setOccurred("");setAttested(false);
 },[]);
 // Explicit authorization/context failure is terminal for this mounted owner.
 // Hide synchronously, invalidate every pending read, and never retry under
 // the old actor after focus/visibility/network events.
 const denyOwner=useCallback(()=>{
  denied.current=true;conceal();setPending(null);setStaleLead(null);setBusy(false);setOwnerAccessDenied(true);
  returnFocus.current=null;clearDeepLink();
 },[conceal,clearDeepLink]);
 useEffect(()=>{
  if(ownerId!==undefined&&suspended.current)return;
  const controller=new AbortController();queueRequest.current=controller;
  const epoch=contextEpoch.current;
  void get<Data>(endpoint+"?"+query,controller.signal,ownerId).then(data=>{
   if(controller.signal.aborted||epoch!==contextEpoch.current)return;
   if(ownerId!==undefined&&(data?.role!=="admin"||data.actorId!==ownerId))throw Object.assign(Error("Context"),{status:403});
   setResult({key:query,revision,data,error:""});
  }).catch((e:unknown)=>{
   if(controller.signal.aborted||epoch!==contextEpoch.current)return;
   if(ownerId!==undefined&&(e as {status?:number})?.status===403){denyOwner();return;}
   setResult({key:query,revision,data:null,error:"Не удалось загрузить CRM"});
  });
  return ()=>controller.abort();
 },[query,revision,ownerId,denyOwner]);
 useEffect(()=>{if(ownerId!==undefined&&current&&!suspended.current)workspaceRef.current?.removeAttribute("data-owner-suspended");},[ownerId,current]);
 useEffect(()=>()=>detailRequest.current?.abort(),[]);
 function clearDetail(){clearDeepLink();detailRequest.current?.abort();setDetail(null);setDetailLoading(false);setError("");setWhen("");setAssign("");setStaleLead(null);setChannel("");setAttemptOutcome("");setOccurred("");setAttested(false);}
 function closeDetail(){
  const target=returnFocus.current;
  clearDetail();
  if(ownerId!==undefined){returnFocus.current=null;(target?.isConnected?target:queueHeading.current)?.focus();}
 }
 function change(next:Partial<CrmQueueFilters>){clearDetail();setFilters(prev=>({...prev,...next,page:next.page??1}));}
 function refresh(){clearDetail();setRevision(n=>n+1);}
 useEffect(()=>{
  if(ownerId===undefined)return;
  const validate=()=>{if(denied.current)return;conceal();if(!document.hidden){suspended.current=false;setRevision(n=>n+1);}};
  const visibility=()=>document.hidden?conceal():validate();
  const changed=()=>{denyOwner();window.location.replace("/owner-control/inbox");};
  let channel:BroadcastChannel|undefined;
  if(typeof BroadcastChannel!=="undefined"){try{channel=new BroadcastChannel(OWNER_BADGE_CHANNEL);channel.onmessage=e=>{if(e.data?.kind==="owner-badge-clear"||e.data?.kind==="owner-badge-reconcile")validate();};}catch{}}
  window.addEventListener("irkportal-owner-badge-session-clear",changed);
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",conceal);
  window.addEventListener("pageshow",validate);
  window.addEventListener("focus",validate);
  window.addEventListener("offline",conceal);
  window.addEventListener("online",validate);
  return()=>{channel?.close();window.removeEventListener("irkportal-owner-badge-session-clear",changed);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",conceal);window.removeEventListener("pageshow",validate);window.removeEventListener("focus",validate);window.removeEventListener("offline",conceal);window.removeEventListener("online",validate);};
 },[ownerId,conceal,denyOwner]);
 const open=useCallback(async (id:number,historyPage=1,fromDeepLink=false)=>{
  if(ownerId!==undefined&&(!ownerVerified||suspended.current))return;
  if(!fromDeepLink&&deepLink.current!==id)clearDeepLink();
  const epoch=contextEpoch.current;
  detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;
  setError("");setDetail(null);setDetailLoading(true);setWhen("");setAssign("");setStaleLead(null);setChannel("");setAttemptOutcome("");setOccurred("");setAttested(false);
  try{const item=await get<Detail>(endpoint+"?"+new URLSearchParams({leadId:String(id),historyPage:String(historyPage)}),controller.signal,ownerId);if(!controller.signal.aborted&&epoch===contextEpoch.current){if(ownerId!==undefined&&item?.lead?.id!==id)throw Object.assign(Error("Context"),{status:403});setDetail(item);}}
  catch(e:unknown){if(!controller.signal.aborted&&epoch===contextEpoch.current){
   const status=(e as {status?:number})?.status;
   if(ownerId!==undefined&&status===403){denyOwner();return;}
   setError(ownerId===undefined?"Заявка недоступна":status===404?"Заявка не найдена или недоступна":"Не удалось загрузить карточку. Повторите попытку.");
  }}finally{if(!controller.signal.aborted&&epoch===contextEpoch.current)setDetailLoading(false);}
 },[ownerId,ownerVerified,clearDeepLink,denyOwner]);
 useEffect(()=>{
  if(ownerId===undefined||!ownerVerified||suspended.current||deepLink.current===undefined)return;
  if(ownerLeadFromLocation(new URL(window.location.href))!==deepLink.current){deepLink.current=undefined;return;}
  void open(deepLink.current,1,true);
 },[ownerId,ownerVerified,open]);
 useEffect(()=>{
  if(detail?.lead.id!==deepLink.current||!ownerVerified||deepLinkFocused.current||!deepLinkHeading.current)return;
  deepLinkFocused.current=true;
  deepLinkHeading.current.focus();
 },[detail,ownerVerified]);
 async function execute(attempt:Pending){
  if(inFlight.current||!ownerVerified||suspended.current)return;const epoch=contextEpoch.current;inFlight.current=true;setBusy(true);setPending(attempt);setError("");setStaleLead(null);
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",...(ownerId===undefined?{}:{"X-Owner-Control-Actor":String(ownerId)})},body:JSON.stringify(attempt.body)});
   if(epoch!==contextEpoch.current)return;
   if(r.status===409||r.status===428){setPending(null);clearDetail();setRevision(n=>n+1);setStaleLead(attempt.leadId);setError("Данные изменились. Обновите карточку и подтвердите действие заново.");return;}
   if(ownerId!==undefined&&r.status===403){denyOwner();return;}
   if(r.status===400||r.status===403||r.status===404){setPending(null);clearDetail();setRevision(n=>n+1);setError("Действие недоступно или данные некорректны. Обновите список.");return;}
   if(!r.ok)throw Error("command");
   const reply=await r.json();if(epoch!==contextEpoch.current)return;if(reply.ok!==true)throw Error("command");
   setPending(null);setRevision(n=>n+1);await open(attempt.leadId);
  }catch{if(epoch!==contextEpoch.current)return;clearDetail();setError("Результат действия не подтверждён. Можно повторить то же действие без дублирования или обновить карточку.");}
  finally{inFlight.current=false;setBusy(false);}
 }
 function begin(lead:Lead,kind:CrmCommandKind,extra:Record<string,unknown>={}){
  if(mutationBlocked||inFlight.current)return;
  if(!globalThis.crypto?.randomUUID||!lead.revision){setError("Обновите страницу для безопасного выполнения действия.");return;}
  void execute({leadId:lead.id,body:{version:CRM_COMMAND_VERSION,kind,leadId:lead.id,commandKey:crypto.randomUUID(),expectedRevision:lead.revision,...extra}});
 }
 function discardPending(){if(!pending||busy||!ownerVerified||suspended.current)return;const id=pending.leadId;setPending(null);setRevision(n=>n+1);void open(id);}
 const action=(kind:CrmCommandKind,extra:Record<string,unknown>={})=>detail&&begin(detail.lead,kind,extra);
 const occurredIso=irkutskContactIso(occurred);
 const contactIso=irkutskContactIso(when);
 const pages=data?Math.max(1,Math.ceil(data.total/data.pageSize)):1;
 const historyPages=detail?Math.max(1,Math.ceil(detail.historyTotal/detail.historyPageSize)):1;
 return <section aria-labelledby="crm-coordinator-heading" ref={workspaceRef} className={styles.workspace} data-crm-workspace>
  {ownerId!==undefined&&<p className={styles.contextNotice} role="status">{ownerAccessDenied?"Доступ отозван или изменился. Обновите страницу для повторной проверки.":"Проверяем доступ. Без подтверждённой сессии или связи данные недоступны."}</p>}
  <h2 id="crm-coordinator-heading" ref={queueHeading} tabIndex={ownerId!==undefined?-1:undefined}>Заявки и координатор</h2><p>Иркутск · рабочая очередь. Не является системой бронирования или оплаты.</p>
  <div className={styles.toolbar}><button type="button" disabled={mutationBlocked} onClick={refresh}>Обновить очередь</button><span>Время Иркутска (UTC+8)</span></div>
  <fieldset className={styles.filters} disabled={mutationBlocked}><legend>Фильтры очереди</legend>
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
  <div className={styles.summary} aria-label="Счётчики по выбранным фильтрам">{CRM_QUEUE_BUCKETS.filter(b=>["overdue","new","today","unscheduled","booked","all"].includes(b.value)).map(b=><button type="button" key={b.value} disabled={mutationBlocked} aria-pressed={filters.bucket===b.value} onClick={()=>change({bucket:b.value})}>{b.label} <strong>{data?.totals[b.value]??"—"}</strong></button>)}</div>
  {data&&<>
   <p role="status">Найдено: {data.total} · {data.total?`Страница ${data.page} из ${pages}`:"Нет заявок по выбранным фильтрам"}</p>
   {data.leads.length>0&&<ul className={styles.queue}>{data.leads.map(l=><li key={l.id} data-lead-id={l.id}>
    <strong>{l.name||"Новая заявка"} №{l.id}</strong><span>{labels[l.status]||l.status} · {requestLabel(l.request_type)} · {date(l.created_at)}</span>
    {l.follow_up&&followUpLabel[l.follow_up]&&<span className={styles.signal}>{followUpLabel[l.follow_up]}</span>}
    {l.next_contact_at&&<span>Связь: {date(l.next_contact_at)}</span>}
    {data.role==="coordinator"&&l.coordinator_id===null?<button disabled={mutationBlocked} onClick={()=>begin(l,"claim")}>Взять в работу</button>:<button disabled={mutationBlocked} onClick={e=>{if(ownerId!==undefined)returnFocus.current=e.currentTarget;void open(l.id);}}>Карточка</button>}
   </li>)}</ul>}
   {pages>1&&<nav aria-label="Страницы заявок" className={styles.pager}><button disabled={mutationBlocked||data.page<=1} onClick={()=>change({page:data.page-1})}>Предыдущая</button><span>{data.page} / {pages}</span><button disabled={mutationBlocked||data.page>=pages} onClick={()=>change({page:data.page+1})}>Следующая</button></nav>}
  </>}
  {error&&<p role="alert">{error}</p>}
  {pending&&<div className={styles.toolbar}><span>{ownerVerified?"Результат действия не подтверждён. Можно проверить или повторить то же действие.":"Сначала проверяем доступ."}</span><button type="button" disabled={busy||!ownerVerified} onClick={()=>execute(pending)}>Повторить то же действие</button><button type="button" disabled={busy||!ownerVerified} onClick={discardPending}>Обновить вместо повтора</button></div>}
  {staleLead!==null&&<button type="button" disabled={busy} onClick={()=>open(staleLead)}>Обновить карточку</button>}
  {detailLoading&&<p role="status">Загрузка карточки…</p>}
  {detail&&<article className={styles.detail}><h3 ref={deepLinkHeading} tabIndex={ownerId!==undefined?-1:undefined}>{detail.lead.name} · №{detail.lead.id}</h3>
   <button type="button" disabled={mutationBlocked} onClick={closeDetail}>Закрыть карточку</button>
   <p>{labels[detail.lead.status]||detail.lead.status} · {requestLabel(detail.lead.request_type)}</p><p>{contacts(detail.lead)}</p><p>{detail.lead.message}</p><p>Следующий контакт: {date(detail.lead.next_contact_at)}</p><p>Последний контакт: {date(detail.lead.last_contact_at)}</p>
   <section aria-label="Сведения о согласии" className={styles.consent}><h4>Сведения о согласии</h4><p>{detail.consent.request==="recorded_matches_form"?"В записи указано согласие на обработку обращения; данные совпадают с текущей формой, источник не подтверждён.":detail.consent.request==="recorded_unverified"?"В записи отмечено согласие на обработку обращения; источник или версия не подтверждены.":"В записи нет подтверждения согласия на обработку обращения."}</p>{detail.consent.version&&<p>Версия: {detail.consent.version}</p>}{detail.consent.recordedAt&&<p>Дата в записи: {date(detail.consent.recordedAt)}</p>}<p>Отзыв, маркетинг, передача партнёру: отдельное согласие не подтверждено. Это не разрешение на отправку.</p></section>
   {data?.role==="admin"&&<><label>Координатор <select value={assign} onChange={e=>setAssign(e.target.value)}><option value="">Выбрать</option>{data.coordinators.map(c=><option key={c.id} value={c.id}>{c.name||"Координатор №"+c.id}</option>)}</select></label> <button disabled={mutationBlocked||!assign} onClick={()=>action("assign",{coordinatorId:Number(assign)})}>Назначить</button></>}
   {!["closed","declined","spam"].includes(detail.lead.status)&&<><p><label>Следующий контакт (время Иркутска) <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label> <button disabled={mutationBlocked||!contactIso} onClick={()=>contactIso&&action("follow_up",{nextContactAt:contactIso})}>Сохранить</button></p>
    <button disabled={mutationBlocked} onClick={()=>window.confirm("Подтвердить отказ без запроса отзыва?")&&action("decline")}>Отказ</button> <button disabled={mutationBlocked} onClick={()=>window.confirm("Подтвердить отзыв заявки без запроса отзыва?")&&action("withdraw")}>Отозвана</button></>}
   {!["closed","declined","spam"].includes(detail.lead.status)&&<fieldset className={styles.contactEvidence} disabled={mutationBlocked}><legend>Зафиксировать фактическую связь</legend>
    <p>Только запись уже совершённого действия. Не отправляет сообщения, не звонит и не меняет статус заявки.</p>
    <label>Действие<select value={contactMode} onChange={e=>{setContactMode(e.target.value as typeof contactMode);setAttested(false);}}><option value="contact_attempt">Попытка связи</option><option value="contact_received">Получен ответ</option></select></label>
    <label>Канал<select value={channel} onChange={e=>{setChannel(e.target.value);setAttested(false);}}><option value="">Выбрать</option>{CRM_CONTACT_CHANNELS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    {contactMode==="contact_attempt"&&<label>Результат попытки<select value={attemptOutcome} onChange={e=>{setAttemptOutcome(e.target.value);setAttested(false);}}><option value="">Выбрать</option>{CRM_ATTEMPT_OUTCOMES.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
    <label>Когда произошло (время Иркутска)<input type="datetime-local" value={occurred} onChange={e=>{setOccurred(e.target.value);setAttested(false);}}/></label>
    <label className={styles.attestation}><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)}/> Подтверждаю, что действие фактически состоялось.</label>
    <button type="button" disabled={mutationBlocked||!channel||!occurredIso||!attested||(contactMode==="contact_attempt"&&!attemptOutcome)} onClick={()=>occurredIso&&action(contactMode,{occurredAt:occurredIso,channel,attested:true,...(contactMode==="contact_attempt"?{outcome:attemptOutcome}:{})})}>Записать в историю</button>
   </fieldset>}
   <h4>История действий оператора · {detail.historyTotal}</h4><p>Изменения напрямую в обычной карточке CRM могут отсутствовать в этом журнале.</p>{detail.history.length===0?<p>Нет действий координатора</p>:<ol>{detail.history.map(e=><li key={e.id}>{date(e.created_at)} · {labels[e.kind]} · сотрудник №{e.actor_id}{e.occurred_at?" · Факт: "+date(e.occurred_at):""}{e.contact_channel?" · "+(CRM_CONTACT_CHANNELS.find(c=>c.value===e.contact_channel)?.label||"Канал"):""}{e.contact_outcome?" · "+(CRM_ATTEMPT_OUTCOMES.find(o=>o.value===e.contact_outcome)?.label||"Ответ клиента"):""}{e.previous_status&&e.current_status&&e.previous_status!==e.current_status?" · "+labels[e.previous_status]+" → "+labels[e.current_status]:""}{e.next_contact_at?" · Следующий контакт: "+date(e.next_contact_at):""}</li>)}</ol>}
   {historyPages>1&&<nav aria-label="Страницы истории" className={styles.pager}><button disabled={mutationBlocked||detail.historyPage<=1} onClick={()=>open(detail.lead.id,detail.historyPage-1)}>Предыдущая</button><span>{detail.historyPage} / {historyPages}</span><button disabled={mutationBlocked||detail.historyPage>=historyPages} onClick={()=>open(detail.lead.id,detail.historyPage+1)}>Следующая</button></nav>}
  </article>}
 </section>;
}
