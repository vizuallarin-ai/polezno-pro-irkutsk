"use client";

import {useEffect,useId,useMemo,useRef,useState,useSyncExternalStore} from "react";
import type {Route,RoutePoint} from "@/lib/data/routes";
import {navigatorPointLinks} from "@/lib/navigator-point-links";
import {NavigatorIconLinks} from "@/components/visual/navigator-icon-links";
import {passportStampHref} from "@/lib/route-passport-stamps";
import {Stamp} from "lucide-react";
import {r1BuildHandoff,r1OrderedStops} from "@/lib/route-geometry/r1-handoff";
import {routeAtlasPresentation,BOUNDED_ATLAS_NOTICE} from "@/lib/route-geometry/route-atlas-presentation";
import {RouteMap} from "./route-map";
import {ManagedText} from "@/components/cms/managed-text";
import {SELF_GUIDED_PASSAGE_TITLE,SELF_GUIDED_PASSAGE_TEXT} from "@/lib/route-geometry/r1-passage";
import {RoutePointBody,RoutePointEditorialNote,RoutePointsList} from "./route-points-list";
import {R1RouteHandoff} from "./r1-route-handoff";
import styles from "./r1-route-explorer.module.css";

const subscribe=()=>()=>{};
const clientSnapshot=()=>true;
const serverSnapshot=()=>false;
const desktopQuery="(min-width:841px)";

/** A native details element is the sole instance of each public stop body.
 * After hydration the same details become a controlled, single-open accordion. */
type SelfGuidedPassage = "heading" | "compact";

export function R1RouteExplorer({route,selfGuidedPassage,travelerMode=false}:{route:Route;selfGuidedPassage?:SelfGuidedPassage;travelerMode?:boolean}) {
  const points=useMemo(()=>[...route.points].sort((a,b)=>a.order-b.order),[route.points]);
  if(!points.length)return <p className="text-sm text-muted-foreground">Остановки маршрута пока не опубликованы.</p>;
  if(new Set(points.map(point=>point.id)).size!==points.length)return <RoutePointsList points={points}/>;
  return <Explorer key={route.id} route={route} points={points} selfGuidedPassage={selfGuidedPassage} travelerMode={travelerMode}/>;
}

