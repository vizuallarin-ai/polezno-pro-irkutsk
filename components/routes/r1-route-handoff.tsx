"use client";

import {useId,useRef,useState} from "react";
import {MapPin,Map as MapIcon,Share2,ChevronDown} from "lucide-react";
import type { RoutePoint } from "@/lib/data/routes";
import {r1BuildHandoff,r1OrderedStops,r1MoveStop,r1ShareHandoff,type R1ShareOutcome} from "@/lib/route-geometry/r1-handoff";

export function R1RouteHandoff({points,embeddedOpen}:{points:RoutePoint[];embeddedOpen?:boolean}) {
  const ordered=r1OrderedStops(points);
  if (!ordered) return null;
  return <HandoffPanel key={JSON.stringify(ordered.map(p=>[p.id,p.order,p.coordinates.lat,p.coordinates.lng]))} initial={ordered} embeddedOpen={embeddedOpen}/>;
}

function HandoffPanel({initial,embeddedOpen}:{initial:RoutePoint[];embeddedOpen?:boolean}) {
  const panelId=useId();
  const headingId=useId();
  const listId=useId();
  const [localOpen,setOpen]=useState(false);
  const open=embeddedOpen ?? localOpen;
  const embedded=embeddedOpen!==undefined;
  const [reorder,setReorder]=useState(false);
  const [order,setOrder]=useState(()=>initial.map(p=>p.id));
  const [chosen,setChosen]=useState(()=>new Set(order));
  const [share,setShare]=useState<R1ShareOutcome|null>(null);
  const [pending,setPending]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const manual=useRef<HTMLTextAreaElement>(null);
  const listRef=useRef<HTMLOListElement>(null);
  const busy=useRef(false);
  const generation=useRef(0);
  const byId=new Map(initial.map(p=>[p.id,p]));
  const selected=order.filter(id=>chosen.has(id)).map(id=>byId.get(id)!);
  const links=r1BuildHandoff(selected);
  const resetShare=()=>{generation.current+=1;setShare(null)};
  function focusInPanel(control:HTMLElement|null|undefined) {
    if(!control)return;
    control.focus({preventScroll:true});
    const panel=embedded?control.closest<HTMLElement>("[data-r1-explorer-panel]"):null;
    if(panel&&matchMedia("(min-width:841px)").matches){
      const target=control.getBoundingClientRect(),viewport=panel.getBoundingClientRect();
      if(target.top<viewport.top)panel.scrollTop+=target.top-viewport.top;
      else if(target.bottom>viewport.bottom)panel.scrollTop+=target.bottom-viewport.bottom;
    }else if(embedded){
      const rect=control.getBoundingClientRect();
      if(rect.top<0||rect.bottom>window.innerHeight)control.scrollIntoView({block:"nearest"});
    }
  }
  function move(id:string,delta:-1|1) {
    const next=r1MoveStop(order,id,delta);
    setOrder(next);resetShare();
    requestAnimationFrame(()=>{
      const row=Array.from(listRef.current?.children??[]).find(el=> (el as HTMLElement).dataset.stopId===id);
      const button=row?.querySelector<HTMLButtonElement>(delta<0?"[data-move-up]":"[data-move-down]");
      focusInPanel(button&&!button.disabled?button:row?.querySelector<HTMLInputElement>("input"));
    });
  }
  async function shareRoute() {
    if(!links||busy.current)return;
    const token=generation.current;
    busy.current=true;setPending(true);setShare(null);
    const outcome=await r1ShareHandoff(links.text,{
      share:typeof navigator.share==="function"?payload=>navigator.share(payload):undefined,
      copy:typeof navigator.clipboard?.writeText==="function"?text=>navigator.clipboard.writeText(text):undefined,
    });
    busy.current=false;setPending(false);
    if(token!==generation.current)return;
    setShare(outcome);
    if(outcome==="manual") requestAnimationFrame(()=>{if(embedded)focusInPanel(manual.current);else manual.current?.focus();manual.current?.select()});
  }
  const action="sh-button sh-button--secondary min-h-[44px] text-sm";
  return <div data-r1-handoff hidden={embedded&&!open} className={embedded?undefined:"mb-4"}>
    {!embedded&&<button type="button" className="sh-button sh-button--primary min-h-[44px]" aria-controls={panelId} aria-expanded={open}
      onClick={()=>{setOpen(v=>!v);if(!open)requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}))}}>Составить маршрут</button>}
    <section id={panelId} hidden={!open} aria-labelledby={headingId} className={embedded?"space-y-3":"mt-3 rounded-xl border border-border bg-muted/20 p-3 sm:p-5 space-y-3"}>
      <h3 id={headingId} ref={heading} tabIndex={-1} className="text-lg font-medium text-foreground">Пешком</h3>
      <p role="status" className="text-sm text-muted-foreground" data-r1-handoff-selection>{selected.length} из {initial.length} остановок{links?(order.every((id,i)=>id===initial[i].id)&&selected.length===initial.length?" · авторский порядок":" · ваш выбор"):" · выберите хотя бы две"}</p>
      <div data-r1-handoff-providers className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
        {links?<><a data-r1-handoff-yandex className="sh-button sh-button--primary min-h-[48px] min-w-0 justify-center gap-1 px-2 text-sm" href={links.yandex} target="_blank" rel="noopener noreferrer" aria-label="Открыть в Яндекс Картах (новая вкладка)"><MapPin data-ui-icon aria-hidden="true" size={18} className="shrink-0"/><span>Яндекс Карты</span></a>
        <a data-r1-handoff-gis className="sh-button sh-button--secondary min-h-[48px] min-w-0 justify-center gap-1 px-2 text-sm" href={links.gis} target="_blank" rel="noopener noreferrer" aria-label="Открыть в 2ГИС (новая вкладка)"><MapIcon data-ui-icon aria-hidden="true" size={18} className="shrink-0"/><span>2ГИС</span></a></>:<><button className="sh-button sh-button--primary min-h-[48px] min-w-0 justify-center gap-1 px-2 text-sm" type="button" disabled><MapPin data-ui-icon aria-hidden="true" size={18} className="shrink-0"/><span>Яндекс Карты</span></button><button className="sh-button sh-button--secondary min-h-[48px] min-w-0 justify-center gap-1 px-2 text-sm" type="button" disabled><MapIcon data-ui-icon aria-hidden="true" size={18} className="shrink-0"/><span>2ГИС</span></button></>}
      </div>
      <button type="button" className={action+" gap-2"} disabled={!links||pending} aria-busy={pending} onClick={shareRoute}><Share2 data-ui-icon aria-hidden="true" size={16} className="shrink-0"/>Поделиться</button>
      <p role="status" className={share&&share!=="canceled"?"text-sm text-baikal":"sr-only"}>{share==="shared"?"Маршрут передан.":share==="copied"?"Маршрут скопирован.":share==="manual"?"Выделено для ручного копирования.":""}</p>
      {share==="manual"&&links&&<textarea ref={manual} aria-label="Маршрут для ручного копирования" className="w-full min-h-[75px] rounded-lg border border-border p-2 text-sm" readOnly value={links.text} onFocus={()=>manual.current?.select()}/>}
      <details data-r1-handoff-options className="group rounded-xl border border-border">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-baikal [&::-webkit-details-marker]:hidden">Настроить прогулку<ChevronDown aria-hidden="true" size={16} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"/></summary>
        <div className="space-y-2 border-t border-border p-3">
