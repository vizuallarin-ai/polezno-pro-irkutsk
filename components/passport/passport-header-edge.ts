import {useLayoutEffect,type RefObject} from "react";
import {passportStackHeaderHeight,passportStackState} from "@/lib/passport-header-layout";

/** Coordinate both Passport panels through one inherited CSS transition.
 * JS supplies the static border-box height and original header hide/focus
 * state, never the animated edge (which was one compositor frame late). */
export function usePassportHeaderEdge(indexRef:RefObject<HTMLDivElement|null>){
 useLayoutEffect(()=>{
  const index=indexRef.current,scope=index?.closest<HTMLElement>(".sh-public");
  const header=scope?.querySelector<HTMLElement>(":scope > header.sh-site-header");
  if(!index||!scope||!header)return;
  const desktop=window.matchMedia("(min-width: 768px)");
  let enabled=false,disposed=false,lastHeight:number|null=null,lastFixedHeight:number|null=null;
  const clear=()=>{
   enabled=false;lastHeight=null;
   scope.removeAttribute("data-passport-header-stack");
   scope.removeAttribute("data-passport-stack-state");
   scope.removeAttribute("data-passport-stack-initial");
   scope.style.removeProperty("--passport-stack-header-height");
  };
  const syncState=()=>{
   if(!enabled||disposed)return;
   const state=passportStackState(header.dataset.hidden,header.matches(":focus-within"));
   if(scope.getAttribute("data-passport-stack-state")!==state)scope.setAttribute("data-passport-stack-state",state);
  };
  const syncHeight=()=>{
   if(disposed)return;
   // Header's only transform is translation; its border-box height is static.
   const height=passportStackHeaderHeight(header.getBoundingClientRect().height);
   if(height!==lastFixedHeight){
    if(height===null)scope.style.removeProperty("--passport-fixed-header-height");
    else scope.style.setProperty("--passport-fixed-header-height",height+"px");
    lastFixedHeight=height;
   }
   if(!desktop.matches){if(enabled)clear();return;}
   if(height===null){if(enabled)clear();return;}
   if(!enabled){
    scope.setAttribute("data-passport-stack-initial","");
    scope.style.setProperty("--passport-stack-header-height",height+"px");
    lastHeight=height;enabled=true;syncState();
    scope.setAttribute("data-passport-header-stack","");
    // Establish the current hide state without an unsolicited init animation.
    // Subsequent transitions are CSS-only and common to the two panels.
    void getComputedStyle(scope).getPropertyValue("--passport-stack-shift");
    scope.removeAttribute("data-passport-stack-initial");
   }else if(height!==lastHeight){
    scope.style.setProperty("--passport-stack-header-height",height+"px");
    lastHeight=height;
   }
  };
  const mutations=new MutationObserver(syncState);
  mutations.observe(header,{attributes:true,attributeFilter:["data-hidden"]});
  const resize=typeof ResizeObserver==="undefined"?undefined:new ResizeObserver(syncHeight);
  resize?.observe(header);
  const focusChanged=()=>queueMicrotask(syncState);
  header.addEventListener("focusin",focusChanged);header.addEventListener("focusout",focusChanged);
  desktop.addEventListener("change",syncHeight);
  window.addEventListener("resize",syncHeight);
  syncHeight();
  return()=>{disposed=true;mutations.disconnect();resize?.disconnect();header.removeEventListener("focusin",focusChanged);header.removeEventListener("focusout",focusChanged);desktop.removeEventListener("change",syncHeight);window.removeEventListener("resize",syncHeight);scope.style.removeProperty("--passport-fixed-header-height");clear();};
 },[indexRef]);
}
