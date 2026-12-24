"use client";
import {useEffect,useState} from "react";
import type {RecordDetail,RecordList} from "@/lib/admin/page-record-types";
import styles from "./page-preview.module.css";

const readiness:Record<RecordDetail["readiness"],string>={"verified-public":"Опубликовано · проверено","not-published":"Не опубликовано","not-verified":"Публичный маршрут не подтверждён","native-only":"Штатная CMS · без точного предпросмотра"};
export function PageRecordPicker({fieldId,onPreview,onReset}:{fieldId:string;onPreview:(href:string,label:string)=>void;onReset:()=>void}){
  const [query,setQuery]=useState(""),[applied,setApplied]=useState(""),[page,setPage]=useState(1),[id,setId]=useState(""),[revision,setRevision]=useState(0);
  const [list,setList]=useState<{key:string;data:RecordList|null}>(),[detail,setDetail]=useState<{id:string;data:RecordDetail|null}>();
  const key=fieldId+":"+applied+":"+page+":"+revision;
  const rows=list?.key===key?list.data:undefined;
  const record=detail?.id===id?detail.data:undefined;
  useEffect(()=>{
    const abort=new AbortController();
    const params=new URLSearchParams({field:fieldId,q:applied,page:String(page)});
    fetch("/api/admin/page-fields/records?"+params,{signal:abort.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw Error();return await r.json() as RecordList;})
      .then(data=>setList({key,data})).catch(()=>{if(!abort.signal.aborted)setList({key,data:null});});
    return ()=>abort.abort();
  },[fieldId,applied,page,key]);
  useEffect(()=>{
    if(!id)return;
    const abort=new AbortController();
    const params=new URLSearchParams({field:fieldId,record:id});
    fetch("/api/admin/page-fields/records?"+params,{signal:abort.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw Error();return (await r.json()).detail as RecordDetail;})
      .then(data=>setDetail({id,data})).catch(()=>{if(!abort.signal.aborted)setDetail({id,data:null});});
    return ()=>abort.abort();
  },[fieldId,id]);
  const reset=()=>{setId("");onReset();};
  return <section className={styles.recordPicker} aria-label="Выбор конкретной записи">
    <h3>Выбрать запись</h3>
    <div className={styles.recordSearch}><label htmlFor="record-search">Поиск записи</label><input id="record-search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();setApplied(query.trim());setPage(1);setRevision(n=>n+1);reset();}}} maxLength={100} placeholder="Название или имя файла"/>
    <button type="button" onClick={()=>{setApplied(query.trim());setPage(1);setRevision(n=>n+1);reset();}}>Найти запись</button></div>
    {rows===undefined?<p role="status">Загрузка записей...</p>:rows===null?<p role="alert">Записи не удалось загрузить. Повторите поиск позже.</p>:<>
      <label htmlFor="record-id">Записи ({rows.total})</label>
      <select id="record-id" value={id} onChange={e=>{setId(e.target.value);onReset();}}><option value="">Выберите запись</option>{rows.records.map(r=><option key={r.id} value={r.id}>{r.label} · #{r.id}</option>)}</select>
      <div className={styles.recordPages}><button type="button" disabled={page<=1} onClick={()=>{setPage(n=>n-1);reset();}}>Назад</button><span>Страница {page}</span><button type="button" disabled={!rows.hasNext||page>=50} onClick={()=>{setPage(n=>n+1);reset();}}>Далее</button></div>
    </>}
    {id&&(record===undefined?<p role="status">Проверяем права и публикацию...</p>:record===null?<p role="alert">Запись недоступна или проверка не завершена.</p>:<div className={styles.recordResult} data-record-id={record.id}>
      <strong>{record.label}</strong><p className={styles.badge}>{record.media?record.media.usageStatus==="unavailable"?"Проверка размещения недоступна":record.media.uses.length?"Места использования проверены":"Нет подтверждённых мест":readiness[record.readiness]}</p>
      <a className={styles.primary} href={record.editHref} target="_blank" rel="noopener noreferrer">Открыть запись в CMS ↗</a>
      {record.previewHref&&<button type="button" onClick={()=>onPreview(record.previewHref!,record.label)}>Предпросмотр записи</button>}
      {record.media&&<>
        <p><strong>Файл:</strong> {record.media.file==="public-ready"?"Публичный файл; метаданные подтверждены":"Публичность или метаданные не подтверждены"}</p>
        <p><strong>Масштаб/кадрирование:</strong> {({configured:"Настроено",default:"По умолчанию",invalid:"Требует проверки","not-supported":"Не применяется к такому файлу"})[record.media.crop]}</p>
        <h4>Подтверждённые места использования ({record.media.uses.length})</h4>
        {record.media.usageStatus==="unavailable"?<p role="alert">Проверить размещение не удалось. Это не означает, что файл не используется.</p>:!record.media.uses.length&&<p>В проверенных источниках размещение не подтверждено.</p>}
        <ul className={styles.usageList} tabIndex={0} aria-label="Подтверждённые места использования">{record.media.uses.map((u,i)=><li key={u.href+":"+u.editHref+":"+i}>
          <strong>{u.label}</strong><span>{u.crop==="supported"?"Поддерживает кадрирование":"Оригинальное изображение без кадрирования"}</span><span>{u.rights==="confirmed-photo"?"Права фото подтверждены в CMS":"Права отдельно не подтверждены"}</span>
          <button type="button" onClick={()=>onPreview(u.href,u.label)}>Предпросмотр места</button>
          <a href={u.editHref} target="_blank" rel="noopener noreferrer">Открыть источник ↗</a>
        </li>)}</ul>
        <p className={styles.note}>Проверены только существующие привязки обложек статей, фотографий и доступного портрета автора. Это не полный аудит всех файлов.</p>
      </>}
    </div>)}
  </section>;
}
