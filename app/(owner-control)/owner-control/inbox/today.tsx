"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { OWNER_TODAY_BUCKETS, ownerLeadHref, ownerTodayCounts } from "@/lib/leads/owner-today";
import styles from "../owner-control.module.css";

type Snapshot = { counts: NonNullable<ReturnType<typeof ownerTodayCounts>>; receivedAt: string };
const date = new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Irkutsk",dateStyle:"short",timeStyle:"short"});
export function OwnerToday({ownerId}: {ownerId:number}) {
  const [snapshot, setSnapshot] = useState<Snapshot|null>(null);
  const [state, setState] = useState<"loading"|"ready"|"error">("loading");
  const active = useRef<AbortController|null>(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setSnapshot(null); setState("loading");
    try {
      const response = await fetch("/api/admin/coordinator-crm?bucket=all", { cache: "no-store", signal: request.signal, headers:{"X-Owner-Control-Actor":String(ownerId),"X-Owner-Control-Summary":"1"} });
      if (!response.ok) throw Error("CRM");
      const counts = ownerTodayCounts(await response.json());
      if (!counts) throw Error("Counts");
      if (!request.signal.aborted) { setSnapshot({ counts, receivedAt: new Date().toISOString() }); setState("ready"); }
    } catch {
      if (!request.signal.aborted) { setSnapshot(null); setState("error"); }
    }
  }, [ownerId]);
  useEffect(() => {
    const start = window.setTimeout(()=>void refresh(),0);
    const invalidate = () => { active.current?.abort(); setSnapshot(null); setState("error"); };
    const onShow = () => { if (!document.hidden) void refresh(); };
    const onVisibility=()=>document.hidden?invalidate():onShow();
    window.addEventListener("focus", onShow); window.addEventListener("pageshow", onShow); window.addEventListener("pagehide",invalidate);
    window.addEventListener("offline", invalidate); window.addEventListener("online", onShow);
    window.addEventListener("irkportal-owner-badge-session-clear", invalidate);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {window.clearTimeout(start);active.current?.abort(); window.removeEventListener("focus", onShow); window.removeEventListener("pageshow", onShow); window.removeEventListener("pagehide",invalidate); window.removeEventListener("offline", invalidate); window.removeEventListener("online", onShow); window.removeEventListener("irkportal-owner-badge-session-clear", invalidate); document.removeEventListener("visibilitychange", onVisibility);};
  }, [refresh]);
  return <section className={styles.today} aria-labelledby="owner-today-heading">
    <div className={styles.todayHeader}><div><h2 id="owner-today-heading">Следующие действия</h2><p>Рабочая очередь заявок · время Иркутска</p></div><button className={styles.refreshToday} type="button" disabled={state==="loading"} onClick={()=>void refresh()}>Обновить</button></div>
    {state==="error"?<p role="alert">Данные CRM недоступны. Повторите проверку — это не означает, что заявок нет.</p>:state==="loading"?<p role="status">Загружаем очередь…</p>:snapshot?<p role="status">Обновлено: <time dateTime={snapshot.receivedAt}>{date.format(new Date(snapshot.receivedAt))}</time> (Иркутск)</p>:null}
    <div className={styles.todayCards}>{OWNER_TODAY_BUCKETS.map(({bucket,label,detail})=><a className={styles.todayCard} href={ownerLeadHref(bucket)} key={bucket}><span>{label}</span><strong>{snapshot?.counts[bucket]??"—"}</strong><small>{detail}</small></a>)}</div>
    <p className={styles.todayNote}>Новые заявки могут входить и в группы контактов. Счётчики не суммируются; прочтение уведомления не означает обработку заявки.</p>
  </section>;
}
