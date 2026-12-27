// Private owner app only. No fetch interception or CacheStorage.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
let badgeSequence=Promise.resolve(),badgeEpoch=0;
const queueBadge=operation=>{
  badgeSequence=badgeSequence.catch(()=>undefined).then(operation);
  return badgeSequence;
};
async function clearBadge(){
  try {if(typeof navigator.clearAppBadge==="function")await navigator.clearAppBadge();}catch{}
}
async function reconcileBadge(){
  try {
    if(typeof Notification!=="undefined"&&Notification.permission==="denied"){await clearBadge();return;}
    const response=await fetch("/api/admin/owner-inbox?countOnly=1",{credentials:"same-origin",cache:"no-store"});
    if(!response.ok)throw Error();
    const {unread}=await response.json();
    if(Number.isSafeInteger(unread)&&unread>0&&typeof navigator.setAppBadge==="function")await navigator.setAppBadge(unread);
    else await clearBadge();
  } catch {await clearBadge();}
}
function trustedClient(source){
  try {
    const url=new URL(source?.url);
    return url.origin===self.location.origin&&(url.pathname==="/admin"||url.pathname.startsWith("/admin/")||url.pathname.startsWith("/owner-control/"));
  }catch{return false;}
}
// An admin login/switch/logout can only request reconciliation or clear from the existing private worker.
// The client cannot provide a badge value or other data; count comes from current authenticated server session.
self.addEventListener("message", event=>{
  if(!trustedClient(event.source))return;
  if(event.data?.kind==="owner-badge-clear"){badgeEpoch++;event.waitUntil(queueBadge(clearBadge));}
  else if(event.data?.kind==="owner-badge-reconcile")event.waitUntil(queueBadge(reconcileBadge));
});
/** Authenticate and confirm this exact scoped device before showing a generic
 * notification. A queued provider message after logout/demotion/revoke or while
 * offline must not display. The check is read-only and never enrolls a device. */
async function authorizedUnread(epoch){
 try{
  if(typeof Notification!=="undefined"&&Notification.permission==="denied")return null;
  const sub=await self.registration.pushManager.getSubscription();
  if(!sub?.endpoint||epoch!==badgeEpoch)return null;
  const status=await fetch("/api/admin/owner-push",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"status",endpoint:sub.endpoint})});
  if(!status.ok||(await status.json()).active!==true||epoch!==badgeEpoch)return null;
  const response=await fetch("/api/admin/owner-inbox?countOnly=1",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok||epoch!==badgeEpoch)return null;
  const {unread}=await response.json();
  return epoch===badgeEpoch&&Number.isSafeInteger(unread)&&unread>0?unread:null;
 }catch{return null;}
}
self.addEventListener("push", event => {
 const epoch=badgeEpoch;
 event.waitUntil(queueBadge(async()=>{
  const unread=await authorizedUnread(epoch);
  if(!unread||epoch!==badgeEpoch){await clearBadge();return;}
  try{
   await self.registration.showNotification("ИркПортал · Центр управления",{
     body:"В центре управления новая заявка.",
     icon:"/owner-control/icon-192.png",
     tag:"owner-inbox",
     data:{path:"/owner-control/inbox"}
   });
   if(epoch===badgeEpoch&&typeof navigator.setAppBadge==="function")await navigator.setAppBadge(unread);
   else await clearBadge();
  }catch{await clearBadge();}
 }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target=new URL("/owner-control/inbox",self.location.origin).href;
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const owner=windows.find(client=>client.url===target);
    if(owner){await owner.focus();return;}
    await self.clients.openWindow(target);
  })());
});
