"use client";
import {useEffect,useRef,useState} from "react";
import {SIGNAL_LABELS,type EditorialSignals} from "@/lib/admin/editorial-signal-contract";
import styles from "./owner-dashboard.module.css";
const localTime=(s:string)=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Irkutsk",dateStyle:"medium",timeStyle:"short"}).format(new Date(s));
const localDay=(s:string)=>new Intl.DateTimeFormat("ru-RU",{timeZone:"UTC",dateStyle:"medium"}).format(new Date(s+"T00:00:00Z"));
export function EditorialSignalsPanel(){
 const [model,setModel]=useState<EditorialSignals|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const current=useRef<AbortController|null>(null);
 async function refresh(){
  current.current?.abort();const controller=new AbortController();current.current=controller;
  setBusy(true);setError(false);setModel(null);
  try{
   const r=await fetch("/api/admin/editor-tasks?mode=signals",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
   if(!r.ok)throw Error("Signal load failed");
   const data=await r.json() as EditorialSignals;
   if(!Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.records)||data.records.length>data.total)throw Error("Invalid signals");
   if(!controller.signal.aborted)setModel(data);
  }catch{if(!controller.signal.aborted)setError(true);}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void refresh();const onShow=(e:PageTransitionEvent)=>{if(e.persisted)void refresh();};window.addEventListener("pageshow",onShow);
  return()=>{current.current?.abort();window.removeEventListener("pageshow",onShow);};},[]);
 return <section className={styles.panel} aria-labelledby="editorial-signals-title" data-editorial-signals aria-busy={busy}>
  <div className={styles.sectionHeader}><div><h2 id="editorial-signals-title">Редакционные сигналы</h2><p className={styles.explain}>Текущие задачи и факты для вашей роли. Это не заявки и не счётчик уведомлений приложения. Одна актуальная причина показывается один раз.</p></div><button type="button" className={styles.button} onClick={()=>void refresh()} disabled={busy}>Обновить сигналы</button></div>
  {busy&&<p role="status">Проверяем текущие сигналы…</p>}
  {error&&<p role="alert" className={styles.notice}>Сигналы недоступны. Количество неизвестно; повторите проверку.</p>}
  {model&&<><p role="status">Показано {model.records.length} из {model.total}. Проверено: {localTime(model.generatedAt)} (Иркутск).</p>
   {model.total===0&&<p className={styles.empty}>Нет актуальных редакционных сигналов для вашей роли.</p>}
   {model.records.length>0&&<ul className={styles.taskList}>{model.records.map(signal=><li className={styles.task} key={signal.key} data-signal-key={signal.key} data-signal-revision={signal.revision}>
    <div className={styles.taskCopy}><div className={styles.taskTags}><span className={styles.priority}>{SIGNAL_LABELS[signal.reason]}</span><span>{signal.state}</span></div>
     <h3>{signal.subject}</h3>{signal.dueAt&&<p>Срок: <time dateTime={signal.dueAt}>{localTime(signal.dueAt)}</time> (Иркутск)</p>}{signal.dueLocalDate&&<p>Повторная проверка: <time dateTime={signal.dueLocalDate}>{localDay(signal.dueLocalDate)}</time> (Иркутск)</p>}</div>
    <a className={styles.taskButton} href={signal.href} aria-label={"Открыть сигнал: "+signal.subject}>Открыть</a>
   </li>)}</ul>}</>}
  <p><a className={styles.linkButton} href="/admin/editor-tasks">Вся редакционная очередь</a> · <a className={styles.linkButton} href="/admin/fact-evidence">Журнал фактов</a></p>
 </section>;
}