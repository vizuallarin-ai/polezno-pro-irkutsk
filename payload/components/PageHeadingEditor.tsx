"use client";
import {useEffect,useRef,useState} from "react";
import type {HeadingSaveResponse,HeadingSnapshot} from "@/lib/admin/heading-edit-contract";
import styles from "./page-preview.module.css";
export function PageHeadingEditor({field,available,onSaved}:{field:string;available:boolean;onSaved:(result:HeadingSaveResponse)=>void}){
  const [snapshot,setSnapshot]=useState<HeadingSnapshot|null>(null);
  const [draft,setDraft]=useState("");
  const [pending,setPending]=useState(false),[reload,setReload]=useState(0);
  const [error,setError]=useState(""),[info,setInfo]=useState("");
  const [conflict,setConflict]=useState<HeadingSnapshot|null>(null);
  const alive=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch("/api/admin/page-fields/heading?"+new URLSearchParams({field}),{cache:"no-store",signal:abort.signal})
      .then(async r=>{if(!r.ok)throw Error();return (await r.json()).snapshot as HeadingSnapshot;})
      .then(s=>{setSnapshot(s);setDraft(s.value);setConflict(null);setError("");setInfo("");})
      .catch(()=>{if(!abort.signal.aborted)setError("Не удалось загрузить сохранённый текст.");});
    return()=>abort.abort();
  },[field,reload]);
  const normalized=draft.replace(/\r\n?/g,"\n");
  const lines=normalized.split("\n").length;
  async function save(){
    if(!snapshot||!available||pending||conflict||draft===snapshot.value||lines>12)return;
    setPending(true);setError("");setInfo("");
    try{
      const response=await fetch("/api/admin/page-fields/heading",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({field,expected:snapshot.version,value:draft})});
      const data=await response.json();
      if(!alive.current)return;
      if(response.status===409&&data.snapshot){setConflict(data.snapshot);setError("Пока вы редактировали, текст изменился в CMS. Сравните версии перед сохранением.");return;}
      if(!response.ok||!data.ok||!data.snapshot){setError(response.status===409?"Поле сейчас занято или заблокировано другим редактором. Повторите позже.":"Сохранение не подтверждено. Проверьте текущий текст перед повтором.");return;}
      const result=data as HeadingSaveResponse;
      setSnapshot(result.snapshot);setDraft(result.snapshot.value);setConflict(null);
      setInfo(result.changed?(result.revalidation==="requested"?"Сохранено в CMS. Результат проверки отображается в предпросмотре.":"Сохранено в CMS, обновление кэша не подтверждено."):"Текст уже соответствует сохранённому.");
      onSaved(result);
    }catch{if(alive.current)setError("Связь прервалась. Обновите сохранённый текст, прежде чем повторять.");}
    finally{if(alive.current)setPending(false);}
  }
  return <section className={styles.headingEditor} aria-label="Редактирование опубликованного текста" data-heading-editor={field}>
    <h3>Редактирование текста</h3>
    <p className={styles.note}>Сохранение меняет текст на всех публичных страницах, где используется это поле. Enter сохраняет внутренние переносы строк.</p>
    {!snapshot&&!error&&<p role="status">Загрузка текста...</p>}
    {snapshot&&<>
      <label htmlFor="heading-value">Текст поля</label>
      <textarea id="heading-value" rows={5} value={draft} maxLength={600} disabled={pending} onChange={e=>setDraft(e.target.value)}/>
      <div className={styles.headingCounts}><span>{draft.length} / 600 символов</span><span>{lines} / 12 строк</span></div>
      {lines>12&&<p role="alert">Допустимо не более 12 строк.</p>}
      {!available&&<p className={styles.note}>Дождитесь подтверждения видимого поля в предпросмотре.</p>}
      <button type="button" className={styles.primary} onClick={save} disabled={!available||pending||!!conflict||draft===snapshot.value||lines>12}>{pending?"Сохраняем...":"Сохранить опубликованный текст"}</button>
      <button type="button" disabled={pending} onClick={()=>setDraft(snapshot.defaultValue)}>Подставить текст по умолчанию</button>
    </>}
    {error&&<p role="alert">{error}</p>}
    {info&&<p role="status">{info}</p>}
    {conflict&&<div className={styles.headingConflict}><strong>Текущий текст в CMS</strong><pre>{conflict.value}</pre><button type="button" onClick={()=>{setSnapshot(conflict);setDraft(conflict.value);setConflict(null);setError("");}}>Загрузить текущий текст</button><button type="button" onClick={()=>{setSnapshot(conflict);setConflict(null);setError("");setInfo("Текущая версия принята. Ваш вариант ещё не сохранён.");}}>Оставить мой вариант после сравнения</button></div>}
    <button type="button" disabled={pending} onClick={()=>{setSnapshot(null);setDraft("");setConflict(null);setError("");setInfo("");setReload(n=>n+1);}}>Загрузить текст из CMS</button>
    <a className={styles.historyLink} href="/admin/globals/public-headings" target="_blank" rel="noopener noreferrer">История версий и восстановление в CMS ↗</a>
    <p className={styles.note}>В штатной CMS откройте «Версии». Восстановление полной версии глобала может изменить другие поля.</p>
  </section>;
}
