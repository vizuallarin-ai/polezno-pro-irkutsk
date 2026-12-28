"use client";
/* eslint-disable @next/next/no-img-element -- raster tiles use transient local object URLs; no Next image optimizer/cache. */

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./route-stop-picker.module.css";
import {useStopTileLayer} from "./RouteStopTileLayer";
import {R1_STATIC_ASSET,R1_STATIC_SOURCE,R1_STATIC_DATA_DATE} from "@/lib/route-geometry/r1-static-preview";
import {LOCAL_STOP_MAP_CENTER,localStopMapRect,localStopMapPoint,localStopMapCoordinateAtClientPoint,isLocalStopMapCoordinate,localStopMapImageReady} from "@/lib/route-geometry/local-stop-basemap";
import {layoutStopMarkers} from "@/lib/route-geometry/stop-marker-layout";
import type { FormState, UIFieldClientProps } from "payload";
import { useDocumentInfo, useForm, useFormFields, useFormModified } from "@payloadcms/ui";
import { coordinateAtPixel, fitStopViewport, moveArrayIndex, parseStopCoordinate, validStopCoordinate, viewportPoint, type StopCoordinate } from "@/lib/route-geometry/stop-picker";

const path="routePoints";
const fallbackCenter=LOCAL_STOP_MAP_CENTER;
type Pending={kind:"add"|"move";id?:string;previous?:StopCoordinate;lat:string;lng:string};
type Undo={index:number;state:FormState;remaining:string[];revision:string};
function fieldValue(value:unknown){return {value,initialValue:value,valid:true,passesCondition:true};}
function nativeRows(fields:FormState) {
  return (fields[path]?.rows??[]).map((row,index)=>{
    const get=(name:string)=>fields[`${path}.${index}.${name}`]?.value;
    return {id:row.id,index,title:String(get("title")??""),description:String(get("description")??""),order:Number(get("order")??0),
      coordinate:validStopCoordinate(get("lat"),get("lng")),published:get("published")!==false};
  });
}

