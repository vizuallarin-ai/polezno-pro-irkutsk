"use client";
import {useEffect,useRef,useState,type ReactNode,type PointerEvent as ReactPointerEvent,type CSSProperties} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {isHorizontalTrackDrag,nearestTrackSnap,partialTrackEdges,trackFadeWidth,adjacentTrackSnap,trackSettleDuration,trackSettlePosition} from "@/lib/home-freshness/track-interaction";
import styles from "./home-freshness.module.css";
type Gesture={id:number;x:number;y:number;initialLeft:number;dragging:boolean;interrupted:boolean};
type Settle={frame:number;target:number};
const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const initial={overflow:false,prev:false,next:false,left:0,right:0};
export function FreshnessTrack({children,count,header}:{children:ReactNode;count:number;header?:ReactNode}){
 const track=useRef<HTMLUListElement>(null);
 const gesture=useRef<Gesture|null>(null);
 const suppressUntil=useRef(0);
 const animation=useRef<Settle|null>(null);
 const wheelTimer=useRef<number|null>(null);
 const [dragging,setDragging]=useState(false);
 const [controls,setControls]=useState(initial);
 useEffect(()=>{
  const el=track.current;if(!el)return;
  let frame=0;
  const update=()=>{
   frame=0;
   const max=el.scrollWidth-el.clientWidth,rect=el.getBoundingClientRect();
   const edges=partialTrackEdges([...el.children].map(child=>child.getBoundingClientRect()),rect,88);
   const next={overflow:count>2&&max>2,prev:el.scrollLeft>2,next:el.scrollLeft<max-2,left:edges.left,right:edges.right};
   setControls(old=>Object.keys(next).every(k=>old[k as keyof typeof old]===next[k as keyof typeof next])?old:next);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  let viewportWidth=el.clientWidth;
  const resize=new ResizeObserver(()=>{if(el.clientWidth!==viewportWidth){viewportWidth=el.clientWidth;if(animation.current||wheelTimer.current!==null){if(animation.current)cancelAnimationFrame(animation.current.frame);if(wheelTimer.current!==null)window.clearTimeout(wheelTimer.current);animation.current=null;wheelTimer.current=null;delete el.dataset.settling;}}schedule();});resize.observe(el);
  el.addEventListener("scroll",schedule,{passive:true});schedule();
  return()=>{resize.disconnect();el.removeEventListener("scroll",schedule);cancelAnimationFrame(frame);if(animation.current)cancelAnimationFrame(animation.current.frame);animation.current=null;if(wheelTimer.current!==null)window.clearTimeout(wheelTimer.current);wheelTimer.current=null;delete el.dataset.settling;};
 },[count]);
 /** Programmatic motion runs with native snap disabled until the exact target
  * is reached. Native touch/wheel scrolling is otherwise untouched. */
 function cancelSettle(el:HTMLUListElement,keepSnapDisabled=false){
  const active=animation.current;if(active)cancelAnimationFrame(active.frame);
  animation.current=null;
  if(wheelTimer.current!==null)window.clearTimeout(wheelTimer.current);wheelTimer.current=null;
  if(!keepSnapDisabled)delete el.dataset.settling;
 }
 function targets(el:HTMLUListElement){
  const rect=el.getBoundingClientRect(),padding=parseFloat(getComputedStyle(el).scrollPaddingLeft)||0;
  return [...el.children].map(child=>el.scrollLeft+child.getBoundingClientRect().left-rect.left-padding);
 }
 function settle(el:HTMLUListElement,left:number){
  cancelSettle(el,true);
  el.dataset.settling="true";
  const start=el.scrollLeft,target=Math.max(0,Math.min(el.scrollWidth-el.clientWidth,left));
  const complete=()=>{el.scrollLeft=target;animation.current=null;delete el.dataset.settling;};
  if(reducedMotion()||Math.abs(target-start)<=1){complete();return;}
  const duration=trackSettleDuration(target-start),began=performance.now();
  const active:Settle={frame:0,target};
  animation.current=active;
  const tick=(now:number)=>{
   if(animation.current!==active)return;
   const progress=(now-began)/duration;
   if(progress>=1){complete();return;}
   el.scrollLeft=trackSettlePosition(start,target,progress);
   active.frame=requestAnimationFrame(tick);
  };
  active.frame=requestAnimationFrame(tick);
 }
 function settleNearest(el:HTMLUListElement){
  settle(el,nearestTrackSnap(el.scrollLeft,targets(el),Math.max(0,el.scrollWidth-el.clientWidth)));
 }
 function move(direction:-1|1){
  const el=track.current;if(!el)return;
  // A rapid repeat advances from the planned slot, not an arbitrary in-flight pixel.
  const from=animation.current?.target??el.scrollLeft;
  settle(el,adjacentTrackSnap(from,targets(el),Math.max(0,el.scrollWidth-el.clientWidth),direction));
 }
 function pointerDown(e:ReactPointerEvent<HTMLUListElement>){
  if(e.isPrimary)suppressUntil.current=0;
  if(!e.isPrimary)return;
  const el=e.currentTarget,mouse=e.pointerType==="mouse"&&e.button===0&&controls.overflow,interrupted=Boolean(animation.current)||wheelTimer.current!==null;
  if(interrupted)cancelSettle(el,mouse);
  if(!mouse)return;
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,initialLeft:el.scrollLeft,dragging:false,interrupted};
 }
 function pointerMove(e:ReactPointerEvent<HTMLUListElement>){
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  if(!g.dragging&&!(e.buttons&1)){gesture.current=null;if(g.interrupted)settleNearest(e.currentTarget);return;}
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
  if(!g.dragging){if(g.interrupted)settleNearest(el);return;}
  suppressUntil.current=performance.now()+400;
  // Keep snap disabled across the pointer-release/settle handoff.
  el.dataset.settling="true";
  if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
  delete el.dataset.dragging;setDragging(false);
  settleNearest(el);
 }
 const edgeStyle={"--fade-left":controls.prev?trackFadeWidth(controls.left)+"px":"0px","--fade-right":controls.next?trackFadeWidth(controls.right)+"px":"0px"} as CSSProperties;
 return <>
  <div className={styles.heading}>{header}</div>
  <div className={styles.trackShell} data-overflow={controls.overflow} data-prev={controls.prev} data-next={controls.next} style={edgeStyle}>
   <ul ref={track} id="home-freshness-track" className={count<=2?styles.staticList:styles.track} data-peek={count>3?"true":"false"} data-dragging={dragging?"true":undefined}
    aria-label="Лента материалов" tabIndex={controls.overflow?0:undefined}
    onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onPointerLeave={e=>{const g=gesture.current;if(g&&!g.dragging){gesture.current=null;if(g.interrupted)settleNearest(e.currentTarget);}}}
    onWheel={e=>{
     // Only a wheel which interrupts our own motion needs a quiet settle.
     // Leave the actual wheel input native; restoring mandatory snap in the
     // same event can strand the desktop compositor between snap slots.
     if(!animation.current&&wheelTimer.current===null)return;
     const el=e.currentTarget;cancelSettle(el,true);el.dataset.settling="true";
     wheelTimer.current=window.setTimeout(()=>{wheelTimer.current=null;settleNearest(el);},140);
    }}
    onDragStart={e=>{if(gesture.current)e.preventDefault();}}
    onClickCapture={e=>{if(e.detail!==0&&performance.now()<suppressUntil.current){suppressUntil.current=0;e.preventDefault();e.stopPropagation();}}}
    onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}else if(e.key==="Home"||e.key==="End"){e.preventDefault();const el=e.currentTarget;settle(el,e.key==="Home"?0:el.scrollWidth-el.clientWidth);}}}>{children}</ul>
   {controls.overflow&&<>
    <div className={styles.controls} role="group" aria-label="Навигация по ленте материалов">
     <button type="button" className={styles.previous} aria-label="Предыдущий материал" aria-controls="home-freshness-track" disabled={!controls.prev} onClick={()=>move(-1)}><ChevronLeft size={23} aria-hidden="true"/></button>
     <button type="button" className={styles.next} aria-label="Следующий материал" aria-controls="home-freshness-track" disabled={!controls.next} onClick={()=>move(1)}><ChevronRight size={23} aria-hidden="true"/></button>
    </div>
   </>}
  </div>
 </>;
}
