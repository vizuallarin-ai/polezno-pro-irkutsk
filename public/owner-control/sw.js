// Private owner app only. No fetch interception or CacheStorage.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  event.waitUntil((async () => {
    // No lead data is trusted or displayed from push payload.
    await self.registration.showNotification("ИркПортал • Центр управления",{
      body:"В центре управления новая заявка.",
      icon:"/owner-control/icon-192.png",
      tag:"owner-inbox",
      data:{path:"/owner-control/inbox"}
    });
    try {
      const response=await fetch("/api/admin/owner-inbox?countOnly=1",{credentials:"same-origin",cache:"no-store"});
      if(!response.ok)throw Error();
      const {unread}=await response.json();
      if(Number.isSafeInteger(unread)&&unread>0&&typeof navigator.setAppBadge==="function")await navigator.setAppBadge(unread);
      else if(typeof navigator.clearAppBadge==="function")await navigator.clearAppBadge();
    } catch {try{if(typeof navigator.clearAppBadge==="function")await navigator.clearAppBadge();}catch{}}
  })());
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
