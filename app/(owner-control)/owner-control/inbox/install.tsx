"use client";
import { useEffect, useState } from "react";
export function OwnerControlInstall() {
  const [available,setAvailable] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/owner-control/sw.js", {scope:"/owner-control/"})
      .then(reg => setAvailable(new URL(reg.scope).pathname === "/owner-control/"))
      .catch(() => setAvailable(false));
  }, []);
  return <p>{available ? "Установите центр управления через меню браузера. Системные push-уведомления пока не подключены." : "Центр доступен в браузере. Для установки может потребоваться поддерживаемый браузер."}</p>;
}
