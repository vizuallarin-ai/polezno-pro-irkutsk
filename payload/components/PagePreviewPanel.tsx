"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PagePreviewModel } from "@/lib/admin/page-preview";
import styles from "./page-preview.module.css";
import { PageRecordPicker } from "./PageRecordPicker";

const sizes=[1440,390,320] as const;
const unavailable="unavailable";
type Width=typeof sizes[number];
export function PagePreviewPanel({model}:{model:PagePreviewModel}){
  const [page,setPage]=useState(model.pages[0]?.href||unavailable);
  const [recordPreview,setRecordPreview]=useState<{href:string;label:string}|null>(null);
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState("");
  const [width,setWidth]=useState<Width>(1440);
  const [available,setAvailable]=useState(0);
  const [revision,setRevision]=useState(0);
  const [ready,setReady]=useState(false);
  const [status,setStatus]=useState("Загрузка опубликованной страницы...");
  const viewportRef=useRef<HTMLDivElement>(null);
  const controlsRef=useRef<HTMLElement>(null),previewRef=useRef<HTMLElement>(null);
  const frameRef=useRef<HTMLIFrameElement>(null);

  const pageOption=recordPreview||model.pages.find(p=>p.href===page);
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
  },[page,pageOption?.href]);
  const postSelection=useCallback(()=>{
    if(!field||!pageOption)return;
    // The sandboxed child has an opaque origin ("null"). Only public field IDs/anchors leave this view.
    frameRef.current?.contentWindow?.postMessage({type:"irkportal-preview-select",page:pageOption.href,id:field.id,heading:field.isHeading,anchor:location?.anchor},"*");
  },[field,location,pageOption]);
  useEffect(()=>{
    function onMessage(event:MessageEvent){
      if(event.source!==frameRef.current?.contentWindow||event.origin!=="null"||!pageOption)return;
      const msg=event.data;
      if(!msg||msg.page!==pageOption.href)return;
      if(msg.type==="irkportal-preview-ready"){setReady(true);postSelection();return;}
      if(!field||msg.type!=="irkportal-preview-result"||msg.id!==field.id)return;
      setReady(true);
      if(msg.result==="slot")setStatus("Выбранное поле выделено на странице.");
      else if(msg.result==="section")setStatus("Выделена секция; точное поле зависит от содержимого.");
      else if(msg.result==="absent")setStatus(recordPreview?"Открыто проверенное место. Точная подсветка этого поля пока не поддерживается.":field.needsRecord?"Открыта общая страница. Выберите запись ниже для проверки её опубликованного маршрута.":"Страница открыта. Выбранное поле не найдено в текущей версии; оно может быть условным.");
    }
    window.addEventListener("message",onMessage);
    postSelection();
    return ()=>window.removeEventListener("message",onMessage);
  },[field,postSelection,pageOption,recordPreview,revision]);
  useEffect(()=>{
    if(!pageOption)return;
    const timer=window.setTimeout(()=>{if(!ready)setStatus("Предпросмотр ещё не подтверждён. Обновите или откройте страницу отдельно.");},12000);
    return ()=>window.clearTimeout(timer);
  },[pageOption,ready,revision]);
  const choosePage=(value:string)=>{setRecordPreview(null);setReady(false);setPage(value);setSelected("");setQuery("");setStatus("Загрузка опубликованной страницы...");};
  const previewRecord=(href:string,label:string)=>{if(!href.startsWith("/")||href.startsWith("//"))return;const target=new URL(href,window.location.origin);if(target.origin!==window.location.origin||target.pathname.startsWith("/admin")||target.pathname.startsWith("/api"))return;setReady(false);setRecordPreview({href:target.pathname+target.search,label});setRevision(n=>n+1);setStatus("Загрузка проверенной опубликованной страницы...");if(window.matchMedia("(max-width: 1050px)").matches)requestAnimationFrame(()=>previewRef.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));};
  const resetRecord=()=>{if(recordPreview){setRecordPreview(null);setReady(false);setRevision(n=>n+1);setStatus("Загрузка опубликованной страницы...");}};
  const reload=()=>{setReady(false);setRevision(n=>n+1);setStatus("Обновление опубликованной страницы...");};
  return <section className={styles.main} data-dev06>
    <Link className={styles.back} href="/admin">← Сегодня</Link>
    <header className={styles.header}><p className={styles.eyebrow}>Редактор сайта / Предпросмотр</p><h1>Страница и её поля</h1><p>Выберите страницу, найдите текст или изображение, затем откройте исходное поле в CMS. Слева - редактирование в существующей CMS, справа - опубликованная версия без действий и отправки форм.</p></header>
    <div className={styles.layout}>
      <section ref={controlsRef} className={styles.controls} aria-label="Выбор страницы и поля">
        <label htmlFor="preview-page">Страница</label>
        <select id="preview-page" value={page} onChange={e=>choosePage(e.target.value)}>{model.pages.map(p=><option key={p.href} value={p.href}>{p.label===p.href?p.href:p.label+" · "+p.href}</option>)}<option value={unavailable}>Записи и поля без фиксированной страницы</option></select>
        <label htmlFor="preview-search">Найти поле</label>
        <input id="preview-search" type="search" value={query} onChange={e=>{setQuery(e.target.value);setSelected("");resetRecord();}} placeholder="Например, заголовок"/>
        <label htmlFor="preview-field">Поля ({fields.length})</label>
        <select id="preview-field" value={field?.id||""} disabled={!fields.length} onChange={e=>{setSelected(e.target.value);resetRecord();}}>{!fields.length&&<option value="">Не найдено</option>}{fields.map(f=><option key={f.id} value={f.id}>{f.label} · {f.fieldPath}</option>)}</select>
        {field&&<div className={styles.details} data-selected-field={field.id}>
          <div className={styles.badge}>{field.needsRecord?"Запись коллекции":"Глобальное поле"}</div>
          <h2>{field.label}</h2><p><strong>Источник:</strong> {field.storage}</p><p><strong>Поле:</strong> <code>{field.fieldPath}</code></p>
          {location&&<p><strong>Секция:</strong> {location.section}</p>}
          {field.needsRecord&&<p>Выберите нужную запись ниже или откройте штатный список CMS.</p>}
          {field.state==="inactive"&&<p>Историческое поле. На сайте сейчас не отображается.</p>}
          {field.state==="usage-required"&&<p>Выберите файл ниже, чтобы проверить подтверждённые места его использования.</p>}
          {field.needsRecord&&<PageRecordPicker key={field.id} fieldId={field.id} onPreview={previewRecord} onReset={resetRecord}/>}
          <a className={styles.primary} href={field.editHref} target="_blank" rel="noopener noreferrer">{field.needsRecord?"Открыть список записей":"Открыть раздел CMS"} ↗</a>
        </div>}
        {!field&&<p role="status">Нет подходящих полей. Измените поиск или выберите другую страницу.</p>}
        <p className={styles.note}>Вкладка CMS откроется отдельно. После сохранения вернитесь сюда и обновите предпросмотр. Эта панель не сохраняет и не публикует данные.</p>
      </section>
      <section ref={previewRef} className={styles.preview} aria-label="Предпросмотр опубликованной страницы">
        <div className={styles.toolbar}><button type="button" className={styles.jumpBack} onClick={()=>controlsRef.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}>К списку полей ↑</button><div className={styles.widths} role="group" aria-label="Ширина устройства">{sizes.map(s=><button type="button" key={s} onClick={()=>setWidth(s)} aria-pressed={width===s} disabled={!pageOption} data-width={s}>{s} px</button>)}</div>
          <button type="button" onClick={reload} disabled={!pageOption}>Обновить</button>
          {pageOption&&<a href={pageOption.href} target="_blank" rel="noopener noreferrer">Открыть страницу ↗</a>}
        </div>
        {pageOption?<><p className={styles.status} role="status">{status}</p>
          <div ref={viewportRef} className={styles.viewport} data-preview-width={width} data-preview-ready={ready}>
            <div className={styles.frameHolder} style={{width:width*scale,height:height*scale}}>
              <iframe key={pageOption.href+":"+revision} ref={frameRef} src={pageOption.href} title={"Опубликованная страница "+pageOption.label} name="irkportal-admin-preview-v1" sandbox="allow-scripts" tabIndex={-1} onLoad={postSelection}
                style={{width,height,transform:"scale("+scale+")",pointerEvents:ready?"auto":"none"}}/>
            </div>
          </div><p className={styles.note}>Масштаб подогнан под доступное пространство. Реальная ширина окна: {width} px. Действия и отправка форм отключены; страница изолирована от админки.</p></>:<div className={styles.empty}><h2>Нет фиксированной страницы</h2><p>Выберите запись и подтверждённое место использования в панели полей. Предпросмотр откроется только после проверки.</p></div>}
      </section>
    </div>
  </section>;
}
