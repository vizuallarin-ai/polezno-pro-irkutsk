"use client";
import {useEffect,useRef,useState,type ReactNode,type PointerEvent as ReactPointerEvent,type CSSProperties} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {isHorizontalTrackDrag,nearestTrackSnap,partialTrackEdges} from "@/lib/home-freshness/track-interaction";
import styles from "./home-freshness.module.css";
type Gesture={id:number;x:number;y:number;initialLeft:number;dragging:boolean};
const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const initial={overflow:false,prev:false,next:false,left:0,right:0};
export function FreshnessTrack({children,count,header}:{children:ReactNode;count:number;header?:ReactNode}){
 const track=useRef<HTMLUListElement>(null);
 const gesture=useRef<Gesture|null>(null);
 const suppressUntil=useRef(0);
 const snapFrame=useRef(0);
 const [dragging,setDragging]=useState(false);
 const [controls,setControls]=useState(initial);
 useEffect(()=>{
  const el=track.current;if(!el)return;
  let frame=0;
  const update=()=>{
   frame=0;
   const max=el.scrollWidth-el.clientWidth,rect=el.getBoundingClientRect();
   const edges=partialTrackEdges([...el.children].map(child=>child.getBoundingClientRect()),rect);
   const next={overflow:count>2&&max>2,prev:el.scrollLeft>2,next:el.scrollLeft<max-2,left:edges.left,right:edges.right};
   setControls(old=>Object.keys(next).every(k=>old[k as keyof typeof old]===next[k as keyof typeof next])?old:next);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const resize=new ResizeObserver(schedule);resize.observe(el);
  el.addEventListener("scroll",schedule,{passive:true});schedule();
  return()=>{resize.disconnect();el.removeEventListener("scroll",schedule);cancelAnimationFrame(frame);cancelAnimationFrame(snapFrame.current);};
 },[count]);
 function move(direction:-1|1){
  const el=track.current;if(!el)return;
  const item=el.firstElementChild as HTMLElement|null,gap=Number.parseFloat(getComputedStyle(el).columnGap)||0;
  el.scrollBy({left:direction*((item?.getBoundingClientRect().width??el.clientWidth)+gap),behavior:reducedMotion()?"auto":"smooth"});
 }
 function pointerDown(e:ReactPointerEvent<HTMLUListElement>){
  if(e.isPrimary)suppressUntil.current=0;
  if(e.pointerType!=="mouse"||e.button!==0||!e.isPrimary||!controls.overflow)return;
  cancelAnimationFrame(snapFrame.current);
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,initialLeft:e.currentTarget.scrollLeft,dragging:false};
 }
 function pointerMove(e:ReactPointerEvent<HTMLUListElement>){
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  if(!g.dragging&&!(e.buttons&1)){gesture.current=null;return;}
  const dx=e.clientX-g.x;
  if(!g.dragging){
   if(!isHorizontalTrackDrag(dx,e.clientY-g.y))return;
   g.dragging=true;
   // Capture only after threshold so a regular link/CTA click retains its native target.
   e.currentTarget.setPointerCapture(e.pointerId);
   e.currentTarget.dataset.dragging="true";
   setDragging(true);
  }
  e.preventDefault();
  e.currentTarget.scrollLeft=g.initialLeft-dx;
 }
 function finish(e:ReactPointerEvent<HTMLUListElement>){
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  const el=e.currentTarget;gesture.current=null;
  if(!g.dragging)return;
  suppressUntil.current=performance.now()+400;
  const rect=el.getBoundingClientRect(),padding=parseFloat(getComputedStyle(el).scrollPaddingLeft)||0;
  const targets=[...el.children].map(child=>el.scrollLeft+child.getBoundingClientRect().left-rect.left-padding);
  const left=nearestTrackSnap(el.scrollLeft,targets,Math.max(0,el.scrollWidth-el.clientWidth));
  if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
  delete el.dataset.dragging;setDragging(false);
  cancelAnimationFrame(snapFrame.current);
  snapFrame.current=requestAnimationFrame(()=>el.scrollTo({left,behavior:reducedMotion()?"auto":"smooth"}));
 }
 const edgeStyle={"--partial-left":controls.prev?controls.left+"px":"0px","--partial-right":controls.next?controls.right+"px":"0px"} as CSSProperties;
 return <>
  <div className={styles.heading}>{header}</div>
  <div className={styles.trackShell} data-overflow={controls.overflow} data-prev={controls.prev} data-next={controls.next} style={edgeStyle}>
   <ul ref={track} id="home-freshness-track" className={count<=2?styles.staticList:styles.track} data-peek={count>3?"true":"false"} data-dragging={dragging?"true":undefined}
    aria-label="Лента материалов" tabIndex={controls.overflow?0:undefined}
    onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onPointerLeave={()=>{if(gesture.current&&!gesture.current.dragging)gesture.current=null;}}
    onDragStart={e=>{if(gesture.current)e.preventDefault();}}
    onClickCapture={e=>{if(e.detail!==0&&performance.now()<suppressUntil.current){suppressUntil.current=0;e.preventDefault();e.stopPropagation();}}}
    onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}else if(e.key==="Home"||e.key==="End"){e.preventDefault();const el=e.currentTarget;el.scrollTo({left:e.key==="Home"?0:el.scrollWidth-el.clientWidth,behavior:reducedMotion()?"auto":"smooth"});}}}>{children}</ul>
   {controls.overflow&&<>
    <span className={styles.edgeLeft} data-edge="left" aria-hidden="true"/>
    <span className={styles.edgeRight} data-edge="right" aria-hidden="true"/>
    <div className={styles.controls} role="group" aria-label="Навигация по ленте материалов">
     <button type="button" className={styles.previous} aria-label="Предыдущий материал" aria-controls="home-freshness-track" disabled={!controls.prev} onClick={()=>move(-1)}><ChevronLeft size={23} aria-hidden="true"/></button>
     <button type="button" className={styles.next} aria-label="Следующий материал" aria-controls="home-freshness-track" disabled={!controls.next} onClick={()=>move(1)}><ChevronRight size={23} aria-hidden="true"/></button>
    </div>
   </>}
  </div>
 </>;
}