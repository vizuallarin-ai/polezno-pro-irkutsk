"use client";
import {useEffect,useRef,useState,type TouchEvent,type KeyboardEvent} from "react";
import Image from "next/image";
import {ChevronLeft,ChevronRight,Maximize2} from "lucide-react";
import {passportAssetAspectRatio,type GalleryAsset} from "@/lib/passport-gallery";
export function PassportGallery({items,naturalProductFrames=false,heroOnly=false}:{items:GalleryAsset[];naturalProductFrames?:boolean;heroOnly?:boolean}) {
 const [index,setIndex]=useState(0),[zoom,setZoom]=useState<1|2>(1);
 const selected=items.length?index%items.length:0;const pan=useRef<HTMLDivElement>(null);
 useEffect(()=>{const box=pan.current;if(box)box.scrollTo(zoom===2?(box.scrollWidth-box.clientWidth)/2:0,zoom===2?(box.scrollHeight-box.clientHeight)/2:0);},[zoom,selected]);
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),close=useRef<HTMLButtonElement>(null),start=useRef<{x:number;y:number}|null>(null);
 if(!items.length)return <div className="grid aspect-video place-items-center rounded-[var(--sh-radius-card-a)] border border-border bg-muted/30 px-6 text-center text-muted-foreground">Фотографии паспорта будут добавлены после проверки материалов.</div>;
 const active=items[selected];const ratio=active.width&&active.height?active.width/active.height:16/9;
 const choose=(next:number)=>{setZoom(1);start.current=null;setIndex(next);};
 const step=(delta:number)=>{setZoom(1);start.current=null;setIndex(i=>(i%items.length+delta+items.length)%items.length);};
 const begin=(e:TouchEvent)=>{start.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;};
 const finish=(e:TouchEvent)=>{const prior=start.current;start.current=null;if(!prior||e.changedTouches.length!==1)return;const point=e.changedTouches[0],dx=point.clientX-prior.x,dy=point.clientY-prior.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx>0?-1:1);};
 const keys=(e:KeyboardEvent<HTMLDialogElement>)=>{if(zoom===2&&e.target===pan.current)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1);}else if(e.key==="Home"||e.key==="End"){e.preventDefault();choose(e.key==="Home"?0:items.length-1);}};
 const controls=(modal=false)=><div className="flex items-center justify-between gap-1 py-2" role="group" aria-label={modal?"Навигация по оригиналам":"Навигация по галерее"}>
   <button type="button" aria-label="Предыдущее изображение" disabled={items.length<2} onClick={()=>step(-1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronLeft aria-hidden="true"/></button>
   <div className="flex min-w-0 flex-wrap justify-center" role="group" aria-label="Выбор изображения">{items.map((_,i)=><button type="button" key={i} aria-label={`Изображение ${i+1}`} aria-current={i===selected?"true":undefined} onClick={()=>choose(i)} className="grid h-11 w-11 shrink-0 place-items-center"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${i===selected?"bg-baikal":"bg-muted-foreground/50"}`}/></button>)}</div>
   <button type="button" aria-label="Следующее изображение" disabled={items.length<2} onClick={()=>step(1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronRight aria-hidden="true"/></button>
  </div>;
 const openLightbox=()=>{setZoom(1);dialog.current?.showModal();close.current?.focus();};
 const lightbox=<dialog aria-label="Изображение паспорта в полном размере" ref={dialog} onClose={()=>{start.current=null;setZoom(1);opener.current?.focus();}} onKeyDown={keys} className="m-auto max-h-[96dvh] w-[min(100vw,1200px)] max-w-none overflow-auto rounded-none bg-background p-2 text-foreground backdrop:bg-black/80 sm:w-[min(96vw,1200px)] sm:rounded-xl sm:p-4">
   <div className="flex items-center justify-between gap-2"><p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}</p><div className="flex items-center gap-2"><button type="button" aria-pressed={zoom===2} aria-label={zoom===1?"Увеличить изображение вдвое":"Показать изображение целиком"} onClick={()=>setZoom(z=>z===1?2:1)} className="min-h-11 rounded-lg border border-border px-3 font-medium">{zoom===1?"2×":"1×"}</button><button ref={close} type="button" onClick={()=>dialog.current?.close()} className="sh-button sh-button--secondary">Закрыть</button></div></div>
   <div ref={pan} data-gallery-zoom={zoom} tabIndex={zoom===2?0:undefined} role={zoom===2?"region":undefined} aria-label={zoom===2?"Увеличенное изображение, прокручивайте для просмотра":undefined} className={`relative mt-2 w-full max-h-[min(58dvh,800px)] ${zoom===2?"overflow-auto touch-pan-x touch-pan-y":"overflow-hidden touch-pan-y"}`} style={{aspectRatio:ratio>0&&Number.isFinite(ratio)?ratio:16/9}} onTouchStart={zoom===1?begin:undefined} onTouchEnd={zoom===1?finish:undefined} onTouchCancel={()=>{start.current=null;}}>
    <div className="relative" style={{width:`${zoom*100}%`,height:`${zoom*100}%`}}><Image src={active.url} alt={active.alt} fill sizes={zoom===2?"200vw":"100vw"} className="object-contain"/></div>
   </div>   {!heroOnly&&controls(true)}
   {zoom===2&&<p className="text-center text-xs text-muted-foreground">Перемещайте увеличенное изображение, чтобы рассмотреть детали.</p>}
   {active.caption&&<p aria-live="polite" className="break-words text-center text-sm">{active.caption}</p>}
  </dialog>;
 if(heroOnly)return <>
  <button ref={opener} type="button" data-passport-cover-opener className="passport-product-hero-opener absolute inset-0 w-full cursor-zoom-in" aria-label="Открыть обложку паспорта в полном размере" onClick={openLightbox}>
   <Image src={active.url} alt={active.alt} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain"/>
  </button>
  {lightbox}
 </>;
 return <div aria-label="Галерея паспорта" role="region">
  <div className="relative aspect-video touch-pan-y overflow-hidden rounded-[var(--sh-radius-card-a)] bg-muted/30" style={naturalProductFrames?{aspectRatio:passportAssetAspectRatio(active)}:undefined} onTouchStart={begin} onTouchEnd={finish} onTouchCancel={()=>{start.current=null;}}>
   <Image src={active.url} alt={active.alt} fill sizes="(max-width:768px) 100vw, 600px" style={naturalProductFrames?{objectFit:"contain",objectPosition:"center"}:{objectFit:active.fit,objectPosition:`${active.x}% ${active.y}%`,transform:`scale(${active.zoom})`,transformOrigin:`${active.x}% ${active.y}%`}} />
   <button ref={opener} type="button" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg bg-background text-foreground shadow" aria-label="Открыть оригинал изображения" onClick={openLightbox}><Maximize2 size={20} aria-hidden="true"/></button>
  </div>
  {controls()}
  <p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}{active.caption?` · ${active.caption}`:""}</p>
  {lightbox}
 </div>;
}