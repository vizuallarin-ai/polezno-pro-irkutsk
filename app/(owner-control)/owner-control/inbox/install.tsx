"use client";
import {useEffect,useState,useSyncExternalStore} from "react";
import styles from "../owner-control.module.css";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{outcome:"accepted"|"dismissed"}>;
};
const displayQuery="(display-mode: standalone)";
function isStandalone(){
  return window.matchMedia(displayQuery).matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone === true;
}
function subscribeDisplay(callback:()=>void){
  const media=window.matchMedia(displayQuery);
  media.addEventListener("change",callback);
  return ()=>media.removeEventListener("change",callback);
}
export function OwnerControlInstall(){
  const standalone=useSyncExternalStore(subscribeDisplay,isStandalone,()=>false);
  const [registered,setRegistered]=useState(false);
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null);
  const [installed,setInstalled]=useState(false);
  const [status,setStatus]=useState("");
  useEffect(()=>{
    let active=true;
    const capture=(ev:Event)=>{
      const candidate=ev as InstallPrompt;
      if(typeof candidate.prompt!=="function")return;
      ev.preventDefault();setPrompt(candidate);
    };
    const completed=()=>{setInstalled(true);setPrompt(null);setStatus("Приложение установлено.");};
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",completed);
    if("serviceWorker" in navigator){
      navigator.serviceWorker.register("/owner-control/sw.js",{scope:"/owner-control/"})
        .then(reg=>{if(active)setRegistered(new URL(reg.scope).pathname==="/owner-control/");})
        .catch(()=>{if(active)setRegistered(false);});
    }
    return ()=>{active=false;window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",completed);};
  },[]);
  const requestInstall=async()=>{
    if(!prompt)return;
    const current=prompt;setPrompt(null);
    try{
      await current.prompt();
      const choice=await current.userChoice;
      setStatus(choice.outcome==="accepted"?"Установка подтверждена в браузере.":"Установка отменена. Её можно выполнить позже.");
    }catch{setStatus("Не удалось открыть окно установки. Используйте меню браузера.");}
  };
  const inApp=standalone||installed;
  return <section id="install" className={styles.card} aria-label="Установка приложения">
    <div className={styles.cardTop}><h3>Установка</h3><span className={`${styles.statusBadge} ${inApp?styles.statusActive:""}`}>{inApp?"Установлено":prompt?"Доступна":registered?"Через меню":"В браузере"}</span></div>
    <p>{inApp?"Центр управления доступен как отдельное приложение.":"Добавьте центр управления на телефон или компьютер для быстрого доступа к заявкам."}</p>
    {!inApp&&prompt&&<button className={styles.button} type="button" onClick={()=>void requestInstall()}>Установить приложение</button>}
    {!inApp&&!prompt&&<p className={styles.hint}>iPhone: Safari → Поделиться → «На экран Домой». На компьютере или Android выберите в меню браузера «Установить приложение» или «Добавить на главный экран», если доступно.</p>}
    {status&&<p role="status">{status}</p>}
  </section>;
}
