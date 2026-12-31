// Scoped runtime port of accepted R1 atlas v9 (1d624f4). No network or provider dependency.
// Only the map consumes wheel gestures, whether or not it has keyboard focus.
export function bindR1MapWheel(map,signal,onWheel){
 map.addEventListener("wheel",event=>{event.preventDefault();onWheel(event)},{passive:false,signal});
}
export function mountR1Atlas(root,data,onSelect){const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal});
const {W,H,bounds,points,labels}=data; const controller=new AbortController();const signal=controller.signal; const timers=new Set();const later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);if(!signal.aborted)fn()},ms);timers.add(t);return t};
const byId=id=>root.querySelector("[data-atlas-"+id+"]");
const map=byId("map"),svg=byId("vector-map"),markers=[...root.querySelectorAll("[data-marker-id]")];
const pointById=new Map(points.map(p=>[p.id,p]));
const ns="http://www.w3.org/2000/svg";
const group={labels:byId("street-labels"),anchors:byId("anchors"),leaders:byId("leaders")};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
let zoom=1,cx=W/2,cy=H/2,selected=points[0].id,frame=0,view=null;
function size(){return {w:map.clientWidth,h:map.clientHeight}}
function updateView(){
 const {w,h}=size(); if(!w||!h)return null;
 const scale=Math.min(w/W,h/H)*zoom,vw=w/scale,vh=h/scale;
 cx=vw>=W?W/2:clamp(cx,vw/2,W-vw/2);cy=vh>=H?H/2:clamp(cy,vh/2,H-vh/2);
 // A 1px CSS border/rounding can alter aspect ratio; mirror SVG xMidYMid meet.
 const ox=(w-vw*scale)/2,oy=(h-vh*scale)/2;
 view={x:cx-vw/2,y:cy-vh/2,vw,vh,scale,w,h,ox,oy};return view;
}
function screen(x,y){return {x:(x-view.x)*view.scale+view.ox,y:(y-view.y)*view.scale+view.oy}}
function world(x,y){return {x:view.x+(x-view.ox)/view.scale,y:view.y+(y-view.oy)/view.scale}}
function svgEl(name,attrs,text){const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n}
function visible(v){return v.x>=view.ox&&v.x<=view.w-view.ox&&v.y>=view.oy&&v.y<=view.h-view.oy}
const previousOffset=new Map(),previousEdge=new Map();
function markerPositions(){
 const all=points.map(p=>({p,...screen(p.x,p.y)})),anchors=all.filter(visible),placed=[];
 const safe=({x,y})=>x>=22&&x<=view.w-22&&y>=22&&y<=view.h-22&&placed.every(m=>Math.abs(m.x-x)>=44||Math.abs(m.y-y)>=44);
 const edgeCandidates=a=>{
  const dx=a.x-view.w/2,dy=a.y-view.h/2,halfW=view.w/2-22,halfH=view.h/2-22;
  const t=Math.min(halfW/Math.max(.001,Math.abs(dx)),halfH/Math.max(.001,Math.abs(dy)));
  const base={x:view.w/2+t*dx,y:view.h/2+t*dy},vertical=Math.abs(Math.abs(base.x-view.w/2)-halfW)<.01;
  const result=[base];for(let d=4;d<=Math.max(view.w,view.h);d+=4)for(const sign of [-1,1])result.push(vertical?{x:base.x,y:base.y+d*sign}:{x:base.x+d*sign,y:base.y});
  // If one edge fills, use nearest position on the perimeter; retain bearing.
  for(let x=22;x<=view.w-22;x+=4)result.push({x,y:22},{x,y:view.h-22});
  for(let y=22;y<=view.h-22;y+=4)result.push({x:22,y},{x:view.w-22,y});
  return {base,options:result.sort((p,q)=>Math.hypot(p.x-base.x,p.y-base.y)-Math.hypot(q.x-base.x,q.y-base.y))};
 };
 for(const a of all.filter(a=>!visible(a))){
  const {base,options}=edgeCandidates(a),old=previousEdge.get(a.p.id);
  // Preserve a collision slot while the ideal ray barely moves. This avoids
  // exchanging whole 44px targets on repeated small wheel movements.
  let pos,remember=base;
  if(old&&safe(old.pos)&&Math.hypot(base.x-old.base.x,base.y-old.base.y)<12){pos=old.pos;remember=old.base}
  else if(old){const moved={x:clamp(old.pos.x+base.x-old.base.x,22,view.w-22),y:clamp(old.pos.y+base.y-old.base.y,22,view.h-22)};
   const onEdge=Math.min(moved.x-22,moved.y-22,view.w-22-moved.x,view.h-22-moved.y)<.001;
   if(onEdge&&safe(moved)&&Math.hypot(moved.x-base.x,moved.y-base.y)<100)pos=moved;
  }
  pos??=options.find(safe);
  if(pos){previousEdge.set(a.p.id,{pos,base:remember});placed.push({p:a.p,...pos,edge:true,bearing:Math.atan2(a.y-pos.y,a.x-pos.x)})}
 }
 for(const a of anchors){
  previousEdge.delete(a.p.id);let pos=null;
  const old=previousOffset.get(a.p.id);
  const valid=q=>safe(q)&&anchors.every(o=>o.p.id===a.p.id||Math.hypot(o.x-q.x,o.y-q.y)>=12);
  if(old&&valid({x:a.x+old.x,y:a.y+old.y})&&(Math.hypot(old.x,old.y)<24||!valid(a)))pos={x:a.x+old.x,y:a.y+old.y};
  if(!pos)outer:for(const radius of [0,12,25,40,56,72,90,112,140]){
   for(const angle of [0,-Math.PI/2,Math.PI,Math.PI/2,-Math.PI/4,Math.PI/4,-3*Math.PI/4,3*Math.PI/4]){
    const q={x:a.x+radius*Math.cos(angle),y:a.y+radius*Math.sin(angle)};
    if(valid(q)){pos=q;break outer}
   }
  }
  if(!pos){const grid=[];for(let y=22;y<=view.h-22;y+=4)for(let x=22;x<=view.w-22;x+=4)if(safe({x,y}))grid.push({x,y});grid.sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y));pos=grid[0]}
  if(pos){previousOffset.set(a.p.id,{x:pos.x-a.x,y:pos.y-a.y});placed.push({p:a.p,...pos,edge:false})}
 }
 return {anchors,placed};
}
let labelBucket=0,labelWidth=0,labelTimer=0,labelNodes=[],labelGeneration=0;
const measure=document.createElement("canvas").getContext("2d");
function refreshLabels(){
 if(!view)return;
 const width=view.w,font=width<400?11:13,buckets=[1,1.6,2.6,4.2,6];
 let index=Math.max(0,buckets.indexOf(labelBucket||1));
 while(index<buckets.length-1&&zoom>=buckets[index+1]*1.12)index++;
 while(index>0&&zoom<buckets[index]*.88)index--;
 const next=buckets[index];
 if(labelBucket===next&&labelWidth===width)return;
 labelBucket=next;labelWidth=width;labelGeneration++;
 const scale=Math.min(view.w/W,view.h/H)*next,placed=[],used=new Set();measure.font="600 "+font+"px Golos Text, Arial";
 // Global source coordinates: collision layout does not depend on viewport center.
 for(const l of labels){
  if(used.has(l.name))continue;
  const a=l.angle*Math.PI/180,bw=(measure.measureText(l.name).width+8)/scale,bh=(font+7)/scale;
  const hw=(bw*Math.abs(Math.cos(a))+bh*Math.abs(Math.sin(a)))/2,hh=(bw*Math.abs(Math.sin(a))+bh*Math.abs(Math.cos(a)))/2;
  const q={...l,hw,hh};
  if(q.x-hw<0||q.x+hw>W||q.y-hh<0||q.y+hh>H)continue;
  if(placed.some(m=>Math.abs(q.x-m.x)<hw+m.hw+8/scale&&Math.abs(q.y-m.y)<hh+m.hh+5/scale))continue;
  if(points.some(p=>Math.abs(q.x-p.x)<hw+16/scale&&Math.abs(q.y-p.y)<hh+16/scale))continue;
  used.add(l.name);placed.push(q);
 }
 const old=labelNodes;labelNodes=placed.map(l=>svgEl("text",{x:l.x,y:l.y,transform:"rotate("+l.angle+" "+l.x+" "+l.y+")","text-anchor":"middle","dominant-baseline":"central",fill:"#395354",stroke:"#fffef8","stroke-width":2.8/view.scale,"paint-order":"stroke","font-family":"Golos Text, Arial, sans-serif","font-size":font/view.scale,"font-weight":"600","data-street-way":l.way,opacity:0},l.name));
 for(const n of old)n.style.opacity="0";
 group.labels.append(...labelNodes);requestAnimationFrame(()=>{for(const n of labelNodes)n.style.opacity="1"});
 later(()=>old.forEach(n=>n.remove()),220);
 map.dataset.labelGeneration=String(labelGeneration);
}
function settleLabels(){clearTimeout(labelTimer);timers.delete(labelTimer);labelTimer=later(refreshLabels,180)}
function render(){
 const start=performance.now();if(!updateView())return;
 svg.setAttribute("viewBox",[view.x,view.y,view.vw,view.vh].join(" "));
 map.dataset.overview=String(zoom<1.5);const {anchors,placed}=markerPositions();
 const leaderNodes=[],anchorNodes=[];
 for(const a of anchors){anchorNodes.push(svgEl("circle",{cx:a.p.x,cy:a.p.y,r:3/view.scale,fill:"#1c7299",stroke:"#fff", "stroke-width":1/view.scale,"data-anchor-order":a.p.order}));}
 for(const p of placed.filter(p=>!p.edge)){const anchor=pointById.get(p.p.id),t=world(p.x,p.y);if(Math.hypot(p.x-screen(anchor.x,anchor.y).x,p.y-screen(anchor.x,anchor.y).y)>4){
  leaderNodes.push(svgEl("line",{x1:anchor.x,y1:anchor.y,x2:t.x,y2:t.y,stroke:"#1c7299","stroke-width":1.2,"vector-effect":"non-scaling-stroke",opacity:.9}));}}
 group.anchors.replaceChildren(...anchorNodes);group.leaders.replaceChildren(...leaderNodes);
 for(const marker of markers){const p=placed.find(x=>x.p.id===marker.dataset.markerId);marker.hidden=!p;
  if(p){marker.style.left=p.x+"px";marker.style.top=p.y+"px";marker.dataset.edge=String(p.edge);marker.setAttribute("aria-label",(p.edge?"За пределами карты: ":"Остановка ")+p.p.order+": "+p.p.title+(p.p.hasStamp?", печать в Паспорт":""));if(p.edge){marker.style.setProperty("--bearing",p.bearing+"rad");marker.style.setProperty("--arrow-x",(Math.cos(p.bearing)*19)+"px");marker.style.setProperty("--arrow-y",(Math.sin(p.bearing)*19)+"px")}}marker.setAttribute("aria-pressed",String(marker.dataset.markerId===selected));}
 if(!labelBucket)refreshLabels();else settleLabels();
 const font=view.w<400?11:13;
 for(const n of labelNodes){n.setAttribute("font-size",font/view.scale);n.setAttribute("stroke-width",2.8/view.scale)}
 const metresPerPixel=(bounds.east-bounds.west)*111320*Math.cos((bounds.north+bounds.south)/2*Math.PI/180)/W/view.scale;
 const metres=[25,50,100,200,500].filter(m=>m/metresPerPixel<=84).at(-1)??25;
 byId("scale-line").style.width=(metres/metresPerPixel)+"px";byId("scale-label").textContent="≈"+metres+" м";
 byId("zoom-status").textContent=(zoom<=1?"Общий вид":"Увеличение")+" · ×"+zoom.toFixed(1);
 byId("zoom-in").disabled=zoom>=6;byId("zoom-out").disabled=zoom<=1;
 map.dataset.zoom=zoom.toFixed(3);map.dataset.labels=String(labelNodes.length);map.dataset.markers=String(placed.length);
 map.dataset.renderMs=(performance.now()-start).toFixed(3);
}
function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;render()})}
function setZoom(factor,oldPixel,newPixel=oldPixel){cancelCamera();if(!updateView())return;
 const at=oldPixel?world(oldPixel.x,oldPixel.y):{x:cx,y:cy};const target=newPixel??{x:view.w/2,y:view.h/2};
 zoom=clamp(zoom*factor,1,6);
 const scale=Math.min(view.w/W,view.h/H)*zoom,vw=view.w/scale,vh=view.h/scale,ox=(view.w-vw*scale)/2,oy=(view.h-vh*scale)/2;
 cx=at.x+(vw/2)-(target.x-ox)/scale;cy=at.y+(vh/2)-(target.y-oy)/scale;
 updateView();schedule();
}
function pan(dx,dy){cancelCamera();if(!updateView())return;cx-=dx/view.scale;cy-=dy/view.scale;updateView();schedule()}
let animation=0;
function cancelCamera(){if(animation){cancelAnimationFrame(animation);map.dataset.cameraAnimation="cancelled"}animation=0}
function animateTo(p){cancelCamera();const x0=cx,y0=cy,start=performance.now();const immediate=matchMedia("(prefers-reduced-motion: reduce)").matches;const tick=now=>{const t=immediate?1:Math.min(1,(now-start)/420),e=t*t*(3-2*t);cx=x0+(p.x-x0)*e;cy=y0+(p.y-y0)*e;render();if(t<1)animation=requestAnimationFrame(tick);else{animation=0;map.dataset.cameraAnimation="done"}};map.dataset.cameraAnimation="active";if(immediate)tick(start);else animation=requestAnimationFrame(tick)}
function reset(){cancelCamera();zoom=1;cx=W/2;cy=H/2;schedule()}
function selectPoint(id,{center=false,notify=false}={}){
 const p=pointById.get(id);if(!p)return;selected=id;
 byId("active-title").textContent=p.title;
 if(notify)onSelect(p.id);
 if(center&&updateView()&&!visible(screen(p.x,p.y)))animateTo(p);
 schedule();
}
// Chromium may suppress the compatibility click immediately after a touch pan.
// Activate only a completed, stationary touch tap on the actual button, and
// deduplicate its later compatibility click. Keyboard/mouse clicks stay native.
let pinchGesture=false;
function bindAction(button,action){
 let touch=null,lastTouch=-Infinity,mouse=null,draggedMouse=false;
 listen(button,"pointerdown",e=>{if(e.pointerType==="touch"&&e.isPrimary)touch={id:e.pointerId,x:e.clientX,y:e.clientY};else if(e.pointerType==="mouse"){mouse={x:e.clientX,y:e.clientY};draggedMouse=false}});
 listen(button,"pointermove",e=>{if(mouse&&Math.hypot(e.clientX-mouse.x,e.clientY-mouse.y)>=10)draggedMouse=true});
 listen(button,"pointercancel",()=>{touch=null});
 listen(button,"pointerup",e=>{
  if(!touch||touch.id!==e.pointerId)return;
  const valid=Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<10&&button.contains(document.elementFromPoint(e.clientX,e.clientY))&&!button.disabled;
  touch=null;if(valid&&!(pinchGesture&&button.matches("[data-marker-id]"))){lastTouch=performance.now();action()}
 });
 listen(button,"click",e=>{
  if(e.detail&&draggedMouse){draggedMouse=false;mouse=null;e.preventDefault();return}mouse=null;
  const compatibility=e.pointerType==="touch"||Boolean(e.sourceCapabilities?.firesTouchEvents);
  if(compatibility&&(performance.now()-lastTouch<650||(pinchGesture&&button.matches("[data-marker-id]")))){e.preventDefault();return}
  if(!button.disabled)action();
 });
}
for(const m of markers)bindAction(m,()=>selectPoint(m.dataset.markerId,{center:true,notify:true}));

