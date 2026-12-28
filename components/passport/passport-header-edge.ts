import {useLayoutEffect,type RefObject} from "react";

/** A sticky section index follows the actually visible edge of the primary
 * header rather than initiating a second, differently timed animation. */
import {visiblePassportHeaderEdge} from "@/lib/passport-header-layout";

export function usePassportHeaderEdge(indexRef:RefObject<HTMLDivElement|null>){
 useLayoutEffect(()=>{
  const index=indexRef.current;
  const header=document.querySelector<HTMLElement>(".sh-site-header");
  if(!index||!header)return;
  const desktop=window.matchMedia("(min-width: 768px)");
  let frame=0,until=0,last="";
  const sync=()=>{
   if(!desktop.matches){index.style.removeProperty("--passport-header-edge");last="";return;}
   const next=visiblePassportHeaderEdge(header.getBoundingClientRect().bottom)+"px";
   if(next!==last){index.style.setProperty("--passport-header-edge",next);last=next;}
  };
  const tick=(time:number)=>{frame=0;sync();if(time<until)frame=requestAnimationFrame(tick);};
  // Header's transform takes at most 340ms. Repeated direction changes start
  // a fresh bounded observation period; nothing runs continuously at rest.
  const follow=()=>{sync();if(!desktop.matches){if(frame)cancelAnimationFrame(frame);frame=0;until=0;return;}until=performance.now()+500;if(!frame)frame=requestAnimationFrame(tick);};
  const onTransition=(event:TransitionEvent)=>{if(event.target===header&&event.propertyName==="transform")follow();};
  const mutations=new MutationObserver(follow);
  mutations.observe(header,{attributes:true,attributeFilter:["data-hidden"]});
  const resize=typeof ResizeObserver==="undefined"?undefined:new ResizeObserver(follow);resize?.observe(header);
  for(const name of ["transitionrun","transitioncancel","transitionend"] as const)header.addEventListener(name,onTransition);
  header.addEventListener("focusin",follow);header.addEventListener("focusout",follow);
  desktop.addEventListener("change",follow);
  follow();
  return()=>{if(frame)cancelAnimationFrame(frame);mutations.disconnect();resize?.disconnect();for(const name of ["transitionrun","transitioncancel","transitionend"] as const)header.removeEventListener(name,onTransition);header.removeEventListener("focusin",follow);header.removeEventListener("focusout",follow);desktop.removeEventListener("change",follow);index.style.removeProperty("--passport-header-edge");};
 },[indexRef]);
}
