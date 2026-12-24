"use client";
import { useEffect } from "react";

/** Runs only inside the named, opaque-origin admin preview iframe.
 * Never grant edit access, send record values, or accept arbitrary URLs/HTML. */
export function AdminPreviewBridge(){
  useEffect(()=>{
    if(window.parent===window||window.name!=="irkportal-admin-preview-v1")return;
    const origin=window.location.origin; // URL origin; sandbox's security origin remains opaque.
    const page=window.location.pathname+window.location.search;
    const reply=(value:object)=>window.parent.postMessage({...value,page},origin);
    let highlighted:HTMLElement|null=null, timer:number|undefined, observer:MutationObserver|null=null, sequence=0;
    const stopSearch=()=>{if(timer!==undefined)window.clearTimeout(timer);timer=undefined;observer?.disconnect();observer=null;};
    const clearHighlight=()=>{if(highlighted){highlighted.style.removeProperty("outline");highlighted.style.removeProperty("outline-offset");highlighted=null;}};
    const cancel=(event:Event)=>{event.preventDefault();event.stopImmediatePropagation();};
    const actionable=(event:Event)=>event.target instanceof Element&&event.target.closest("a,button,input,textarea,select,[role=button],[contenteditable=true]");
    const cancelAction=(event:Event)=>{if(actionable(event))cancel(event);};
    const cancelKey=(event:KeyboardEvent)=>{if(actionable(event)&&["Enter"," ","Spacebar"].includes(event.key))cancel(event);};
    document.addEventListener("click",cancel,true);
    document.addEventListener("submit",cancel,true);
    document.addEventListener("pointerdown",cancelAction,true);
    document.addEventListener("keydown",cancelKey,true);
    document.addEventListener("beforeinput",cancelAction,true);
    const valid=(value:unknown)=>typeof value==="string"&&/^[a-zA-Z0-9_.:\-]{1,160}$/.test(value);
    function onMessage(event:MessageEvent){
      if(event.source!==window.parent||event.origin!==origin)return;
      const data=event.data;
      if(!data||data.type!=="irkportal-preview-select"||data.page!==page||!valid(data.id)||typeof data.heading!=="boolean")return;
      if(data.anchor!==undefined&&!valid(data.anchor))return;
      if(data.expectedHash!==undefined&&(typeof data.expectedHash!=="string"||!/^[a-f0-9]{64}$/.test(data.expectedHash)))return;
      const epoch=++sequence;
      const result=(kind:"slot"|"section"|"absent",element?:HTMLElement|null)=>{
        if(!data.expectedHash){reply({type:"irkportal-preview-result",id:data.id,result:kind});return;}
        const answer=(verification:"match"|"mismatch"|"unavailable")=>{if(epoch===sequence)reply({type:"irkportal-preview-result",id:data.id,result:kind,expectedHash:data.expectedHash,verification});};
        if(!element||kind!=="slot"||!globalThis.crypto?.subtle){answer("unavailable");return;}
        void globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(element.textContent||"")).then(hash=>{const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");answer(hex===data.expectedHash?"match":"mismatch");}).catch(()=>answer("unavailable"));
      };
      stopSearch();clearHighlight();
      const find=()=>{
        const visible=(el:HTMLElement|null|undefined)=>el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden";
        const slot=data.heading?Array.from(document.querySelectorAll<HTMLElement>("[data-content-key]")).find(el=>el.dataset.contentKey===data.id&&visible(el)):null;
        const anchor=data.anchor?document.getElementById(data.anchor):null;
        const target=slot||(visible(anchor)?anchor:null);
        if(!target)return false;
        highlighted=target;target.style.outline="3px solid #e29b26";target.style.outlineOffset="4px";
        target.scrollIntoView({block:"center",inline:"nearest"});
        stopSearch();result(slot?"slot":"section",slot);return true;
      };
      if(find())return;
      observer=new MutationObserver(find);
      observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","style","class"]});
      timer=window.setTimeout(()=>{stopSearch();if(!find())result("absent");},1800);
    }
    window.addEventListener("message",onMessage);
    reply({type:"irkportal-preview-ready"});
    return ()=>{
      sequence++;stopSearch();clearHighlight();window.removeEventListener("message",onMessage);
      document.removeEventListener("click",cancel,true);document.removeEventListener("submit",cancel,true);
      document.removeEventListener("pointerdown",cancelAction,true);document.removeEventListener("keydown",cancelKey,true);document.removeEventListener("beforeinput",cancelAction,true);
    };
  },[]);
  return null;
}
