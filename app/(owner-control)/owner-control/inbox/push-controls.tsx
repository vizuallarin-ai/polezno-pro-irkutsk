"use client";
import { useEffect,useState } from "react";
import styles from "../owner-control.module.css";
import {clearOwnerBadgeSession,ownerBadgeStandalone,setOwnerBadgeDeviceDisabled} from "@/lib/owner-inbox-badge";
import {exitOwnerSession} from "@/lib/owner-session-exit";
type Config={enabled:boolean;publicKey?:string};
function base64UrlBytes(key:string) {
 const base64=key.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(base64+"=".repeat((4-base64.length%4)%4)),c=>c.charCodeAt(0));
}
async function registration(){
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))return null;
 const reg=await navigator.serviceWorker.getRegistration("/owner-control/inbox");
 return reg&&new URL(reg.scope).pathname==="/owner-control/"?reg:null;
}
async function confirmDevice(sub:PushSubscription):Promise<boolean>{
 const res=await fetch("/api/admin/owner-push",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"status",endpoint:sub.endpoint})});
 return res.ok&&(await res.json()).active===true;
}
async function revokeDevice(){
 const reg=await registration();const sub=await reg?.pushManager.getSubscription();
 if(!sub)return;
 try{
  const res=await fetch("/api/admin/owner-push",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({endpoint:sub.endpoint})});
  if(!res.ok)throw Error();
 }finally{await sub.unsubscribe();}
}
export function OwnerPushControls(){
 const [cfg,setCfg]=useState<Config|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),[active,setActive]=useState(false),[hasLocal,setHasLocal]=useState(false),[logoutFailed,setLogoutFailed]=useState(false);
 useEffect(()=>{
  let cancelled=false;
  void fetch("/api/admin/owner-push",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(async c=>{
   if(cancelled)return;setCfg(c);const reg=await registration();const sub=await reg?.pushManager.getSubscription();if(!cancelled)setHasLocal(Boolean(sub));const confirmed=Boolean(c.enabled&&sub&&await confirmDevice(sub).catch(()=>false));if(!cancelled)setActive(confirmed);
  }).catch(()=>{if(!cancelled){setCfg({enabled:false});setActive(false);}});
  return()=>{cancelled=true;};
 },[]);
 const subscribe=async()=>{
  // Permission prompt requires deliberate device-owner click, no automatic or background opt-in.
  if(!cfg?.enabled||!cfg.publicKey||!ownerBadgeStandalone()){setStatus("Для push откройте установленное приложение.");return;}
  if(!("Notification" in window)){setStatus("Устройство не поддерживает push.");return;}
  setBusy(true);
  try{
   const permission=await Notification.requestPermission();
   if(permission!=="granted"){if(permission==="denied")setOwnerBadgeDeviceDisabled(true);setStatus("Разрешение не выдано. Заявки остаются в центре.");return;}
   const reg=await registration();if(!reg)throw Error();
   const existing=await reg.pushManager.getSubscription();
   const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlBytes(cfg.publicKey)});
   try{
    const response=await fetch("/api/admin/owner-push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(sub.toJSON())});
    if(!response.ok)throw Error();
   }catch(e){if(!existing)await sub.unsubscribe();throw e;}
   setOwnerBadgeDeviceDisabled(false);setHasLocal(true);setActive(true);setStatus("Устройство подписано. Доставка зависит от конфигурации сервера.");
  }catch{setStatus("Не удалось подключить устройство. Заявки остаются в центре.");}finally{setBusy(false);}
 };
 const revoke=async()=>{setOwnerBadgeDeviceDisabled(true);setBusy(true);try{await revokeDevice();setActive(false);setHasLocal(false);setStatus("Push на этом устройстве отключён.");}catch{setActive(false);setHasLocal(false);setStatus("Подписка устройства отключена или недоступна; проверьте настройки браузера.");}finally{setBusy(false);}};
 const badgeLabel=cfg===null?"Проверяем":!cfg.enabled?"Недоступны":active?"Подписано":"Не подключено";
 return <>
  <section className={styles.card} aria-label="Push уведомления">
   <div className={styles.cardTop}><h3>Push-уведомления</h3><span className={`${styles.statusBadge} ${cfg?.enabled&&active?styles.statusActive:cfg?.enabled?"":styles.statusDisabled}`}>{badgeLabel}</span></div>
   {cfg===null?<p role="status">Проверяем настройки доставки…</p>:!cfg.enabled?<p>Push пока недоступен. Все заявки сохраняются в центре, даже без уведомлений на устройстве.</p>:<p>Разрешите уведомления на своём устройстве. Имена, телефоны и текст заявки на экране блокировки не отображаются.</p>}
   {cfg?.enabled&&!active&&<button className={styles.button} type="button" disabled={busy} onClick={()=>void subscribe()}>Разрешить уведомления</button>}
   {hasLocal&&<button className={styles.button} type="button" disabled={busy} onClick={()=>void revoke()}>Отключить на устройстве</button>}
   {status&&<p className={styles.status} role="status">{status}</p>}
  </section>
  <section className={styles.card} aria-label="Сеанс"><h3>Безопасность</h3><p>В пилотном режиме при выходе отключаются push-подписки владельца.</p><button className={styles.logout} type="button" disabled={busy} onClick={async()=>{setLogoutFailed(false);setBusy(true);try{await exitOwnerSession({clear:clearOwnerBadgeSession,revoke:revokeDevice});location.replace("/admin/login");}catch{setLogoutFailed(true);}finally{setBusy(false);}}}>Выйти из аккаунта</button>{logoutFailed&&<p role="alert" className={styles.status}>Не удалось подтвердить выход. Повторите попытку.</p>}</section>
 </>;
}