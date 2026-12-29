"use client";

import {useEffect,useId,useMemo,useRef,useState} from "react";
import type {RoutePoint} from "@/lib/data/routes";
import {projectR1Point,R1_STATIC_SOURCE,R1_STATIC_DATA_DATE} from "@/lib/route-geometry/r1-static-preview";
import atlasData from "@/lib/route-geometry/r1-atlas-data.json";
import {mountR1Atlas,type R1AtlasHandle} from "./r1-atlas-engine";
import {LandmarkScheme} from "./landmark-scheme";
import { PublicInfoIcon } from "@/components/visual/public-info-icon";
import { Stamp } from "lucide-react";
import styles from "./r1-atlas.module.css";

/** Geometry is the accepted, bounded OSM extract. Point text/coordinates come from
 * the current public route, never the proof snapshot or a parallel store. */
export function R1InteractiveAtlas({points,activePointId,onPointSelect}:{points:RoutePoint[];activePointId?:string|null;onPointSelect?:(point:RoutePoint|null)=>void}) {
  const root=useRef<HTMLDivElement>(null);
  const clip=useId();
  const hint=useId();
  const info=useId();
  const [localSelected,setLocalSelected]=useState(points[0]?.id);
  const selected=activePointId ?? localSelected;
  const engine=useRef<R1AtlasHandle|null>(null);
  const latestSelection=useRef(onPointSelect);
  useEffect(()=>{latestSelection.current=onPointSelect},[onPointSelect]);
  const [failed,setFailed]=useState(false);
  const [infoOpen,setInfoOpen]=useState(false);
  const data=useMemo(()=>{
    const ordered=[...points].sort((a,b)=>a.order-b.order);
    if(!ordered.length||ordered.length>12||new Set(ordered.map(p=>p.id)).size!==ordered.length||new Set(ordered.map(p=>p.order)).size!==ordered.length)return null;
    const projected=ordered.map(p=>{
      const xy=projectR1Point(p);
      return xy?{id:p.id,order:p.order,title:p.title,hasStamp:Boolean(p.passportStamp),x:xy.x*2,y:xy.y*2}:null;
    });
    if(projected.some(p=>!p))return null;
    return {...atlasData,points:projected.filter(p=>p!==null)};
  },[points]);
  useEffect(()=>{
    if(!data||!root.current)return;
    try{
      const handle=mountR1Atlas(root.current,data,id=>{
        setLocalSelected(id);
        latestSelection.current?.(points.find(p=>p.id===id)??null);
      });
      engine.current=handle;
      return ()=>{engine.current=null;handle.dispose()};
    }
    catch{queueMicrotask(()=>setFailed(true));}
  },[data,points]);
  useEffect(()=>{if(selected)engine.current?.select(selected)},[data,selected]);
  if(!data||failed)return <LandmarkScheme points={points} osmCoordinates staticMap onPointSelect={onPointSelect}/>;
  const point=points.find(p=>p.id===selected)??[...points].sort((a,b)=>a.order-b.order)[0];
  const g=atlasData.geometry;
  return <section className={styles.card} aria-label="Интерактивная карта маршрута" data-r1-atlas>
    <div className={styles.layout} ref={root}>
      <div className={styles.mapColumn}>
        <p id={hint} className={styles.hint}>Приближайте карту и выбирайте остановки. На телефоне карту можно перемещать и масштабировать двумя пальцами.</p>
        <div className={styles.toolbar} aria-label="Управление масштабом">
          <button type="button" className={styles.control} data-atlas-zoom-in aria-label="Приблизить">+</button>
          <button type="button" className={styles.control} data-atlas-zoom-out aria-label="Отдалить">−</button>
          <button type="button" className={styles.control} data-atlas-reset aria-label="Сбросить масштаб и положение">Сброс</button>
          <output className={styles.zoom} data-atlas-zoom-status aria-live="polite">Общий вид</output>
        </div>
        <div className={styles.map} tabIndex={0} data-atlas-map data-lenis-prevent-wheel="" aria-label="Карта улиц и остановок" aria-describedby={hint}>
          <svg className={styles.base} data-atlas-vector-map viewBox="0 0 960 580" aria-hidden="true">
            <defs><clipPath id={clip}><rect width="960" height="580"/></clipPath></defs>
            <rect width="960" height="580" fill="#f5f2ea"/>
            <g clipPath={`url(#${clip})`} strokeLinejoin="round" strokeLinecap="round">
              <path d={g.parks} stroke="#cdddc9" fill="#dbe7d6" strokeWidth=".7" vectorEffect="non-scaling-stroke"/>
              <path className={styles.buildings} d={g.buildings} stroke="#d6cfc0" fill="#e8e0d0" strokeWidth=".4" vectorEffect="non-scaling-stroke"/>
              <path d={g.paths} stroke="#c9bbaa" fill="none" strokeWidth=".9" strokeDasharray="2 2" vectorEffect="non-scaling-stroke"/>
              <path d={g.minor} stroke="#c4bcad" fill="none" strokeWidth="4" vectorEffect="non-scaling-stroke"/>
              <path d={g.minor} stroke="#fffdf7" fill="none" strokeWidth="2.8" vectorEffect="non-scaling-stroke"/>
              <path d={g.major} stroke="#bda782" fill="none" strokeWidth="7" vectorEffect="non-scaling-stroke"/>
              <path d={g.major} stroke="#fff5dd" fill="none" strokeWidth="5" vectorEffect="non-scaling-stroke"/>
              <g className={styles.labels} data-atlas-street-labels/>
            </g>
            <g data-atlas-leaders/><g data-atlas-anchors/>
            <rect x=".6" y=".6" width="958.8" height="578.8" fill="none" stroke="#54869c" strokeDasharray="3 4" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
          </svg>
          <div className={styles.markerLayer}>{data.points.map(p=><button type="button" key={p.id} data-marker-id={p.id} data-order={p.order} aria-label={`Остановка ${p.order}: ${p.title}${p.hasStamp?", печать в Паспорт":""}`} aria-pressed={p.id===selected} className={styles.marker} style={{left:`${p.x/960*100}%`,top:`${p.y/580*100}%`}}><span aria-hidden="true">{p.order}</span>{p.hasStamp&&<i className={styles.stampBadge} aria-hidden="true" data-atlas-stamp><Stamp size={11} strokeWidth={2.2}/></i>}</button>)}</div>
        </div>
        <div className={styles.footer}><span className={styles.scale} aria-hidden="true"><i data-atlas-scale-line/><span data-atlas-scale-label>≈200 м</span></span><div className={styles.attribution}><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a><button type="button" className="public-info-trigger" aria-label="О карте" aria-controls={info} aria-expanded={infoOpen} onClick={()=>setInfoOpen(v=>!v)}><PublicInfoIcon /></button></div></div>
        <div id={info} hidden={!infoOpen} className={styles.info}><p>Данные от {R1_STATIC_DATA_DATE}. Пунктирная линия обозначает границу данных. Масштаб приблизительный, пешеходная траектория не рассчитана.</p><p><a href={R1_STATIC_SOURCE} download>Исходные данные OSM</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a></p></div>
        <span className="sr-only" role="status"><span data-atlas-active-title>{point.title}</span></span>
      </div>

    </div>
    <noscript><p>Интерактивные элементы недоступны без JavaScript. Описание и порядок доступны в списке остановок.</p></noscript>
  </section>;
}
