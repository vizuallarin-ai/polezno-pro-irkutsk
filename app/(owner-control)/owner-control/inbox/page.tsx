import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayloadClient } from "@/lib/payload";
import { roleOf, type UserWithRole } from "@/payload/roles";
import { CoordinatorWorkspace } from "@/payload/components/CoordinatorWorkspace";
import { ownerLeadBucket,ownerLeadHref,ownerLeadId } from "@/lib/leads/owner-today";
import { OwnerToday } from "./today";
import { OwnerInbox } from "@/payload/components/OwnerInbox";
import { OwnerControlInstall } from "./install";
import { OwnerPushControls } from "./push-controls";
import styles from "../owner-control.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "ИркПортал • Центр управления",
  manifest: "/owner-control/manifest.webmanifest",
  robots: { index: false, follow: false },
  other: { "irkportal-private-owner-shell": "true" },
};
export default async function OwnerControlPage({searchParams}: {searchParams: Promise<{view?:string|string[];bucket?:string|string[];leadId?:string|string[]}>}) {
  const { user } = await (await getPayloadClient()).auth({ headers: await headers() });
  if (!user || roleOf(user as UserWithRole) !== "admin" || user.collection !== "users" || !Number.isSafeInteger(Number(user.id)) || Number(user.id)<=0) redirect("/admin/login");
  const params = await searchParams;
  const leads = params.view === "leads";
  const initialLeadId = leads ? ownerLeadId(params.leadId) : undefined;
  return <main className={styles.page}>
    <header className={styles.header}>
      <div className={styles.brand}><Image unoptimized className={styles.mark} src="/owner-control/icon.svg" width={48} height={48} alt=""/><div><div className={styles.brandName}>ИркПортал</div><div className={styles.brandSub}>Рабочее приложение</div></div></div>
      <span className={styles.privateLabel}><span className={styles.privateDot} aria-hidden="true"/>Личный доступ</span>
    </header>
    <div className={styles.hero}><p className={styles.eyebrow}>Рабочее пространство</p><h1>{leads?"Заявки":"Сегодня"}</h1><p>Личный центр управления · единая рабочая очередь CRM.</p></div>
    <nav className={styles.operatingNav} aria-label="Разделы рабочего приложения"><a href="/owner-control/inbox" aria-current={!leads?"page":undefined}>Сегодня</a><a href={ownerLeadHref()} aria-current={leads?"page":undefined}>Заявки</a></nav>
    <p className={styles.deferredNav}>Календарь · Контент · Паспорт — следующие этапы, пока недоступны в приложении.</p>
    {!leads&&<OwnerToday ownerId={Number(user.id)}/>}
    <div className={styles.grid}>{leads?<div className={styles.leadWorkspace}><CoordinatorWorkspace key={Number(user.id)+":"+(initialLeadId??"queue")} ownerId={Number(user.id)} initialBucket={ownerLeadBucket(params.bucket)} initialLeadId={initialLeadId}/></div>:<OwnerInbox variant="control"/>}<aside className={styles.aside} aria-label="Настройки приложения">
      <h2 className={styles.asideHeading}>Управление</h2>
      <Link prefetch={false} className={styles.crmLink} href="/admin">Сегодня в CRM <span aria-hidden="true">↗</span></Link>
      <OwnerControlInstall />
      <OwnerPushControls />
    </aside></div>
    <footer className={styles.footer}>ИркПортал · Личный центр управления</footer>
  </main>;
}