function Explorer({route,points,selfGuidedPassage,travelerMode}:{route:Route;points:RoutePoint[];selfGuidedPassage?:SelfGuidedPassage;travelerMode:boolean}) {
  const enhanced=useSyncExternalStore(subscribe,clientSnapshot,serverSnapshot);
  const [selectedId,setSelectedId]=useState(points[0].id);
  const [composing,setComposing]=useState(false);
  const [hashRequest,setHashRequest]=useState(0);
  const active=points.find(p=>p.id===selectedId)??points[0];
  const activeIndex=points.indexOf(active);
  const panel=useRef<HTMLDivElement>(null);
  const card=useRef<HTMLDivElement>(null);
  const action=useRef<HTMLButtonElement>(null);
  const rows=useRef(new Map<string,HTMLDetailsElement>());
  const pendingScroll=useRef(false);
  const explicitHash=useRef(false);
  const panelId=useId();
  const composerId=useId();
  const selectId=useId();
  const navigation=navigatorPointLinks({coordinates:active.coordinates});
  const presentation=routeAtlasPresentation(route);
  // The supported composer produces pedestrian links only. Preserve the R1
  // pilot; generic Baikal/other travel formats retain individual point links.
  const handoffAvailable=Boolean(r1OrderedStops(points))&&(presentation==="r1"||(presentation==="bounded"&&(route.format==="walking"||route.format==="author"||route.format==="gastro")));

  function select(id:string) {
    if(!points.some(p=>p.id===id))return;
    if(id===active.id&&!composing)return;
    pendingScroll.current=true;
    setComposing(false);
    setSelectedId(id);
  }

  useEffect(()=>{
    // Explicit links remain supported. Normal pin/accordion interaction does
    // not write location.hash or scroll the document.
    let alive=true;
    const sync=()=>{
      if(!alive)return;
      let fragment:string;
      try{fragment=decodeURIComponent(window.location.hash.slice(1));}catch{return;}
      const point=points.find(p=>"point-"+p.id===fragment);
      if(!point)return;
      pendingScroll.current=true;
      explicitHash.current=true;
      setComposing(false);
      setSelectedId(point.id);
      // Force a committed render even when the fragment names the current stop.
      setHashRequest(version=>version+1);
    };
    queueMicrotask(sync);
    window.addEventListener("hashchange",sync);
    return ()=>{alive=false;window.removeEventListener("hashchange",sync)};
  },[points]);

  useEffect(()=>{
    if(!enhanced||!pendingScroll.current)return;
    pendingScroll.current=false;
    const fragment=explicitHash.current;
    explicitHash.current=false;
    const frame=requestAnimationFrame(()=>{
      const desktop=matchMedia(desktopQuery).matches;
      const row=rows.current.get(active.id);
      if(fragment){
        if(desktop)card.current?.scrollIntoView({block:"start"});
        else row?.scrollIntoView({block:"start"});
      }
      if(!desktop)return;
      const list=panel.current;
      if(!list)return;
      if(composing){list.scrollTop=0;return;}
      if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
    });
    return ()=>cancelAnimationFrame(frame);
  },[active.id,composing,enhanced,hashRequest]);

  function handleMap(point:RoutePoint|null) {
    if(!point)return;
    // Touch taps need not focus the marker. If the composer currently contains
    // focus, return it to the persistent action rather than hiding that focus.
    if(composing&&panel.current?.contains(document.activeElement))action.current?.focus({preventScroll:true});
    select(point.id);
  }

  function toggleComposer() {
    pendingScroll.current=true;
    setComposing(v=>!v);
  }

  return <div ref={card} className={styles.card} data-r1-explorer data-enhanced={enhanced}>
    <div className={styles.mapSurface}>
      {selfGuidedPassage&&<div className={styles.passage} data-r1-self-guided-passage>
        {selfGuidedPassage==="heading"&&<h3><ManagedText field="walks_routedetailcli_02"/></h3>}
        <p><strong>{SELF_GUIDED_PASSAGE_TITLE}</strong> <span>{SELF_GUIDED_PASSAGE_TEXT}</span></p>
      </div>}
      {presentation==="bounded"?<p className={styles.routeNotice} data-bounded-atlas-markers-only>{BOUNDED_ATLAS_NOTICE}</p>:route.geometry?.showRouteLine===false&&<p className={styles.routeNotice}>На карте отмечены остановки. Путь между ними построит навигатор.</p>}
      <RouteMap mode="detail" route={route} activePointId={active.id} onPointSelect={handleMap}/>
    </div>
    <div className={styles.panel}>
      {enhanced&&<div className={styles.panelHead} data-r1-explorer-actions>
        <div className={styles.panelLabel}>
          <span>{composing?"Конструктор маршрута":"Остановка "+(activeIndex+1)+" из "+points.length}</span>
          {!composing&&<span className={styles.selectedLabel}>{active.title}</span>}
        </div>
        {!composing&&<div className={styles.mobileControls}>
          <div className={styles.stepControls}>
            <button type="button" className={styles.stepButton} disabled={activeIndex===0} onClick={()=>select(points[activeIndex-1].id)}>← <span>Назад</span></button>
            <button type="button" className={styles.stepButton} disabled={activeIndex===points.length-1} onClick={()=>select(points[activeIndex+1].id)}><span>Далее</span> →</button>
          </div>
          <label htmlFor={selectId}>Все остановки</label>
          <select id={selectId} value={active.id} onChange={event=>select(event.target.value)} className={styles.select}>
            {points.map(point=><option key={point.id} value={point.id}>{point.order}. {point.title}</option>)}
          </select>
        </div>}
        <div className={styles.actions}>
          {!composing&&(navigation.yandex?<NavigatorIconLinks {...navigation} label={active.title} routeStop activeStop/>:<button type="button" className="sh-button sh-button--secondary min-h-[44px]" disabled>Координаты не указаны</button>)}
          {handoffAvailable&&<button ref={action} type="button" className="sh-button sh-button--primary min-h-[44px]" onClick={toggleComposer} aria-controls={composerId} aria-expanded={composing}>{composing?"Назад к остановкам":"Составить маршрут"}</button>}
        </div>
      </div>}
      <div id={panelId} ref={panel} className={styles.panelContent} data-r1-explorer-panel data-lenis-prevent>
        <div hidden={composing} className={styles.stopList} aria-label="Остановки маршрута">
          {points.map(point=><details key={point.id} id={"point-"+point.id} data-r1-stop-details data-active={point.id===active.id} className={styles.stop} open={point.id===active.id}
            ref={el=>{if(el)rows.current.set(point.id,el);else rows.current.delete(point.id)}}>
            <summary className={styles.summary} onClick={event=>{event.preventDefault();select(point.id)}}>
              <span className={styles.number} aria-hidden="true">{point.order}</span>
              <span className={styles.stopTitle}>{point.title}{point.time&&<small>{point.time}</small>}</span>
              <span className={styles.chevron} aria-hidden="true">⌄</span>
            </summary>
            <div className={styles.stopBody}>
              <RoutePointBody point={point}/>
              <RoutePointEditorialNote point={point}/>
              {point.passportStamp&&<aside data-route-passport-stamp className={styles.stampNotice}>
                <div className={styles.stampHeading}><Stamp size={18} aria-hidden="true"/><strong>Печать в Паспорт путешественника</strong></div>
                <p className="whitespace-pre-line">{point.passportStamp.stampConditions}</p>
                <a className="sh-button sh-button--secondary min-h-[44px] no-underline" href={passportStampHref(point.passportStamp)}>{travelerMode?"Условия получения печати на сайте":"Условия получения печати"}</a>
              </aside>}
              {!enhanced&&<NavigatorIconLinks {...navigatorPointLinks({coordinates:point.coordinates})} label={point.title} routeStop/>}
            </div>
          </details>)}
        </div>
        {handoffAvailable&&<div id={composerId} hidden={!composing}><R1RouteHandoff points={points} embeddedOpen={composing}/></div>}
      </div>
      {!enhanced&&handoffAvailable&&<noscript><p className="text-sm text-muted-foreground">Вы можете открыть весь маршрут в навигаторе:</p><a className="sh-button sh-button--secondary min-h-[44px]" href={r1BuildHandoff(points)!.yandex} target="_blank" rel="noopener noreferrer">Яндекс.Карты</a></noscript>}
    </div>
  </div>;
}
