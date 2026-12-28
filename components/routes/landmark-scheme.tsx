"use client";

import { useId, useState } from "react";
import { R1StaticMap } from "./r1-static-map";
import { layoutR1StaticPreview, R1_STATIC_SOURCE, R1_STATIC_DATA_DATE } from "@/lib/route-geometry/r1-static-preview";
import type { RoutePoint } from "@/lib/data/routes";
import { LANDMARK_VIEW, layoutLandmarks } from "@/lib/route-geometry/landmark-scheme";
import { UNAVAILABLE_STREET_MAP_NOTICE } from "@/lib/route-geometry/route-atlas-presentation";

export function LandmarkScheme({points,osmCoordinates=false,staticMap=false,mapUnavailable=false,onPointSelect}:{points:RoutePoint[];osmCoordinates?:boolean;staticMap?:boolean;mapUnavailable?:boolean;onPointSelect?:(point:RoutePoint|null)=>void}) {
  const [imageFailed,setImageFailed]=useState(false);
  const [infoOpen,setInfoOpen]=useState(false);
  const infoId=useId();
  const hasStreetMap=staticMap&&!imageFailed&&!!layoutR1StaticPreview(points);
  const landmarks=layoutLandmarks(points);
  if (!landmarks.length) return <p className="border border-border bg-muted/20 p-5 text-sm text-muted-foreground">Координаты ориентиров уточняются. Воспользуйтесь описанием остановок в списке.</p>;
  return (
    <section aria-label={hasStreetMap?"Карта ориентиров":"Схема ориентиров"} className="border border-border bg-card p-4 sm:p-6">
      {mapUnavailable&&!hasStreetMap&&<p className="mb-2 text-sm text-muted-foreground" data-route-map-unavailable>{UNAVAILABLE_STREET_MAP_NOTICE}</p>}
      <h3 className="text-base font-medium text-foreground">{hasStreetMap?"Карта ориентиров":"Схема ориентиров"}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{hasStreetMap?"Улицы и остановки. Номера обозначают места, а не линию маршрута.":"Относительное положение остановок по их координатам. Это не уличная карта и не пешеходный маршрут. Север вверху."}</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center">
        {hasStreetMap ? <div className="min-w-0">
          <div className="w-full border border-border"><R1StaticMap points={points} onError={()=>setImageFailed(true)} infoId={infoId} infoOpen={infoOpen} onToggleInfo={()=>setInfoOpen(open=>!open)}/></div>
          <div id={infoId} hidden={!infoOpen} data-r1-map-info className="mt-3 rounded-lg border border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">О карте</p>
        <p className="mt-1">Картографические данные от {R1_STATIC_DATA_DATE}. Север вверху, масштаб приблизительный. Номера вынесены для читаемости; тонкие указатели обозначают только соответствующие координаты.</p>
        <p className="mt-2">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">OpenStreetMap contributors · ODbL 1.0</a>. <a href={R1_STATIC_SOURCE} className="underline underline-offset-2" download>Исходные открытые данные</a>.</p>
      </div>
        </div> : <svg viewBox={`0 0 ${LANDMARK_VIEW.width} ${LANDMARK_VIEW.height}`} aria-hidden="true" focusable="false" className="w-full max-w-xl mx-auto border border-border bg-muted/20 text-baikal">
          <g fill="currentColor" opacity=".7"><path d="M24 36 L28 25 L32 36 L28 33 Z"/><text x="28" y="20" textAnchor="middle" fontSize="11">С</text></g>
          {landmarks.map(({point,x,y,label})=>label&&<line key={point.id} x1={x} y1={y} x2={label.x} y2={label.y} stroke="currentColor" strokeWidth="1" opacity=".55"/>)}
          {landmarks.map(({point,x,y})=><circle key={point.id} cx={x} cy={y} r="3.5" fill="currentColor"/>)}
          {landmarks.map(({point,label})=>label&&<g key={point.id}><circle cx={label.x} cy={label.y} r="10" fill="currentColor"/><text x={label.x} y={label.y} fill="white" fontSize="10" fontWeight="600" textAnchor="middle" dominantBaseline="central">{point.order}</text></g>)}
        </svg>}
        <ol className="grid gap-1 text-sm" aria-label="Остановки на схеме">
          {landmarks.map(({point})=><li key={point.id}><a href={`#point-${point.id}`} onClick={onPointSelect?event=>{event.preventDefault();onPointSelect(point)}:undefined} className="flex min-h-[44px] items-center gap-3 rounded-lg px-1 text-foreground hover:bg-muted/30 hover:text-baikal focus-visible:outline-2 focus-visible:outline-offset-2"><span className="shrink-0 min-w-7 text-center font-medium text-baikal">{point.order}</span><span>{point.title}</span></a></li>)}
        </ol>
      </div>
      {!hasStreetMap && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Точки могут находиться совсем рядом. Номера вынесены для читаемости; тонкие указатели не обозначают путь. Точное местоположение можно открыть в карте у каждой остановки.</p>}
      {!hasStreetMap && osmCoordinates && <p className="mt-2 text-xs text-muted-foreground">Координаты: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">© OpenStreetMap contributors</a>.</p>}
    </section>
  );
}
