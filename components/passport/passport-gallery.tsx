"use client";
import {useRef,useState,type TouchEvent,type KeyboardEvent} from "react";
import Image from "next/image";
import {ChevronLeft,ChevronRight,Maximize2} from "lucide-react";
import type {GalleryAsset} from "@/lib/passport-gallery";
export function PassportGallery({items}:{items:GalleryAsset[]}) {
 const [index,setIndex]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),close=useRef<HTMLButtonElement>(null),start=useRef<{x:number;y:number}|null>(null);
 if(!items.length)return <div className="grid aspect-video place-items-center rounded-[var(--sh-radius-card-a)] border border-border bg-muted/30 px-6 text-center text-muted-foreground">Фотографии паспорта будут добавлены после проверки материалов.</div>;
 const selected=index%items.length,active=items[selected];
 const step=(delta:number)=>setIndex(i=>(i%items.length+delta+items.length)%items.length);
 const begin=(e:TouchEvent)=>{start.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;};
 const finish=(e:TouchEvent)=>{const prior=start.current;start.current=null;if(!prior||e.changedTouches.length!==1)return;const point=e.changedTouches[0],dx=point.clientX-prior.x,dy=point.clientY-prior.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx>0?-1:1);};
 const keys=(e:KeyboardEvent<HTMLDialogElement>)=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1);}else if(e.key==="Home"||e.key==="End"){e.preventDefault();setIndex(e.key==="Home"?0:items.length-1);}};
 const controls=(modal=false)=><div className="flex items-center justify-between gap-1 py-2" role="group" aria-label={modal?"Навигация по оригиналам":"Навигация по галерее"}>
   <button type="button" aria-label="Предыдущее изображение" disabled={items.length<2} onClick={()=>step(-1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronLeft aria-hidden="true"/></button>
   <div className="flex min-w-0 flex-wrap justify-center" role="group" aria-label="Выбор изображения">{items.map((_,i)=><button type="button" key={i} aria-label={`Изображение ${i+1}`} aria-current={i===selected?"true":undefined} onClick={()=>setIndex(i)} className="grid h-11 w-11 shrink-0 place-items-center"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${i===selected?"bg-baikal":"bg-muted-foreground/50"}`}/></button>)}</div>
   <button type="button" aria-label="Следующее изображение" disabled={items.length<2} onClick={()=>step(1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronRight aria-hidden="true"/></button>
  </div>;
 return <div aria-label="Галерея паспорта" role="region">
  <div className="relative aspect-video touch-pan-y overflow-hidden rounded-[var(--sh-radius-card-a)] bg-muted/30" onTouchStart={begin} onTouchEnd={finish} onTouchCancel={()=>{start.current=null;}}>
   <Image src={active.url} alt={active.alt} fill sizes="(max-width:768px) 100vw, 600px" style={{objectFit:active.fit,objectPosition:`${active.x}% ${active.y}%`,transform:`scale(${active.zoom})`,transformOrigin:`${active.x}% ${active.y}%`}} />
   <button ref={opener} type="button" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg bg-background text-foreground shadow" aria-label="Открыть оригинал изображения" onClick={()=>{dialog.current?.showModal();close.current?.focus();}}><Maximize2 size={20} aria-hidden="true"/></button>
  </div>
  {controls()}
  <p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}{active.caption?` · ${active.caption}`:""}</p>
  <dialog aria-label="Изображение паспорта в полном размере" ref={dialog} onClose={()=>{start.current=null;opener.current?.focus();}} onKeyDown={keys} className="m-auto max-h-[95dvh] w-[min(96vw,1200px)] overflow-auto rounded-xl bg-background p-2 text-foreground backdrop:bg-black/80 sm:p-4">
   <div className="flex items-center justify-between gap-2"><p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}</p><button ref={close} type="button" onClick={()=>dialog.current?.close()} className="sh-button sh-button--secondary">Закрыть</button></div>
   <div className="relative mt-2 h-[min(58dvh,800px)] touch-pan-y" onTouchStart={begin} onTouchEnd={finish} onTouchCancel={()=>{start.current=null;}}><Image src={active.url} alt={active.alt} fill sizes="96vw" className="object-contain"/></div>
   {controls(true)}
   {active.caption&&<p aria-live="polite" className="break-words text-center text-sm">{active.caption}</p>}
  </dialog>
 </div>;
}