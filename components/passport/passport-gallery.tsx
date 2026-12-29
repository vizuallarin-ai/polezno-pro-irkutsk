"use client";
import {useEffect,useRef,useState,type TouchEvent,type KeyboardEvent,type PointerEvent,type MouseEvent} from "react";
import Image from "next/image";
import {ChevronLeft,ChevronRight,Maximize2} from "lucide-react";
import {passportAssetAspectRatio,type GalleryAsset} from "@/lib/passport-gallery";
import {galleryMoved,gallerySwipe,galleryPanTarget,type GalleryPoint} from "@/lib/passport-gallery-interaction";

type Zoom=1|2|3;
type PointerGesture={id:number;origin:GalleryPoint;moved:boolean};
type PanGesture={id:number;origin:GalleryPoint;scroll:GalleryPoint};
const pointerPoint=(e:{clientX:number;clientY:number}):GalleryPoint=>({x:e.clientX,y:e.clientY});

export function PassportGallery({items,naturalProductFrames=false,heroOnly=false}:{items:GalleryAsset[];naturalProductFrames?:boolean;heroOnly?:boolean}) {
 const [index,setIndex]=useState(0),[zoom,setZoom]=useState<Zoom>(1),[viewerOpen,setViewerOpen]=useState(false);
 const selected=items.length?index%items.length:0;
 const pan=useRef<HTMLDivElement>(null),drag=useRef<PanGesture|null>(null);
 const previewGesture=useRef<PointerGesture|null>(null),suppressOpen=useRef(false);
 const centerFrame=useRef<number|null>(null);
 const cancelCenter=()=>{if(centerFrame.current!==null){cancelAnimationFrame(centerFrame.current);centerFrame.current=null;}};
 // A global reduced-motion rule can still defer width/height changes to the next
 // frame. Center once the real scroll geometry reflects the requested zoom.
 useEffect(()=>{
  const box=pan.current;if(!viewerOpen||!box)return;
  let frames=0;
  const center=()=>{
   centerFrame.current=null;
   const width=box.clientWidth,height=box.clientHeight;
   const ready=width>0&&height>0&&Math.abs(box.scrollWidth-width*zoom)<=2&&Math.abs(box.scrollHeight-height*zoom)<=2;
   if(!ready&&++frames<60){centerFrame.current=requestAnimationFrame(center);return;}
   if(width>0&&height>0)box.scrollTo(zoom>1?(box.scrollWidth-width)/2:0,zoom>1?(box.scrollHeight-height)/2:0);
  };
  centerFrame.current=requestAnimationFrame(center);
  return()=>{if(centerFrame.current!==null){cancelAnimationFrame(centerFrame.current);centerFrame.current=null;}};
 },[zoom,selected,viewerOpen]);
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),close=useRef<HTMLButtonElement>(null),start=useRef<GalleryPoint|null>(null);
 if(!items.length)return <div className="grid aspect-video place-items-center rounded-[var(--sh-radius-card-a)] border border-border bg-muted/30 px-6 text-center text-muted-foreground">Фотографии Паспорта будут добавлены после проверки материалов.</div>;
 const active=items[selected];const rawRatio=active.width&&active.height?active.width/active.height:16/9;
 const ratio=rawRatio>0&&Number.isFinite(rawRatio)?rawRatio:16/9;
 // Product scans can contain tiny lettering. The existing managed public media
 // endpoint authorizes the native bytes; request them only when its gallery viewer opens.
 const useOriginal=!heroOnly&&naturalProductFrames&&/^\/api\/media\/file\/[^/?#]+$/u.test(active.url);
 const resetView=()=>{setZoom(1);cancelCenter();start.current=null;drag.current=null;};
 const choose=(next:number)=>{resetView();setIndex(next);};
 const chooseFromControl=(e:MouseEvent<HTMLButtonElement>)=>{const next=Number(e.currentTarget.value);if(Number.isInteger(next)&&next>=0&&next<items.length)choose(next);};
 const step=(delta:number)=>{resetView();setIndex(i=>(i%items.length+delta+items.length)%items.length);};
 const begin=(e:TouchEvent)=>{start.current=e.touches.length===1?pointerPoint(e.touches[0]):null;if(e.touches.length!==1)suppressOpen.current=true;};
 const finish=(e:TouchEvent)=>{const prior=start.current;start.current=null;if(!prior||e.changedTouches.length!==1)return;const point=pointerPoint(e.changedTouches[0]);if(galleryMoved(prior,point))suppressOpen.current=true;const direction=gallerySwipe(prior,point);if(direction)step(direction);};
 const cancelTouch=()=>{start.current=null;suppressOpen.current=true;};
 const previewStart=(e:PointerEvent<HTMLButtonElement>)=>{
  if(!e.isPrimary||e.button!==0){suppressOpen.current=true;return;}
  suppressOpen.current=false;previewGesture.current={id:e.pointerId,origin:pointerPoint(e),moved:false};
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const previewMove=(e:PointerEvent<HTMLButtonElement>)=>{const g=previewGesture.current;if(g&&g.id===e.pointerId&&galleryMoved(g.origin,pointerPoint(e))){g.moved=true;suppressOpen.current=true;}};
 const previewEnd=(e:PointerEvent<HTMLButtonElement>)=>{previewMove(e);if(previewGesture.current?.id===e.pointerId)previewGesture.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 const previewCancel=(e:PointerEvent<HTMLButtonElement>)=>{if(previewGesture.current?.id===e.pointerId){previewGesture.current=null;suppressOpen.current=true;}};
 const panStart=(e:PointerEvent<HTMLDivElement>)=>{if(zoom===1||!e.isPrimary||e.button!==0)return;const box=e.currentTarget;cancelCenter();e.preventDefault();box.focus({preventScroll:true});drag.current={id:e.pointerId,origin:pointerPoint(e),scroll:{x:box.scrollLeft,y:box.scrollTop}};box.setPointerCapture(e.pointerId);};
 const panMove=(e:PointerEvent<HTMLDivElement>)=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;const box=e.currentTarget;const target=galleryPanTarget(g.origin,g.scroll,pointerPoint(e),{x:box.scrollWidth-box.clientWidth,y:box.scrollHeight-box.clientHeight});box.scrollTo(target.x,target.y);};
 const panEnd=(e:PointerEvent<HTMLDivElement>)=>{if(drag.current?.id===e.pointerId)drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 const keys=(e:KeyboardEvent<HTMLDialogElement>)=>{
  if(zoom>1&&e.target===pan.current){const offsets:Record<string,[number,number]>={ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]};const offset=offsets[e.key];if(offset){cancelCenter();e.preventDefault();pan.current?.scrollBy(...offset);}return;}
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1);}else if(e.key==="Home"||e.key==="End"){e.preventDefault();choose(e.key==="Home"?0:items.length-1);}
 };
 const controls=(modal=false)=><div className="flex items-center justify-between gap-1 py-2" role="group" aria-label={modal?"Навигация по оригиналам":"Навигация по галерее"}>
   <button type="button" aria-label="Предыдущее изображение" disabled={items.length<2} onClick={()=>step(-1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronLeft aria-hidden="true"/></button>
   <div className="flex min-w-0 flex-wrap justify-center" role="group" aria-label="Выбор изображения">{items.map((_,i)=><button type="button" key={i} aria-label={`Изображение ${i+1}`} aria-current={i===selected?"true":undefined} value={i} onClick={chooseFromControl} className="grid h-11 w-11 shrink-0 place-items-center"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${i===selected?"bg-baikal":"bg-muted-foreground/50"}`}/></button>)}</div>
   <button type="button" aria-label="Следующее изображение" disabled={items.length<2} onClick={()=>step(1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-40"><ChevronRight aria-hidden="true"/></button>
  </div>;
 const openLightbox=()=>{resetView();setViewerOpen(true);dialog.current?.showModal();close.current?.focus();};
 const openFromPreview=(e:MouseEvent<HTMLButtonElement>)=>{if(e.detail!==0&&suppressOpen.current){suppressOpen.current=false;return;}suppressOpen.current=false;openLightbox();};
 const lightbox=<dialog aria-label="Изображение Паспорта в полном размере" ref={dialog} onClose={()=>{resetView();setViewerOpen(false);previewGesture.current=null;suppressOpen.current=false;opener.current?.focus();}} onKeyDown={keys} className="m-auto max-h-[96dvh] w-[min(100vw,1200px)] max-w-none overflow-auto rounded-none bg-background p-2 text-foreground backdrop:bg-black/80 sm:w-[min(96vw,1200px)] sm:rounded-xl sm:p-4">
   <div className="flex flex-wrap items-center justify-between gap-2"><p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}</p><div className="flex flex-wrap items-center gap-2">{heroOnly?<button type="button" aria-pressed={zoom===2} aria-label={zoom===1?"Увеличить изображение вдвое":"Показать изображение целиком"} onClick={()=>setZoom(z=>z===1?2:1)} className="min-h-11 rounded-lg border border-border px-3 font-medium">{zoom===1?"2×":"1×"}</button>:<div role="group" aria-label="Масштаб изображения" className="flex items-center gap-1">{([1,2,3] as const).map(factor=><button type="button" key={factor} aria-pressed={zoom===factor} aria-label={`Масштаб ${factor}×`} onClick={()=>{if(zoom!==factor)cancelCenter();drag.current=null;setZoom(factor);}} className={`grid min-h-11 min-w-11 place-items-center rounded-lg border px-2 font-medium ${zoom===factor?"border-baikal bg-baikal text-white":"border-border bg-background text-foreground"}`}>×{factor}</button>)}</div>}<button ref={close} type="button" onClick={()=>dialog.current?.close()} className="sh-button sh-button--secondary">Закрыть</button></div></div>
   <div ref={pan} data-gallery-zoom={zoom} tabIndex={zoom>1?0:undefined} role={zoom>1?"region":undefined} aria-label={zoom>1?"Увеличенное изображение. Когда оно в фокусе, используйте клавиши со стрелками.":undefined} className={`relative mx-auto mt-2 overflow-hidden select-none focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-baikal ${zoom>1?"touch-none cursor-grab active:cursor-grabbing":"touch-pan-y"}`} style={{aspectRatio:ratio,width:`min(100%, ${ratio*58}dvh, ${ratio*800}px)`,scrollbarWidth:"none",scrollBehavior:"auto"}} onTouchStart={zoom===1?begin:undefined} onTouchEnd={zoom===1?finish:undefined} onTouchCancel={cancelTouch} onPointerDown={panStart} onPointerMove={panMove} onPointerUp={panEnd} onPointerCancel={panEnd} onLostPointerCapture={()=>{drag.current=null;}}>
    <div className="relative" style={{width:`${zoom*100}%`,height:`${zoom*100}%`,transitionProperty:"none"}}>{viewerOpen&&<Image src={active.url} alt={active.alt} fill sizes={`${zoom*100}vw`} unoptimized={useOriginal} draggable={false} className="pointer-events-none object-contain"/>}</div>
   </div>   {!heroOnly&&controls(true)}
   {zoom>1&&<p className="text-center text-xs text-muted-foreground">Перетаскивайте мышью или пальцем. Для клавиатуры: клавишей Tab выделите изображение, затем используйте стрелки.</p>}
   {active.caption&&<p aria-live="polite" className="break-words text-center text-sm">{active.caption}</p>}
  </dialog>;
 if(heroOnly)return <>
  <button ref={opener} type="button" data-passport-cover-opener className="passport-product-hero-opener absolute inset-0 w-full cursor-zoom-in" aria-label="Открыть обложку Паспорта в полном размере" onClick={openLightbox}>
   <Image src={active.url} alt={active.alt} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain"/>
  </button>
  {lightbox}
 </>;
 return <div aria-label="Галерея Паспорта" role="region">
  <div className="relative aspect-video touch-pan-y overflow-hidden rounded-[var(--sh-radius-card-a)] bg-muted/30" style={naturalProductFrames?{aspectRatio:passportAssetAspectRatio(active)}:undefined} onTouchStart={begin} onTouchEnd={finish} onTouchCancel={cancelTouch}>
   <button ref={opener} type="button" data-passport-gallery-opener className="absolute inset-0 w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-baikal" aria-label="Открыть оригинал изображения" onPointerDown={previewStart} onPointerMove={previewMove} onPointerUp={previewEnd} onPointerCancel={previewCancel} onLostPointerCapture={previewCancel} onClick={openFromPreview}>
    <Image src={active.url} alt={active.alt} fill sizes="(max-width:768px) 100vw, 600px" draggable={false} style={naturalProductFrames?{objectFit:"contain",objectPosition:"center"}:{objectFit:active.fit,objectPosition:`${active.x}% ${active.y}%`,transform:`scale(${active.zoom})`,transformOrigin:`${active.x}% ${active.y}%`}} />
    <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg bg-background text-foreground shadow"><Maximize2 size={20} aria-hidden="true"/></span>
   </button>
  </div>
  {controls()}
  <p aria-live="polite" className="text-sm text-muted-foreground">{selected+1} / {items.length}{active.caption?` · ${active.caption}`:""}</p>
  {lightbox}
 </div>;
}
