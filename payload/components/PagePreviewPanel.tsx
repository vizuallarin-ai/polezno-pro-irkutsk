"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PagePreviewModel } from "@/lib/admin/page-preview";
import styles from "./page-preview.module.css";

const sizes=[1440,390,320] as const;
const unavailable="unavailable";
type Width=typeof sizes[number];
export function PagePreviewPanel({model}:{model:PagePreviewModel}){
  const [page,setPage]=useState(model.pages[0]?.href||unavailable);
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState("");
  const [width,setWidth]=useState<Width>(1440);
  const [available,setAvailable]=useState(0);
  const [revision,setRevision]=useState(0);
  const [loaded,setLoaded]=useState(0);
  const [status,setStatus]=useState("Загрузка опубликованной страницы...");
  const viewportRef=useRef<HTMLDivElement>(null);
  const frameRef=useRef<HTMLIFrameElement>(null);
  const previousHighlight=useRef<HTMLElement|null>(null);
  const pageOption=model.pages.find(p=>p.href===page);
  const fields=useMemo(()=>model.fields.filter(f=>(page===unavailable?(f.needsRecord||!f.locations.length):f.locations.some(l=>l.page===page))&&
    (!query.trim()||[f.label,f.id,f.fieldPath,f.storage].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),[model.fields,page,query]);
  const field=fields.find(f=>f.id===selected)||fields[0];
  const location=field?.locations.find(l=>l.page===page);
  const height=width===1440?800:720;
  const scale=Math.min(1,available>0?available/width:0.1);
  useEffect(()=>{
    const node=viewportRef.current;
    if(!node)return;
    const observer=new ResizeObserver(([entry])=>setAvailable(entry.contentRect.width));
    observer.observe(node);
    return ()=>observer.disconnect();
  },[page]);
  const highlight=useCallback(()=>{
    const frame=frameRef.current;
    if(!frame||!pageOption)return;
    try{
      const doc=frame.contentDocument;
      if(!doc||doc.location.origin!==window.location.origin||doc.location.pathname+doc.location.search!==pageOption.href){
        setStatus("Не удалось открыть выбранную страницу.");return;
      }
      if(previousHighlight.current){previousHighlight.current.style.removeProperty("outline");previousHighlight.current.style.removeProperty("outline-offset");}
      previousHighlight.current=null;
      const slot=field?.isHeading?Array.from(doc.querySelectorAll<HTMLElement>("[data-content-key]")).find(el=>el.dataset.contentKey===field.id):undefined;
      const anchor=location?.anchor?doc.getElementById(location.anchor):undefined;
      const target=slot||anchor;
      if(target){
        target.style.outline="3px solid #e29b26";
        target.style.outlineOffset="4px";
        previousHighlight.current=target;
        target.scrollIntoView({block:"center",inline:"nearest"});
        setStatus(slot?"Выбранное поле выделено на странице.":"Выделена секция; точное поле зависит от содержимого.");
      }else{
        setStatus(field?.needsRecord?"Открыта общая страница. Для изменения выберите запись в CMS.":"Страница открыта. Выбранное поле не найдено в текущей версии; оно может быть условным.");
      }
    }catch{setStatus("Предпросмотр недоступен. Откройте опубликованную страницу отдельно.");}
  },[field,location,pageOption]);
  useEffect(()=>{if(!loaded)return; const frame=requestAnimationFrame(highlight); return ()=>cancelAnimationFrame(frame);},[highlight,loaded]);
  function lockFrame(){
    try{
      const doc=frameRef.current?.contentDocument;
      if(doc){
        // No link/form/button actions in this read-only public snapshot. The sandbox blocks scripts and form submission.
        doc.addEventListener("click",event=>event.preventDefault(),{capture:true});
        doc.addEventListener("submit",event=>event.preventDefault(),{capture:true});
      }
    }catch{/* cross-origin documents are never used as editable previews */}
    setLoaded(n=>n+1);
  }
  const choosePage=(value:string)=>{setLoaded(0);setPage(value);setSelected("");setQuery("");setStatus("Загрузка опубликованной страницы...");};
  const reload=()=>{setLoaded(0);setRevision(n=>n+1);setStatus("Обновление опубликованной страницы...");};
  return <section className={styles.main} data-dev06>
    <Link className={styles.back} href="/admin">← Сегодня</Link>
    <header className={styles.header}><p className={styles.eyebrow}>Редактор сайта / Предпросмотр</p><h1>Страница и её поля</h1><p>Выберите страницу, найдите текст или изображение, затем откройте исходное поле в CMS. Слева - редактирование в существующей CMS, справа - опубликованная версия без действий и отправки форм.</p></header>
    <div className={styles.layout}>
      <section className={styles.controls} aria-label="Выбор страницы и поля">
        <label htmlFor="preview-page">Страница</label>
        <select id="preview-page" value={page} onChange={e=>choosePage(e.target.value)}>{model.pages.map(p=><option key={p.href} value={p.href}>{p.label===p.href?p.href:p.label+" · "+p.href}</option>)}<option value={unavailable}>Динамические записи и поля без предпросмотра</option></select>
        <label htmlFor="preview-search">Найти поле</label>
        <input id="preview-search" type="search" value={query} onChange={e=>{setQuery(e.target.value);setSelected("");}} placeholder="Например, заголовок"/>
        <label htmlFor="preview-field">Поля ({fields.length})</label>
        <select id="preview-field" value={field?.id||""} disabled={!fields.length} onChange={e=>setSelected(e.target.value)}>{!fields.length&&<option value="">Не найдено</option>}{fields.map(f=><option key={f.id} value={f.id}>{f.label} · {f.fieldPath}</option>)}</select>
        {field&&<div className={styles.details} data-selected-field={field.id}>
          <div className={styles.badge}>{field.needsRecord?"Запись коллекции":"Глобальное поле"}</div>
          <h2>{field.label}</h2><p><strong>Источник:</strong> {field.storage}</p><p><strong>Поле:</strong> <code>{field.fieldPath}</code></p>
          {location&&<p><strong>Секция:</strong> {location.section}</p>}
          {field.needsRecord&&<p>Выберите нужную запись в штатной CMS; запись не выбирается автоматически.</p>}
          {field.state==="inactive"&&<p>Историческое поле. На сайте сейчас не отображается.</p>}
          {field.state==="usage-required"&&<p>Для медиа требуется подтверждённое размещение. Этот этап не предлагает выдуманный предпросмотр.</p>}
          <a className={styles.primary} href={field.editHref} target="_blank" rel="noopener noreferrer">{field.needsRecord?"Открыть список записей":"Открыть раздел CMS"} ↗</a>
        </div>}
        {!field&&<p role="status">Нет подходящих полей. Измените поиск или выберите другую страницу.</p>}
        <p className={styles.note}>Вкладка CMS откроется отдельно. После сохранения вернитесь сюда и обновите предпросмотр. Эта панель не сохраняет и не публикует данные.</p>
      </section>
      <section className={styles.preview} aria-label="Предпросмотр опубликованной страницы">
        <div className={styles.toolbar}><div className={styles.widths} role="group" aria-label="Ширина устройства">{sizes.map(s=><button type="button" key={s} onClick={()=>setWidth(s)} aria-pressed={width===s} disabled={!pageOption} data-width={s}>{s} px</button>)}</div>
          <button type="button" onClick={reload} disabled={!pageOption}>Обновить</button>
          {pageOption&&<a href={pageOption.href} target="_blank" rel="noopener noreferrer">Открыть страницу ↗</a>}
        </div>
        {pageOption?<><p className={styles.status} role="status">{status}</p>
          <div ref={viewportRef} className={styles.viewport} data-preview-width={width}>
            <div className={styles.frameHolder} style={{width:width*scale,height:height*scale}}>
              <iframe key={page+":"+revision} ref={frameRef} src={pageOption.href} title={"Опубликованная страница "+pageOption.label} sandbox="allow-same-origin" onLoad={lockFrame}
                style={{width,height,transform:"scale("+scale+")"}}/>
            </div>
          </div><p className={styles.note}>Масштаб подогнан под доступное пространство. Реальная ширина окна: {width} px. Скрипты и отправка форм отключены.</p></>:<div className={styles.empty}><h2>Нет фиксированной страницы</h2><p>Редактирование доступно в CMS. Предпросмотр конкретной записи появится после отдельной проверки её размещения и доступа.</p></div>}
      </section>
    </div>
  </section>;
}
