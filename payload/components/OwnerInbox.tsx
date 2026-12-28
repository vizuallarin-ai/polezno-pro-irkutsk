"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { publishOwnerBadge,ownerBadgeStandalone,ownerBadgeDisabled,OWNER_BADGE_EVENT,OWNER_BADGE_CHANNEL } from "@/lib/owner-inbox-badge";
import styles from "./owner-inbox.module.css";
import {ownerInboxLeadHref} from "@/lib/leads/owner-today";

type Event = { leadId: number; createdAt: string; readAt: string | null; label: string; href: string };
type Inbox = { unread: number; events: Event[] };
function dateLabel(date:string){ return new Date(date).toLocaleString("ru-RU", {timeZone:"Asia/Irkutsk",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); }
function ControlEvent({event,pending,ack}:{event:Event;pending:boolean;ack:(id:number)=>void}){
 const unread=!event.readAt;
 return <li className={`${styles.event} ${unread?styles.eventUnread:""}`}>
  <div className={styles.eventBody}><span aria-hidden="true" className={styles.eventIcon}>{unread?"●":"✓"}</span><div><p className={styles.eventTitle}>{event.label}</p><time className={styles.eventDate} dateTime={event.createdAt}>{dateLabel(event.createdAt)}</time></div></div>
  <div className={styles.actions}><a className={styles.link} href={ownerInboxLeadHref(event.leadId)} aria-label={`Открыть заявку от ${dateLabel(event.createdAt)}`}>Открыть <span aria-hidden="true">↗</span></a>
  {unread?<button className={styles.ack} type="button" disabled={pending} onClick={()=>ack(event.leadId)}>Прочитано</button>:<span className={styles.readLabel}>Прочитано</span>}</div>
 </li>;
}

export function OwnerInbox({variant="admin"}:{variant?:"admin"|"control"} = {}) {
  const [data, setData] = useState<Inbox | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [pendingId,setPendingId]=useState<number|null>(null);
  const generation = useRef(0);
  const mounted=useRef(false);
  const badgeSuppressed=useRef(false);
  const badge = useCallback((count: number | null) => {
    void publishOwnerBadge(navigator, badgeSuppressed.current||ownerBadgeDisabled()?null:count, ownerBadgeStandalone());
  }, []);
  const refresh = useCallback(async () => {
    if(!mounted.current)return;
    const token = ++generation.current;setRefreshing(true);
    try {
      const res = await fetch("/api/admin/owner-inbox", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const inbox = await res.json() as Inbox;
      if (token !== generation.current || !mounted.current) return;
      setData(inbox); setFailed(false); badge(inbox.unread);
    } catch { if (token === generation.current && mounted.current) { setData(null); setFailed(true); badge(null); } }
    finally {if(token===generation.current&&mounted.current)setRefreshing(false);}
  }, [badge]);
  useEffect(() => {
    mounted.current=true;
    if(ownerBadgeDisabled())badge(null);
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener("focus", refresh);
    // Closing the installed app or navigating normally preserves the last verified count.
    const invalidate=()=>{++generation.current;};
    const suppress=()=>{badgeSuppressed.current=true;invalidate();badge(null);};
    const reconcile=()=>{badgeSuppressed.current=false;invalidate();void refresh();};
    const preference=()=>{if(ownerBadgeDisabled()){suppress();void refresh();}else reconcile();};
    let channel:BroadcastChannel|undefined;
    if(ownerBadgeStandalone()&&typeof BroadcastChannel!=="undefined"){
      try{channel=new BroadcastChannel(OWNER_BADGE_CHANNEL);channel.onmessage=event=>{
        if(event.data?.kind==="owner-badge-clear")suppress();
        else if(event.data?.kind==="owner-badge-reconcile")reconcile();
      };}catch{}
    }
    window.addEventListener(OWNER_BADGE_EVENT,preference);
    window.addEventListener("irkportal-owner-badge-session-clear",suppress);
    window.addEventListener("pagehide", invalidate);
    return () => { mounted.current=false;invalidate();channel?.close();window.clearInterval(timer);window.removeEventListener("focus", refresh);window.removeEventListener(OWNER_BADGE_EVENT,preference);window.removeEventListener("irkportal-owner-badge-session-clear",suppress);window.removeEventListener("pagehide", invalidate); };
  }, [refresh, badge]);
  const ack = async (leadId: number) => {
    if(pendingId!==null)return;
    setPendingId(leadId);
    try {
      const res = await fetch("/api/admin/owner-inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId }) });
      if (!res.ok) throw new Error();
      if(mounted.current)await refresh();
    } catch { if(mounted.current){setData(null);setFailed(true);badge(null);} }
    finally{if(mounted.current)setPendingId(null);}
  };
  if(variant==="control"){
    const unread=data?.events.filter(e=>!e.readAt)??[],read=data?.events.filter(e=>Boolean(e.readAt))??[];
    return <section aria-label="Уведомления о заявках" className={styles.control}>
      <div className={styles.summary}><div><p className={styles.summaryLabel}>Непрочитанные заявки</p><p className={styles.count} aria-live="polite" data-owner-unread={data?.unread??"unknown"}>{data?.unread??"—"}</p><p className={styles.summaryCopy}>{failed?"Данные временно недоступны":data?"Все обращения сохраняются в CRM":"Загружаем данные из CRM"}</p></div><button className={styles.refresh} type="button" disabled={refreshing} onClick={()=>void refresh()}><span aria-hidden="true">↻</span> {refreshing?"Обновляем":"Обновить"}</button></div>
      <div className={styles.sectionHeader}><h2>Входящие заявки</h2><p>Автообновление каждые 30 сек.</p></div>
      {failed?<p className={styles.alert} role="alert">Уведомления временно недоступны. Попробуйте обновить данные.</p>:!data?<p className={styles.empty} role="status">Загружаем заявки...</p>:data.events.length===0?<div className={styles.empty}><strong>Пока нет событий</strong><p>Новые заявки появятся здесь автоматически.</p></div>:<>
      {unread.length>0&&<section className={styles.group} aria-label="Непрочитанные"><h3>Непрочитанные</h3><ul className={styles.events}>{unread.map(event=><ControlEvent key={event.leadId} event={event} pending={pendingId!==null} ack={id=>void ack(id)}/>)}</ul></section>}
      {read.length>0&&<section className={styles.group} aria-label="Прочитанные"><h3>Прочитанные</h3><ul className={styles.events}>{read.map(event=><ControlEvent key={event.leadId} event={event} pending={pendingId!==null} ack={id=>void ack(id)}/>)}</ul></section>}
      <p className={styles.note}>Показано последних событий: {data.events.length}. Полная история доступна в CRM.</p>
      </>}
    </section>;
  }
  return <section aria-label="Уведомления о заявках" style={{ marginBlock: "1rem", padding: "1rem", border: "1px solid var(--theme-elevation-150)", borderRadius: "8px" }}>
    <h2>Уведомления о заявках {data ? `(${data.unread} новых)` : ""}</h2>
    {failed ? <p role="alert">Уведомления временно недоступны. <button type="button" onClick={()=>void refresh()}>Повторить</button></p> : !data ? <p role="status">Загрузка...</p> : data.events.length === 0 ? <p>Нет новых событий.</p> : <ul>
      {data.events.map(event => <li key={event.leadId} style={{ marginBlock: ".5rem" }}><a href={event.href}>{event.label}</a>{" · "}<time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Irkutsk" })}</time>{" "}
        {!event.readAt ? <button type="button" disabled={pendingId!==null} onClick={() => void ack(event.leadId)}>Отметить прочитанным</button> : <span>Прочитано</span>}
      </li>)}
    </ul>}
  </section>;
}
