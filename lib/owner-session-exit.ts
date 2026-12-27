/** Private shell logout must not wait indefinitely for browser badge or push
 * APIs. End the native session and verify that the inbox is no longer accessible
 * before navigation. Cleanup remains best effort; production push is disabled. */
export async function exitOwnerSession({
 clear,revoke,request=fetch,cleanupMs=750,requestMs=8000,
}:{clear:()=>Promise<unknown>;revoke:()=>Promise<unknown>;request?:typeof fetch;cleanupMs?:number;requestMs?:number}):Promise<void>{
 async function bestEffort(action:()=>Promise<unknown>){
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{await Promise.race([Promise.resolve().then(action).catch(()=>undefined),new Promise<void>(resolve=>{timer=setTimeout(resolve,cleanupMs);})]);}
  finally{if(timer!==undefined)clearTimeout(timer);}
 }
 async function boundedRequest(url:string,method:string){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),requestMs);
  try{return await request(url,{method,credentials:"same-origin",cache:"no-store",signal:controller.signal});}
  finally{clearTimeout(timer);}
 }
 await bestEffort(clear);
 await bestEffort(revoke);
 await bestEffort(clear);
 // A competing logout may make the POST fail; the private endpoint is the
 // authoritative session readback, not a navigation or a toast.
 await boundedRequest("/api/users/logout","POST").catch(()=>undefined);
 const state=await boundedRequest("/api/admin/owner-inbox?countOnly=1","GET");
 if(state.status!==401&&state.status!==403)throw Error("Owner session still active or not verified");
}
