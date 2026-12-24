/** Badge writes are serialized so an explicit session/device clear wins over an older awaited write. */
export type BadgeNavigator = { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
const writes = new WeakMap<BadgeNavigator, Promise<boolean>>();
export function publishOwnerBadge(nav: BadgeNavigator, count: number | null, privateStandalone: boolean): Promise<boolean> {
  if (!privateStandalone) return Promise.resolve(false);
  const next=(writes.get(nav)??Promise.resolve(false)).catch(()=>false).then(async()=>{
    try {
      if (count === null || !Number.isSafeInteger(count) || count <= 0) {
        if(typeof nav.clearAppBadge!=="function")return false;
        await nav.clearAppBadge();
      } else {
        if(typeof nav.setAppBadge!=="function")return false;
        await nav.setAppBadge(count);
      }
      return true;
    } catch { return false; }
  });
  writes.set(nav,next);
  return next;
}
export const OWNER_BADGE_DEVICE_KEY="irkportal-owner-badge-disabled-v1";
export const OWNER_BADGE_EVENT="irkportal-owner-badge-preference";
export const OWNER_BADGE_CHANNEL="irkportal-owner-badge-session";
export type OwnerBadgeCommand="owner-badge-reconcile"|"owner-badge-clear";

/** Only a non-sensitive device preference, never an owner identifier, count, or record. */
export function ownerBadgeDeviceDisabled(storage: Pick<Storage,"getItem">): boolean {
  try{return storage.getItem(OWNER_BADGE_DEVICE_KEY)==="1";}catch{return true;}
}
export function ownerBadgePermissionDenied():boolean {
  return typeof Notification!=="undefined"&&Notification.permission==="denied";
}
export function ownerBadgeStandalone():boolean {
  return (window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone===true) &&
    location.pathname.startsWith("/owner-control/") &&
    document.querySelector('meta[name="irkportal-private-owner-shell"][content="true"]')!==null;
}
export function ownerBadgeDisabled():boolean{
  try{return ownerBadgePermissionDenied()||ownerBadgeDeviceDisabled(window.localStorage);}catch{return true;}
}
/** Do not register anything from admin or manipulate the public visitor PWA's worker. */
export async function postScopedOwnerBadgeCommand(command:OwnerBadgeCommand):Promise<boolean>{
  try{
    if(!("serviceWorker" in navigator))return false;
    const registration=await navigator.serviceWorker.getRegistration("/owner-control/inbox");
    if(!registration?.active||new URL(registration.scope).origin!==location.origin||new URL(registration.scope).pathname!=="/owner-control/")return false;
    registration.active.postMessage({kind:command});
    return true;
  }catch{return false;}
}
export function broadcastOwnerBadgeCommand(command:OwnerBadgeCommand){
  try{if(typeof BroadcastChannel==="undefined")return;const channel=new BroadcastChannel(OWNER_BADGE_CHANNEL);channel.postMessage({kind:command});channel.close();}catch{}
}
export function setOwnerBadgeDeviceDisabled(disabled:boolean){
  try{if(disabled)localStorage.setItem(OWNER_BADGE_DEVICE_KEY,"1");else localStorage.removeItem(OWNER_BADGE_DEVICE_KEY);}catch{}
  window.dispatchEvent(new Event(OWNER_BADGE_EVENT));
  const command=disabled?"owner-badge-clear":"owner-badge-reconcile";
  if(disabled)void publishOwnerBadge(navigator,null,ownerBadgeStandalone());
  void postScopedOwnerBadgeCommand(command);broadcastOwnerBadgeCommand(command);
}
export async function clearOwnerBadgeSession(){
  window.dispatchEvent(new Event("irkportal-owner-badge-session-clear"));
  broadcastOwnerBadgeCommand("owner-badge-clear");
  await Promise.all([publishOwnerBadge(navigator,null,ownerBadgeStandalone()),postScopedOwnerBadgeCommand("owner-badge-clear")]);
}
