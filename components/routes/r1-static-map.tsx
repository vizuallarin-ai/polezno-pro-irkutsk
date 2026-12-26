"use client";

import Image from "next/image";
import type { RoutePoint } from "@/lib/data/routes";
import { layoutR1StaticPreview, R1_STATIC_ASSET, R1_STATIC_VIEW } from "@/lib/route-geometry/r1-static-preview";
import styles from "./r1-static-map.module.css";

export function R1StaticMap({points,onError,infoId,infoOpen,onToggleInfo}:{points:RoutePoint[];onError:()=>void;infoId:string;infoOpen:boolean;onToggleInfo:()=>void}) {
  const markers=layoutR1StaticPreview(points);
  if(!markers)return null;
  return <div className={styles.map} data-r1-static-map>
    <div className={styles.canvas}>
    <Image src={R1_STATIC_ASSET} alt="" width={1920} height={1160} className={styles.base}
      unoptimized loading="eager" onError={onError}/>
    <svg viewBox={`0 0 ${R1_STATIC_VIEW.width} ${R1_STATIC_VIEW.height}`} aria-hidden="true" focusable="false" className={styles.overlay}>
      <g stroke="#1c7299" strokeWidth="1.25" fill="#1c7299">
        {markers.map(m=><g key={m.point.id} data-r1-point={m.point.order}>
          {m.x!==m.label.x||m.y!==m.label.y ? <><line x1={m.x} y1={m.y} x2={m.label.x} y2={m.label.y}/><circle cx={m.x} cy={m.y} r="3"/></>:null}
          <circle cx={m.label.x} cy={m.label.y} r="13" className={styles.marker} stroke="white" strokeWidth="2"/>
          <text x={m.label.x} y={m.label.y} dominantBaseline="central" textAnchor="middle" fill="white" stroke="none" className={styles.number}>{m.point.order}</text>
        </g>)}
      </g>
      <g transform="translate(8 8)" aria-hidden="true">
        <rect width="25" height="37" rx="4" fill="white" fillOpacity=".94"/>
        <text x="12.5" y="11" textAnchor="middle" fontSize="10" fill="#314d60">С</text>
        <path d="M12.5 15 L6 31 L12.5 27 L19 31 Z" fill="#314d60"/>
      </g>
        <g transform="translate(8 258)" aria-hidden="true" fill="#314d60">
        <rect width="65" height="24" rx="4" fill="white" fillOpacity=".94"/>
        <path d="M6 11 V7 H44.3 V11" stroke="#314d60" strokeWidth="1.5" fill="none"/>
        <text x="32.5" y="20" fontSize="10" textAnchor="middle">≈100 м</text>
      </g>
    </svg>
    </div>
    <div className={styles.attribution}>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={styles.credit}>© OpenStreetMap contributors</a>
      <button type="button" className={styles.infoButton} aria-label="О карте" aria-controls={infoId} aria-expanded={infoOpen} onClick={onToggleInfo}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 11v5" strokeLinecap="round"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/></svg>
      </button>
    </div>
  </div>;
}
