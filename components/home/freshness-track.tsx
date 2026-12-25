"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./home-freshness.module.css";
export function FreshnessTrack({ children, count, header }: { children: ReactNode; count: number; header?:ReactNode }) {
  const track=useRef<HTMLUListElement>(null);
  const [controls,setControls]=useState({overflow:false,prev:false,next:false});
  useEffect(()=>{
    const el=track.current;if(!el||count<=2)return;
    const update=()=>{const max=el.scrollWidth-el.clientWidth;const next={overflow:max>2,prev:el.scrollLeft>2,next:el.scrollLeft<max-2};
      setControls(old=>old.overflow===next.overflow&&old.prev===next.prev&&old.next===next.next?old:next);};
    const resize=new ResizeObserver(update);resize.observe(el);
    el.addEventListener("scroll",update,{passive:true});update();
    return()=>{resize.disconnect();el.removeEventListener("scroll",update);};
  },[count]);
  function move(direction:-1|1) {
    const el=track.current;if(!el)return;
    const item=el.firstElementChild as HTMLElement|null;
    const gap=Number.parseFloat(getComputedStyle(el).columnGap)||0;
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({left:direction*((item?.getBoundingClientRect().width??el.clientWidth)+gap),behavior:reduce?"auto":"smooth"});
  }
  return <>
    <div className={styles.heading}>{header}
    {count>2&&controls.overflow&&<div className={styles.controls} role="group" aria-label="Навигация по новым материалам">
      <button type="button" aria-label="Предыдущий материал" aria-controls="home-freshness-track" disabled={!controls.prev} onClick={()=>move(-1)}>←</button>
      <button type="button" aria-label="Следующий материал" aria-controls="home-freshness-track" disabled={!controls.next} onClick={()=>move(1)}>→</button>
    </div>}</div>
    <ul ref={track} id="home-freshness-track" className={count<=2?styles.staticList:styles.track}
      aria-label="Новые материалы" tabIndex={controls.overflow?0:undefined}
      onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}}}>{children}</ul>
  </>;
}