export function RouteStopPicker({ readOnly }: UIFieldClientProps) {
  const {getFields,addFieldRow,moveFieldRow,removeFieldRow,dispatchFields,setModified,disabled}=useForm();
  const {id,versionCount,savedDocumentData}=useDocumentInfo();
  const modified=useFormModified();
  const revision=JSON.stringify([id,versionCount,savedDocumentData?.updatedAt]);
  const fields=useFormFields(([state])=>state);
  const rows=nativeRows(fields);
  const [selected,setSelected]=useState<string|null>(null);
  const [center,setCenter]=useState<StopCoordinate|null>(null);
  const [zoom,setZoom]=useState<number|null>(null);
  const [pending,setPending]=useState<Pending|null>(null);
  const [title,setTitle]=useState("");
  const [description,setDescription]=useState("");
  const [published,setPublished]=useState(false);
  const [undo,setUndo]=useState<Undo|null>(null);
  const [deleteId,setDeleteId]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  // Payload native array actions support freshly staged rows; server hydration can remain pending.
  const locked=Boolean(readOnly||disabled);
  const chosen=rows.find(row=>row.id===selected);
  function stage(kind:Pending["kind"],coordinate?:StopCoordinate) {
    if(locked)return;
    if(kind==="move"&&!chosen)return;
    const current=kind==="move"?chosen?.coordinate:undefined;
    setPending({kind,id:kind==="move"?chosen?.id:undefined,previous:current??undefined,
      lat:coordinate?String(coordinate.lat):current?String(current.lat):"",lng:coordinate?String(coordinate.lng):current?String(current.lng):""});
    setTitle("");setDescription("");setPublished(false);setMessage("");setDeleteId(null);
  }
  function update(name:string,value:unknown) {dispatchFields({type:"UPDATE",path:name,value});}
  function markGeometry() {
    update("routeGeometry.status","needs_review");update("routeGeometry.showRouteLine",false);setModified(true);
  }
  function confirm() {
    if(locked||!pending)return;
    const point=parseStopCoordinate(pending.lat,pending.lng);
    if(!point){setMessage("Введите действительные широту и долготу.");return;}
    const current=nativeRows(getFields());
    if(pending.kind==="add"){
      if(!title.trim()){setMessage("Укажите название остановки.");return;}
      if(current.some(row=>row.coordinate?.lat===point.lat&&row.coordinate.lng===point.lng)){setMessage("Такая точка уже есть. Выберите её или измените координаты.");return;}
      const order=Math.max(0,...current.map(row=>Number.isFinite(row.order)?row.order:0))+1;
      addFieldRow({path,schemaPath:path,rowIndex:current.length,subFieldState:{
        title:fieldValue(title.trim()),description:fieldValue(description),lat:fieldValue(point.lat),lng:fieldValue(point.lng),
        order:fieldValue(order),published:fieldValue(published),whatToNotice:fieldValue(""),timeOnSite:fieldValue(""),image:fieldValue(null),
      }});
    }else{
      const row=current.find(row=>row.id===pending.id);
      if(!row||row.coordinate?.lat!==pending.previous?.lat||row.coordinate?.lng!==pending.previous?.lng){setMessage("Остановка изменилась. Отмените действие и выберите её снова.");return;}
      if(current.some(other=>other.id!==row.id&&other.coordinate?.lat===point.lat&&other.coordinate.lng===point.lng)){setMessage("На этих координатах уже есть остановка.");return;}
      update(`${path}.${row.index}.lat`,point.lat);update(`${path}.${row.index}.lng`,point.lng);
    }
    markGeometry();setCenter(null);setZoom(null);setPending(null);setUndo(null);setMessage("Изменение внесено в форму. Сохраните маршрут обычной кнопкой.");
  }
  function reorder(id:string,direction:number){
    if(locked||pending)return;const current=nativeRows(getFields()),from=current.findIndex(row=>row.id===id),to=from+direction;
    if(from<0||to<0||to>=current.length)return;
    moveFieldRow({path,moveFromIndex:from,moveToIndex:to});
    moveArrayIndex(current,from,to).forEach((_,index)=>update(`${path}.${index}.order`,index+1));
    markGeometry();setUndo(null);setMessage("Порядок обновлён в форме.");
  }
  function remove() {
    if(locked||!deleteId)return;const currentFields=getFields(),current=nativeRows(currentFields),row=current.find(row=>row.id===deleteId);
    if(!row)return;const prefix=`${path}.${row.index}.`,state:FormState={};
    for(const [key,value] of Object.entries(currentFields))if(key.startsWith(prefix))state[key.slice(prefix.length)]={...value};
    if(!state.id?.value){setMessage("Строка ещё загружается. Повторите позже.");return;}
    removeFieldRow({path,rowIndex:row.index});markGeometry();setUndo({index:row.index,state,revision,remaining:current.filter(r=>r.id!==row.id).map(r=>r.id)});setSelected(null);setDeleteId(null);setMessage("Остановка удалена из формы. Можно восстановить до сохранения.");
  }
  function restore(){
    if(locked||!undo||!modified||undo.revision!==revision)return;const current=nativeRows(getFields());
    if(current.map(r=>r.id).join("|")!==undo.remaining.join("|")){setMessage("Список изменился; восстановление отменено, чтобы не перезаписать данные.");return;}
    addFieldRow({path,schemaPath:path,rowIndex:undo.index,subFieldState:undo.state});markGeometry();setUndo(null);setMessage("Остановка восстановлена.");
  }
  const surfaceRef=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState({width:640,height:320});
  useEffect(()=>{const node=surfaceRef.current;if(!node)return;const watcher=new ResizeObserver(()=>{if(node.clientWidth>0&&node.clientHeight>0)setSize({width:node.clientWidth,height:node.clientHeight});});watcher.observe(node);return()=>watcher.disconnect();},[]);
  const fit=fitStopViewport(rows.flatMap(r=>r.coordinate?[r.coordinate]:[]),size.width,size.height);
  const viewport={center:center??fit?.center??fallbackCenter,zoom:zoom??fit?.zoom??15,width:size.width,height:size.height};
  const tiles=useStopTileLayer(viewport);
  const localRect=localStopMapRect(viewport);
  const [localLoaded,setLocalLoaded]=useState(false);
  const [localFailed,setLocalFailed]=useState(false);
  const localImageRef=useRef<HTMLImageElement|null>(null);
  const bindLocalImage=useCallback((image:HTMLImageElement|null)=>{
    localImageRef.current=image;
    setLocalLoaded(localStopMapImageReady(image));
  },[]);
  const localVisible=Boolean(localRect&&!localFailed);
  const localReady=localVisible&&localLoaded&&!tiles.ready;
  const projectStop=(point:StopCoordinate)=>localReady&&localRect
    ?localStopMapPoint(point,localRect)??viewportPoint(point,viewport)
    :viewportPoint(point,viewport);
  const candidate=pending?parseStopCoordinate(pending.lat,pending.lng):null;
  const candidatePixel=candidate?projectStop(candidate):null;
  const markerLayout=layoutStopMarkers(rows.flatMap(row=>row.coordinate?[{id:row.id,...projectStop(row.coordinate)}]:[]),viewport.width,viewport.height,{
    selected,
    avoid:tiles.ready&&tiles.logo?[{left:viewport.width-88,top:viewport.height-48,width:88,height:48}]:[],
  });
  const markerById=new Map(markerLayout.map(marker=>[marker.id,marker]));
  const crowded=markerLayout.some(marker=>marker.label===null);
  const sharedAnchor=markerLayout.some(marker=>marker.coincident);
  const closeAnchors=markerLayout.some(marker=>marker.nearby);
  function pan(dx:number,dy:number){const point=coordinateAtPixel(viewport.width/2+dx,viewport.height/2+dy,viewport);if(point)setCenter(point);}
  const controls={display:"flex",gap:8,flexWrap:"wrap" as const,alignItems:"center"};
  return <section className={styles.picker} aria-label="Редактор остановок" style={{border:"1px solid var(--theme-elevation-200)",borderRadius:8,padding:16,marginBottom:20}}>
    <h3>Остановки маршрута</h3>
    <p>Добавьте остановку, выберите место на карте или введите координаты вручную, затем подтвердите. Изменения попадут в форму маршрута; чтобы сохранить их, нажмите обычную кнопку сохранения маршрута.</p>
    <p role="status">{tiles.ready?"Подложка Яндекс Карт.":localReady?"Локальная карта улиц (OpenStreetMap): только сохранённая область исторического центра, отмеченная пунктиром.":localVisible?"Загружается локальная карта улиц.":localRect&&localFailed?"Не удалось загрузить локальную карту.":"За пределами сохранённой области доступна только координатная схема."} {!tiles.ready&&"Это не карта всего Иркутска. За границей области или без загруженной карты указывайте точные координаты вручную."}</p>
    <div style={controls} role="group" aria-label="Действия с остановками">
      <button type="button" disabled={locked} onClick={()=>stage("add")}>Добавить остановку</button>
      <button type="button" disabled={locked||!chosen} onClick={()=>stage("move")}>Переместить выбранную</button>
    </div>
    <div style={{...controls,marginTop:8}} role="group" aria-label="Управление картой">
      <button type="button" disabled={!chosen?.coordinate} onClick={()=>chosen?.coordinate&&setCenter(chosen.coordinate)}>Центр на остановке</button>
      <button type="button" disabled={viewport.zoom<=10} onClick={()=>setZoom(viewport.zoom-1)}>− Масштаб</button>
      <button type="button" disabled={viewport.zoom>=18} onClick={()=>setZoom(viewport.zoom+1)}>+ Масштаб</button>
      <button type="button" onClick={()=>{setCenter(fallbackCenter);setZoom(15);if(localFailed){setLocalFailed(false);setLocalLoaded(false);}}}>К сохранённой карте</button>
      <button type="button" onClick={()=>{setCenter(null);setZoom(null);}}>Все остановки</button>
      <button type="button" aria-label="Панорама влево" onClick={()=>pan(-Math.min(100,viewport.width/3),0)}>←</button><button type="button" aria-label="Панорама вправо" onClick={()=>pan(Math.min(100,viewport.width/3),0)}>→</button><button type="button" aria-label="Панорама вверх" onClick={()=>pan(0,-Math.min(100,viewport.height/3))}>↑</button><button type="button" aria-label="Панорама вниз" onClick={()=>pan(0,Math.min(100,viewport.height/3))}>↓</button>
    </div>
    <div ref={surfaceRef} className={styles.surface} style={{position:"relative",margin:"12px 0",background:"var(--theme-elevation-50)",border:"1px solid var(--theme-elevation-200)",height:"clamp(240px, 34vw, 320px)",maxWidth:640,overflow:"hidden"}}
      aria-label={tiles.ready?"Карта остановок Яндекс Карт":localReady?"Локальная карта остановок OpenStreetMap":"Координатная схема без подложки"} onClick={event=>{
        if(locked||!pending)return;const box=event.currentTarget.getBoundingClientRect();const x=event.clientX-box.left-event.currentTarget.clientLeft,y=event.clientY-box.top-event.currentTarget.clientTop;
        // The displayed local raster is equirectangular. Never stage a street
        // click based on a stale loaded flag, hidden image or Mercator estimate.
        if(event.currentTarget.clientWidth!==viewport.width||event.currentTarget.clientHeight!==viewport.height)return;
        if(x<0||y<0||x>viewport.width||y>viewport.height)return;
        const point=tiles.ready?coordinateAtPixel(x,y,viewport)
          :localReady&&localRect&&event.currentTarget.contains(localImageRef.current)?localStopMapCoordinateAtClientPoint(localImageRef.current,event.clientX,event.clientY):null;
        if(!point){setMessage("В этой точке нет загруженной карты. Укажите точные координаты вручную.");return;}
        setPending({...pending,lat:String(point.lat),lng:String(point.lng)});setMessage("");
      }}>
      {tiles.ready?tiles.tiles.map(tile=><img key={`${tile.z}/${tile.x}/${tile.y}`} src={tile.url} alt="" draggable={false} style={{position:"absolute",left:`${tile.left/viewport.width*100}%`,top:`${tile.top/viewport.height*100}%`,width:`${256/viewport.width*100}%`,height:`${256/viewport.height*100}%`,pointerEvents:"none",maxWidth:"none"}} />) : localVisible&&localRect?<img data-local-stop-basemap src={R1_STATIC_ASSET} alt="" draggable={false} ref={bindLocalImage}
        onLoad={event=>{if(event.currentTarget===localImageRef.current)setLocalLoaded(localStopMapImageReady(event.currentTarget));}}
        onError={event=>{if(event.currentTarget===localImageRef.current){setLocalFailed(true);setLocalLoaded(false);}}}
        style={{position:"absolute",left:localRect.left,top:localRect.top,width:localRect.width,height:localRect.height,maxWidth:"none",pointerEvents:"none",outline:"1px dashed #54869c"}} />
        :<span style={{position:"absolute",top:8,left:8}}>Координатная схема без карты улиц · z{viewport.zoom}</span>}
      {tiles.ready&&tiles.logo&&<a href="https://yandex.ru/maps/" target="_blank" rel="noopener noreferrer" aria-label="Яндекс Карты" onClick={event=>event.stopPropagation()} style={{position:"absolute",bottom:0,right:0,zIndex:6}}><img src={tiles.logo} alt="Яндекс Карты" style={{display:"block",width:88,height:48}} /></a>}
      {candidatePixel&&candidatePixel.x>=0&&candidatePixel.x<=viewport.width&&candidatePixel.y>=0&&candidatePixel.y<=viewport.height&&<span aria-label="Предлагаемая координата" style={{position:"absolute",left:`${candidatePixel.x/viewport.width*100}%`,top:`${candidatePixel.y/viewport.height*100}%`,transform:"translate(-50%,-50%)",border:"2px solid #1c7299",background:"white",color:"#1c7299",borderRadius:24,padding:8,pointerEvents:"none",zIndex:4}}>+</span>}
      <svg className={styles.markerLeaders} aria-hidden="true" focusable="false" viewBox={`0 0 ${viewport.width} ${viewport.height}`} preserveAspectRatio="none">
        {markerLayout.map(({id,anchor,label})=>label&&(Math.abs(label.x-anchor.x)>0.01||Math.abs(label.y-anchor.y)>0.01)&&<g key={id} data-stop-marker-leader={id}>
          <line x1={anchor.x} y1={anchor.y} x2={label.x} y2={label.y} stroke="white" strokeWidth={3.5} strokeLinecap="round" />
          <line x1={anchor.x} y1={anchor.y} x2={label.x} y2={label.y} stroke={selected===id?"#1c7299":"#124962"} strokeWidth={1.5} strokeLinecap="round" />
        </g>)}
      </svg>
      {markerLayout.map(({id,anchor})=><span key={id} aria-hidden="true" data-stop-marker-anchor={id} data-selected={selected===id}
        className={styles.stopAnchor} style={{left:anchor.x,top:anchor.y}} />)}
      {rows.map(row=>{
        const placement=markerById.get(row.id);if(!placement?.label)return null;
        const number=row.order||row.index+1;
        return <button key={row.id} type="button" data-stop-marker-label={row.id} aria-label={`Остановка ${number}: ${row.title||"Без названия"}`} aria-pressed={selected===row.id}
          className={styles.stopMarker} disabled={Boolean(pending)} onClick={event=>{event.stopPropagation();setSelected(row.id);if(row.coordinate)setCenter(row.coordinate);setPending(null);}}
          style={{left:placement.label.x,top:placement.label.y}}><span className={styles.stopBadge} aria-hidden="true">{number}</span></button>;
      })}
    </div>
    {sharedAnchor&&<p className={styles.markerHint}>Некоторые остановки находятся в одной точке карты. Выберите номер или остановку в списке.</p>}
    {!sharedAnchor&&closeAnchors&&<p className={styles.markerHint}>Некоторые точки очень близко. При необходимости увеличьте масштаб.</p>}
    {crowded&&<p className={styles.markerHint}>Часть точек показана без номеров: увеличьте масштаб или выберите остановку в списке.</p>}
    {chosen&&markerById.get(chosen.id)?.label===null&&<p className={styles.markerHint}>Выбрана остановка {chosen.order||chosen.index+1}: {chosen.title||"Без названия"}. Номер не помещается на карте — увеличьте масштаб.</p>}
    {pending&&<p className={styles.markerHint}>Сейчас выбираются координаты: нажмите на загруженную карту или заполните поля широты и долготы ниже.</p>}
    {!tiles.ready&&rows.some(row=>row.coordinate&&!isLocalStopMapCoordinate(row.coordinate))&&<p className={styles.markerHint}>Есть остановки вне сохранённой карты. Их расположение показано только на координатной схеме; точные координаты можно изменить вручную.</p>}
    <details style={{margin:"12px 0"}}>
      <summary>Дополнительная внешняя подложка (Яндекс Карты)</summary>
      <p className={styles.markerHint}>Доступна только если сервис подключён. Для работы с остановками и сохранения маршрута она не нужна.</p>
      <button type="button" disabled={tiles.checking} onClick={()=>tiles.enabled?tiles.disable():void tiles.activate()}>{tiles.enabled?"Скрыть подложку":"Показать подложку"}</button>
    </details>
    {tiles.ready&&<div style={controls}><a href="https://yandex.ru/maps/" target="_blank" rel="noopener noreferrer">Открыть в Картах</a><a href="https://yandex.ru/legal/maps_termsofuse" target="_blank" rel="noopener noreferrer">Условия использования Яндекс Карт</a></div>}
    {!tiles.ready&&localVisible&&<div style={controls}><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a><span>Данные {R1_STATIC_DATA_DATE} · только сохранённая область</span><a href={R1_STATIC_SOURCE} download>Исходные данные</a></div>}
    {tiles.error&&<p role="status">Внешняя подложка недоступна. Координаты в форме не изменены.</p>}
    {tiles.enabled&&!tiles.ready&&!tiles.error&&<p role="status">Загрузка подложки…</p>}
    {pending&&<div style={{display:"grid",gap:8}}>
      <strong>{pending.kind==="add"?"Новая остановка":"Новые координаты выбранной остановки"}</strong>
      <label>Широта<input inputMode="decimal" value={pending.lat} onChange={e=>setPending({...pending,lat:e.target.value})}/></label>
      <label>Долгота<input inputMode="decimal" value={pending.lng} onChange={e=>setPending({...pending,lng:e.target.value})}/></label>
      {pending.kind==="add"&&<><label>Название<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Описание<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label><label><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/> Показывать после публикации маршрута</label></>}
      <div style={controls}><button type="button" disabled={locked} onClick={confirm}>Подтвердить</button><button type="button" onClick={()=>setPending(null)}>Отменить</button></div>
    </div>}
    <ol style={{paddingLeft:24}}>
      {rows.map((row,index)=><li key={row.id} style={{margin:"8px 0"}}>
        <div style={controls}><button type="button" aria-pressed={row.id===selected} onClick={()=>{setSelected(row.id);if(row.coordinate)setCenter(row.coordinate);setPending(null);}}>{row.title||"Без названия"}</button><span>{row.coordinate?`${row.coordinate.lat}, ${row.coordinate.lng}`:"Координаты не заданы"} · {row.published?"Открытая":"Скрытая"}{!tiles.ready&&row.coordinate&&!isLocalStopMapCoordinate(row.coordinate)?" · вне сохранённой карты":""}</span>
        <button type="button" disabled={locked||index===0||!!pending} aria-label={`Выше: ${row.title}`} onClick={()=>reorder(row.id,-1)}>↑</button><button type="button" disabled={locked||index===rows.length-1||!!pending} aria-label={`Ниже: ${row.title}`} onClick={()=>reorder(row.id,1)}>↓</button><button type="button" disabled={locked} onClick={()=>{setDeleteId(row.id);setPending(null);}}>Удалить</button></div>
        {deleteId===row.id&&<div style={controls}>Удалить эту остановку из формы?<button type="button" disabled={locked} onClick={remove}>Да, удалить</button><button type="button" onClick={()=>setDeleteId(null)}>Отмена</button></div>}
      </li>)}
    </ol>
    {undo&&modified&&undo.revision===revision&&<button type="button" disabled={locked} onClick={restore}>Восстановить удалённую остановку</button>}
    <p role="status">{message}</p><p>Название, подробное описание, фото и другие поля существующих остановок можно редактировать ниже в нативных полях. Изменение положения или порядка скрывает старую линию до повторной проверки.</p>
  </section>;
}