bindAction(byId("zoom-in"),()=>setZoom(1.5));bindAction(byId("zoom-out"),()=>setZoom(1/1.5));bindAction(byId("reset"),reset);
listen(map,"keydown",e=>{if(e.target!==map)return;const step=42;
 const keys={"+":()=>setZoom(1.5),"=":()=>setZoom(1.5),"-":()=>setZoom(1/1.5),"−":()=>setZoom(1/1.5),"0":reset,Home:reset,ArrowLeft:()=>pan(step,0),ArrowRight:()=>pan(-step,0),ArrowUp:()=>pan(0,step),ArrowDown:()=>pan(0,-step)};
 if(keys[e.key]){e.preventDefault();keys[e.key]()}});
const relative=e=>{const r=map.getBoundingClientRect();return {x:e.clientX-r.left-map.clientLeft,y:e.clientY-r.top-map.clientTop}};
bindR1MapWheel(map,signal,e=>setZoom(Math.exp(clamp(-e.deltaY/330,-1,1)),relative(e)));
const pointers=new Map();
listen(map,"pointerdown",e=>{const marker=e.target.closest("[data-marker-id]");if((marker&&e.pointerType!=="touch")||(!e.isPrimary&&e.pointerType==="mouse")||e.button!==0)return;
 cancelCamera();if(!pointers.size)pinchGesture=false;pointers.set(e.pointerId,relative(e));if(pointers.size>=2)pinchGesture=true; if(marker&&e.pointerType==="touch")return; map.focus({preventScroll:true});map.setPointerCapture(e.pointerId);map.dataset.dragging="true";e.preventDefault()});
listen(map,"pointermove",e=>{
 if(!pointers.has(e.pointerId))return;
 const old=[...pointers.values()];const next=relative(e);const prior=pointers.get(e.pointerId);pointers.set(e.pointerId,next);
 if(pointers.size===1){pan(next.x-prior.x,next.y-prior.y);return}
 if(pointers.size===2){const arr=[...pointers.values()],mid=a=>({x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2}),dist=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
  if(dist(old)>2)setZoom(dist(arr)/dist(old),mid(old),mid(arr))}
});
function end(e){pointers.delete(e.pointerId);if(!pointers.size)map.dataset.dragging="false"}
for(const name of ["pointerup","pointercancel","lostpointercapture"])listen(map,name,end);
const observer=new ResizeObserver(schedule);observer.observe(map);selectPoint(selected);render();document.fonts.ready.then(()=>{if(signal.aborted)return;labelWidth=0;refreshLabels();schedule()});return {select(id){if(id!==selected)selectPoint(id,{center:true})},dispose(){controller.abort();observer.disconnect();cancelAnimationFrame(frame);cancelCamera();timers.forEach(clearTimeout);group.labels.replaceChildren();group.anchors.replaceChildren();group.leaders.replaceChildren()}};

}