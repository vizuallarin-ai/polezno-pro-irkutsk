"use client";
import { useEffect, useState } from "react";
import styles from "../owner-control.module.css";
export function OwnerControlInstall() {
  const [available,setAvailable] = useState(false);
  const [standalone,setStandalone]=useState(false);
  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches);
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/owner-control/sw.js", {scope:"/owner-control/"})
      .then(reg => setAvailable(new URL(reg.scope).pathname === "/owner-control/"))
      .catch(() => setAvailable(false));
  }, []);
  return <section className={styles.card} aria-label="Установка приложения"><div className={styles.cardTop}><h3>Установка</h3><span className={`${styles.statusBadge} ${standalone?styles.statusActive:""}`}>{standalone?"Установлено":available?"Доступна":"В браузере"}</span></div><p>{standalone?"Вы открыли установленное рабочее приложение.":available?"Добавьте центр управления на телефон или компьютер через меню браузера.":"Центр доступен в браузере. Для установки может потребоваться поддерживаемый браузер."}</p>{!standalone&&available&&<p className={styles.hint}>iPhone: «На экран Домой». Компьютер: «Установить приложение».</p>}</section>;
}
