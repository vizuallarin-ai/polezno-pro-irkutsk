import { Suspense } from "react";
import Link from "next/link";
import type { AdminViewServerProps, PayloadRequest } from "payload";
import { Gutter } from "@payloadcms/ui";
import { redirect } from "next/navigation";
import { fetchEditorialShortcuts } from "../dashboard/editorial-shortcuts";
import { EditorialShortcutsPanel } from "./EditorialShortcutsPanel";
import { CoordinatorWorkspace } from "./CoordinatorWorkspace";
import { OwnerInbox } from "./OwnerInbox";
import { EditorialSignalsPanel } from "./EditorialSignalsPanel";
import { OwnerDashboardPanel } from "./OwnerDashboardPanel";
import { fetchOwnerDashboard } from "../dashboard/fetch-owner-dashboard";
import { todayPeriod, type TodayPeriod } from "../dashboard/today-filters";
import { roleOf, type UserWithRole } from "../roles";
import styles from "./owner-dashboard.module.css";

async function TodayContent({req,period}:{req:PayloadRequest;period:TodayPeriod}) {
  const [model,shortcuts]=await Promise.all([fetchOwnerDashboard(req,{period}).catch(()=>null),fetchEditorialShortcuts(req).catch(()=>null)]);
  const editorialTools=<EditorialShortcutsPanel shortcuts={shortcuts}/>;
  if(model)return <OwnerDashboardPanel model={model} editorialTools={editorialTools}/>;
  return <section className={styles.today} aria-labelledby="today-failure"><h1 id="today-failure">Сегодня</h1>
    <div role="alert" className={styles.notice}><strong>Данные недоступны</strong><p>Экран не загрузился. Повторите попытку или откройте нужный раздел меню.</p><a className={styles.button} href={`/admin?period=${period}`}>Повторить проверку</a></div>
    <EditorialSignalsPanel/>
    {editorialTools}
  </section>;
}

/** Existing Payload home is the only entry point; no new admin route or ACL. */
export default function OwnerDashboardView({initPageResult,searchParams}:AdminViewServerProps){
  const req=initPageResult.req;
  if(!req.user)redirect("/admin/login");
  if(!roleOf(req.user as UserWithRole))return <Gutter><h1>Доступ ограничен</h1><p>У вашей учётной записи нет доступа к рабочему экрану.</p></Gutter>;
  if(roleOf(req.user as UserWithRole)==="coordinator")return <Gutter><h1>Сегодня</h1><CoordinatorWorkspace/></Gutter>;
  const period=todayPeriod(searchParams?.period);
  return <Gutter className="dashboard">
    <Link className={styles.button} href="/admin/page-preview">Страница и её поля · Предпросмотр сайта</Link>
    <Link className={styles.button} href="/admin/fact-evidence">Проверка фактов</Link>
    <Link className={styles.button} href="/admin/editor-tasks">Редакционная очередь</Link>
    {roleOf(req.user as UserWithRole) === "admin" && <section className={styles.ownerInstall} aria-label="Установка личного рабочего приложения" data-owner-install-offer><div><h2>Личный центр управления</h2><p>Заявки и уведомления на телефоне и компьютере. Установите рабочее приложение отдельно от туристического.</p></div><div className={styles.ownerInstallActions}><a href="/owner-control/inbox#install">Установить центр управления</a><a href="/owner-control/inbox">Открыть центр управления</a></div></section>}
    <Suspense fallback={<div className={styles.today} role="status" aria-busy="true"><h1>Сегодня</h1><p>Загружаем рабочие данные. Это может занять несколько секунд.</p></div>}>
      <TodayContent req={req} period={period}/>
    </Suspense>
    {roleOf(req.user as UserWithRole) === "admin" && <><OwnerInbox/><CoordinatorWorkspace/></>}
  </Gutter>;
}
