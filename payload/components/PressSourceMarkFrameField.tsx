"use client";
/* eslint-disable @next/next/no-img-element -- Native admin preview loads authenticated original file directly. */
import {useEffect,useId,useState} from "react";
import {useField,useFormFields} from "@payloadcms/ui";
import {defaultSourceMarkFrame,readSourceMarkFrame,sourceMarkId,sourceMarkImageStyle,type SourceMarkFrame} from "../../lib/press-source-mark-frame";
import styles from "./PressSourceMarkFrameField.module.css";

type Mark={id:number;url?:string;mimeType?:string;visibility?:string;width?:number|null;height?:number|null};
export default function PressSourceMarkFrameField({path,readOnly}:{path:string;readOnly?:boolean}) {
 const {value,setValue,showError,errorMessage}=useField<SourceMarkFrame|null>({path});
 const sourcePath=path.replace(/sourceMarkFrame$/u,"sourceMark");
 const selection=useFormFields(([fields])=>fields[sourcePath]?.value);
 const mediaId=sourceMarkId(selection),id=useId();
 const [loaded,setLoaded]=useState<{id:number;mark?:Mark;failed?:boolean}>();
 useEffect(()=>{
  if(!mediaId)return;
  const controller=new AbortController();
  fetch(`/api/media/${mediaId}?depth=0`,{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error("media unavailable");const mark=await response.json() as Mark;
   if(mark.id!==mediaId||!mark.mimeType?.startsWith("image/")||typeof mark.url!=="string"||!mark.url.startsWith("/")||mark.url.startsWith("//"))throw Error("image unavailable");
   setLoaded({id:mediaId,mark});
  }).catch(()=>{if(!controller.signal.aborted)setLoaded({id:mediaId,failed:true});});
  return ()=>controller.abort();
 },[mediaId]);
 const mark=loaded?.id===mediaId?loaded?.mark:undefined;
 const custom=mediaId?readSourceMarkFrame(value,mediaId):undefined;
 const active=mediaId?custom??defaultSourceMarkFrame(mediaId):undefined;
 const update=(patch:Partial<SourceMarkFrame>)=>{if(!readOnly&&active)setValue({...active,...patch});};
 return <section className={styles.panel} aria-labelledby={`${id}-heading`}>
  <h3 id={`${id}-heading`}>Кадрирование логотипа СМИ</h3>
  <p className={styles.hint}>Только для этой публикации. Оригинал в медиатеке не меняется. По умолчанию логотип целиком помещается в круг; при замене логотипа старый кадр не применяется.</p>
  {!mediaId?<p>Выберите логотип или аватар выше.</p>:!mark?<p role="status">{loaded?.id===mediaId&&loaded?.failed?"Изображение недоступно. Проверьте выбранный файл.":"Загружаем изображение…"}</p>:active&&<>
   {mark.visibility!=="public"&&<p role="status">Этот файл не публичный. На сайте пока будет монограмма.</p>}
   <div className={styles.previewRow}>
    <figure><figcaption>Оригинал</figcaption><div className={styles.original}><img src={mark.url} alt="Оригинальный логотип"/></div></figure>
    <figure><figcaption>Круглый кадр</figcaption><div data-press-preview="large" className={`${styles.circle} ${styles.large}`}><img src={mark.url} alt="Круглый предпросмотр" style={sourceMarkImageStyle(active,mark)}/></div></figure>
    <figure><figcaption>На сайте (56 px)</figcaption><div data-press-preview="exact" className={styles.circle}><img src={mark.url} alt="Размер логотипа на сайте" style={sourceMarkImageStyle(active,mark)}/></div></figure>
   </div>
   <label className={styles.control} htmlFor={`${id}-fit`}>Режим <select id={`${id}-fit`} disabled={readOnly} value={active.fit} onChange={e=>update({fit:e.target.value==="cover"?"cover":"contain"})}><option value="contain">Целиком (без обрезки)</option><option value="cover">Заполнить круг</option></select></label>
   {([['x','По горизонтали'],['y','По вертикали'],['zoom','Масштаб']] as const).map(([key,label])=><label className={styles.control} htmlFor={`${id}-${key}`} key={key}>{label}<output>{Math.round(active[key]*(key==="zoom"?100:1))}%</output><input id={`${id}-${key}`} type="range" min={key==="zoom"?100:0} max={key==="zoom"?250:100} step={1} value={Math.round(active[key]*(key==="zoom"?100:1))} disabled={readOnly} onChange={e=>update({[key]:Number(e.target.value)/(key==="zoom"?100:1)})}/></label>)}
   <button type="button" className={styles.reset} disabled={readOnly||!value} onClick={()=>setValue(null)}>Сбросить кадр</button>
  </>}
  {showError&&<p role="alert">{errorMessage}</p>}
 </section>;
}