<div className="flex flex-wrap gap-2">
        <button type="button" className={action} onClick={()=>{setOrder(initial.map(p=>p.id));setChosen(new Set(initial.map(p=>p.id)));resetShare()}}>Вернуть исходный маршрут</button>
        <button type="button" className={action} onClick={()=>{setChosen(new Set());resetShare()}}>Снять выбор</button>
        <button type="button" className={action} aria-pressed={reorder} aria-controls={listId} onClick={()=>setReorder(v=>!v)}>{reorder?"Завершить настройку":"Изменить порядок"}</button>
      </div>
      <ol ref={listRef} id={listId} aria-label="Порядок остановок" className="divide-y divide-border">
        {order.map((id,i)=>{const point=byId.get(id)!;const checked=chosen.has(id);const index=selected.findIndex(p=>p.id===id);return <li key={id} data-stop-id={id} className="flex items-center gap-2 py-1">
          <label className="flex flex-1 min-w-0 items-center gap-2 min-h-[44px] text-sm cursor-pointer">
            <input type="checkbox" className="size-5 shrink-0 accent-baikal" checked={checked} onChange={()=>{setChosen(current=>{const next=new Set(current);if(next.has(id))next.delete(id);else next.add(id);return next});resetShare()}}/>
            <span className="w-5 shrink-0 text-center text-baikal" aria-hidden="true">{checked?index+1:"–"}</span><span className="min-w-0 break-words">{point.title}</span>
          </label>
          {reorder&&<div className="flex shrink-0 gap-1">
            <button type="button" data-move-up className="rounded-lg border border-border min-h-[44px] min-w-[44px] disabled:opacity-40" aria-label={"Выше: "+point.title} disabled={i===0} onClick={()=>move(id,-1)}>↑</button>
            <button type="button" data-move-down className="rounded-lg border border-border min-h-[44px] min-w-[44px] disabled:opacity-40" aria-label={"Ниже: "+point.title} disabled={i===order.length-1} onClick={()=>move(id,1)}>↓</button>
          </div>}
        </li>})}
      </ol>
        </div>
      </details>
      {links&&<details data-r1-handoff-segments className="group rounded-xl border border-border">
        <summary className="flex min-h-[44px] list-none items-center justify-between gap-2 px-3 cursor-pointer text-sm font-medium text-baikal focus-visible:outline focus-visible:outline-2 focus-visible:outline-baikal [&::-webkit-details-marker]:hidden">Если не открылся весь маршрут<ChevronDown aria-hidden="true" size={16} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"/></summary>
        <p className="px-3 text-sm text-muted-foreground">Выберите участок между соседними остановками. Полный маршрут в 2ГИС пока не подтверждён.</p>
        <ol className="space-y-2 p-3">{selected.slice(1).map((point,i)=>{const pair=r1BuildHandoff([selected[i],point])!;return <li key={point.id} className="space-y-1">
          <p className="text-sm break-words">{i+1}. {selected[i].title} → {point.title}</p>
          <div className="flex flex-wrap gap-2"><a className={action} target="_blank" rel="noopener noreferrer" href={pair.yandex}>Яндекс Карты</a><a className={action} target="_blank" rel="noopener noreferrer" href={pair.gis}>2ГИС</a></div>
        </li>})}</ol>
      </details>}
    </section>
  </div>;
}
