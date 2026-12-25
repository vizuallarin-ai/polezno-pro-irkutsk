"use client";
import {useEffect,useState} from "react";
import {visibleStopTiles,type StopTile,type StopViewport} from "@/lib/route-geometry/stop-picker";
type RenderTile=StopTile&{url:string};
type LayerState={identity:string;tiles:RenderTile[];error:boolean};
const endpoint="/api/admin/route-tiles";
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
/** Same-origin tile transport only. Actual provider access requires editor action,
 * role authorization, separate runtime config and approved official logo. */
export function useStopTileLayer(view:StopViewport){
  const [enabled,setEnabled]=useState(false),[logo,setLogo]=useState<string|null>(null),[state,setState]=useState<LayerState|null>(null),[checking,setChecking]=useState(false);
  const identity=JSON.stringify(view),coords=visibleStopTiles(view);
  async function activate(){
    if(checking)return;setChecking(true);setState(null);
    try{const response=await fetch(endpoint,{cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(5000)});
      const data=await response.json();
      if(response.ok&&data.enabled===true&&data.logo==="/provider-assets/yandex-tiles-logo.png"){
        setLogo(data.logo);setEnabled(true);
      }else{setLogo(null);setEnabled(false);setState({identity,tiles:[],error:true});}
    }catch{setLogo(null);setEnabled(false);setState({identity,tiles:[],error:true});}finally{setChecking(false);}
  }
  useEffect(()=>{
    if(!enabled||!logo)return;
    const controller=new AbortController(),urls:string[]=[];
    const current=JSON.parse(identity) as StopViewport;
    const run=async()=>{
      // Debounce view changes, only request visible tiles, no prefetch.
      await delay(250);const tiles:RenderTile[]=[];
      try{
        for(const tile of visibleStopTiles(current)){
          if(controller.signal.aborted)return;
          const response=await fetch(endpoint+"?"+new URLSearchParams({x:String(tile.x),y:String(tile.y),z:String(tile.z)}),{cache:"no-store",credentials:"same-origin",signal:controller.signal});
          if(!response.ok||response.headers.get("content-type")!=="image/png")throw new Error("Tile unavailable");
          const blob=await response.blob();if(controller.signal.aborted)return;
          const url=URL.createObjectURL(blob);urls.push(url);tiles.push({...tile,url});await delay(240);
        }
        if(!controller.signal.aborted)setState({identity,tiles,error:false});
      }catch{if(!controller.signal.aborted){for(const url of urls)URL.revokeObjectURL(url);setState({identity,tiles:[],error:true});setEnabled(false);}}
    };
    void run();
    return()=>{controller.abort();for(const url of urls)URL.revokeObjectURL(url);};
  },[enabled,logo,identity]);
  const ready=Boolean(enabled&&logo&&state?.identity===identity&&!state.error&&state.tiles.length===coords.length&&coords.length>0);
  return {enabled,checking,logo,ready,tiles:ready?state!.tiles:[],error:state?.error??false,activate,disable:()=>{setEnabled(false);setState(null);}};
}