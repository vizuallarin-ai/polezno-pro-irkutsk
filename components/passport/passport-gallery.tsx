"use client";
import {useRef,useState} from "react";
import Image from "next/image";
import {ChevronLeft,ChevronRight,Maximize2} from "lucide-react";
import type {GalleryAsset} from "@/lib/passport-gallery";
export function PassportGallery({items}:{items:GalleryAsset[]}) {
 const [index,setIndex]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),start=useRef<number|null>(null);
 if(!items.length)return <div className="grid aspect-video place-items-center rounded-[var(--sh-radius-card-a)] border border-border bg-muted/30 px-6 text-center text-muted-foreground">Фотографии паспорта будут добавлены после проверки материалов.</div>;
 const active=items[index%items.length];
 const step=(delta:number)=>setIndex(i=>(i+delta+items.length)%items.length);
 return <div aria-label="Галерея паспорта" role="region">
  <div className="relative aspect-video overflow-hidden rounded-[var(--sh-radius-card-a)] bg-muted/30"
   onTouchStart={e=>{start.current=e.touches[0].clientX}} onTouchEnd={e=>{if(start.current!==null){const distance=e.changedTouches[0].clientX-start.current;if(Math.abs(distance)>45)step(distance>0?-1:1);start.current=null;}}}>
   <Image src={active.url} alt={active.alt} fill sizes="(max-width:768px) 100vw, 600px" style={{objectFit:active.fit,objectPosition:`${active.x}% ${active.y}%`,transform:`scale(${active.zoom})`,transformOrigin:`${active.x}% ${active.y}%`}} />
   <button className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg bg-background text-foreground shadow" aria-label="Открыть оригинал изображения" onClick={()=>dialog.current?.showModal()}><Maximize2 size={20}/></button>
  </div>
  <div className="flex items-center justify-between gap-2 py-2">
   <button aria-label="Предыдущее изображение" disabled={items.length<2} onClick={()=>step(-1)} className="grid h-11 w-11 place-items-center rounded-lg border border-border"><ChevronLeft/></button>
   <div className="flex flex-wrap justify-center" aria-label="Выбор изображения">{items.map((_,i)=><button key={i} aria-label={`Изображение ${i+1}`} aria-current={i===index%items.length?"true":undefined} onClick={()=>setIndex(i)} className="grid h-11 min-w-11 place-items-center"><span className={`h-2.5 w-2.5 rounded-full ${i===index%items.length?"bg-baikal":"bg-muted-foreground/50"}`}/></button>)}</div>
   <button aria-label="Следующее изображение" disabled={items.length<2} onClick={()=>step(1)} className="grid h-11 w-11 place-items-center rounded-lg border border-border"><ChevronRight/></button>
  </div>
  <p aria-live="polite" className="text-sm text-muted-foreground">{index%items.length+1} / {items.length}{active.caption?` · ${active.caption}`:""}</p>
  <dialog aria-label="Изображение паспорта в полном размере" ref={dialog} className="m-auto max-h-[95vh] w-[min(96vw,1200px)] overflow-auto rounded-xl bg-background p-4 text-foreground backdrop:bg-black/80">
   <div className="flex justify-end"><button onClick={()=>dialog.current?.close()} className="sh-button sh-button--secondary">Закрыть</button></div>
   <div className="relative mt-3 h-[min(70vh,800px)]"><Image src={active.url} alt={active.alt} fill sizes="96vw" className="object-contain"/></div>
   {active.caption&&<p className="mt-2 text-center">{active.caption}</p>}
  </dialog>
 </div>;
}
