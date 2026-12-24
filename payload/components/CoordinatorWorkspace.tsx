"use client";
import {useEffect,useState} from "react";
import {REQUEST_TYPE_OPTIONS} from "@/lib/leads-constants";
import styles from "./coordinator-workspace.module.css";
type Lead={id:number;name:string|null;status:string;request_type:string|null;next_contact_at:string|null;created_at:string;coordinator_id:number|null;contact?:string;email?:string;phone?:string;message?:string};
type Entry={id:string;kind:string;actor_id:number;coordinator_id:number|null;next_contact_at:string|null;created_at:string};
type Data={role:"admin"|"coordinator";actorId:number;leads:Lead[];coordinators:{id:number;name:string|null}[]};
const endpoint="/api/admin/coordinator-crm";
const requestLabel=(value:string|null)=>REQUEST_TYPE_OPTIONS.find(option=>option.value===value)?.label||"Обращение";
const contacts=(lead:Lead)=>[...new Set([lead.contact,lead.email,lead.phone].map(value=>value?.trim()).filter(Boolean))].join(" · ");
const labels:Record<string,string>={new:"Новая",in_progress:"Нужно связаться",replied:"Обсуждение",booked:"Бронь",closed:"Завершено",declined:"Отказ",spam:"Спам",claim:"Принята в работу",assign:"Назначена",follow_up:"Назначен контакт",decline:"Отказ",withdraw:"Отозвана"};
const date=(v:string|null)=>v?new Intl.DateTimeFormat("ru-RU",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Irkutsk"}).format(new Date(v)):"Не назначен";
async function get<T>(url:string):Promise<T>{const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error("CRM недоступна");return r.json();}
export function CoordinatorWorkspace(){
 const [data,setData]=useState<Data|null>(null),[detail,setDetail]=useState<{lead:Lead;history:Entry[]}|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[when,setWhen]=useState(""),[assign,setAssign]=useState("");
 async function refresh(){setData(await get<Data>(endpoint));}
 useEffect(()=>{refresh().catch(()=>setError("Не удалось загрузить CRM"));},[]);
 async function open(id:number){setError("");setDetail(null);setWhen("");setAssign("");try{setDetail(await get(endpoint+"?leadId="+id));}catch{setError("Заявка недоступна");}}
 async function command(body:Record<string,unknown>,id:number){setBusy(true);setError("");try{
  const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("command");
  await refresh();await open(id);
 }catch{setError("Действие не выполнено. Обновите список.");}finally{setBusy(false);}}
 const action=(kind:string,extra:Record<string,unknown>={})=>detail&&command({kind,leadId:detail.lead.id,...extra},detail.lead.id);
 return <section aria-labelledby="crm-coordinator-heading" className={styles.workspace} data-crm-workspace>
 <h2 id="crm-coordinator-heading">Заявки и координатор</h2><p>Иркутск · рабочая очередь. Не является системой бронирования или оплаты.</p>
 <button type="button" onClick={()=>refresh().catch(()=>setError("Не удалось загрузить CRM"))}>Обновить очередь</button>
 {error&&<p role="alert">{error}</p>}
 {!data&&!error&&<p role="status">Загрузка CRM…</p>}
 {data&&<ul className={styles.queue}>{data.leads.map(l=><li key={l.id} >
 <strong>{l.name||"Новая заявка"} №{l.id}</strong><span>{labels[l.status]||l.status} · {requestLabel(l.request_type)} · {date(l.created_at)}</span>
 {data.role==="coordinator"&&l.coordinator_id===null?<button disabled={busy} onClick={()=>command({leadId:l.id,kind:"claim"},l.id)}>Взять в работу</button>:<button onClick={()=>open(l.id)}>Карточка</button>}
 </li>)}</ul>}
 {detail&&<article className={styles.detail}><h3>{detail.lead.name} · №{detail.lead.id}</h3>
 <p>{labels[detail.lead.status]||detail.lead.status} · {requestLabel(detail.lead.request_type)}</p><p>{contacts(detail.lead)}</p><p>{detail.lead.message}</p><p>Следующий контакт: {date(detail.lead.next_contact_at)}</p>
 {data?.role==="admin"&&<><label>Координатор <select value={assign} onChange={e=>setAssign(e.target.value)}><option value="">Выбрать</option>{data.coordinators.map(c=><option key={c.id} value={c.id}>{c.name||"Координатор №"+c.id}</option>)}</select></label> <button disabled={busy||!assign} onClick={()=>action("assign",{coordinatorId:Number(assign)})}>Назначить</button></>}
 {!["closed","declined","spam"].includes(detail.lead.status)&&<><p><label>Следующий контакт (ваше локальное время) <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label> <button disabled={busy||!when} onClick={()=>action("follow_up",{nextContactAt:new Date(when).toISOString()})}>Сохранить</button></p>
 <button disabled={busy} onClick={()=>window.confirm("Подтвердить отказ без запроса отзыва?")&&action("decline")}>Отказ</button> <button disabled={busy} onClick={()=>window.confirm("Подтвердить отзыв заявки без запроса отзыва?")&&action("withdraw")}>Отозвана</button></>}
 <h4>История действий</h4>{detail.history.length===0?<p>Нет действий координатора</p>:<ol>{detail.history.map(e=><li key={e.id}>{date(e.created_at)} · {labels[e.kind]} · сотрудник №{e.actor_id}{e.next_contact_at?" · "+date(e.next_contact_at):""}</li>)}</ol>}
 </article>}
 </section>;
}
