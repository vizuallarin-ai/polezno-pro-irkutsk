import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayloadClient } from "@/lib/payload";
import { roleOf, type UserWithRole } from "@/payload/roles";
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
export default async function OwnerControlPage() {
  const { user } = await (await getPayloadClient()).auth({ headers: await headers() });
  if (!user || roleOf(user as UserWithRole) !== "admin" || user.collection !== "users") redirect("/admin/login");
  return <main className={styles.page}>
    <header className={styles.header}>
      <div className={styles.brand}>{/* eslint-disable-next-line @next/next/no-img-element */}<img className={styles.mark} src="/owner-control/icon.svg" width={48} height={48} alt=""/><div><div className={styles.brandName}>ИркПортал</div><div className={styles.brandSub}>Рабочее приложение</div></div></div>
      <span className={styles.privateLabel}><span className={styles.privateDot} aria-hidden="true"/>Личный доступ</span>
    </header>
    <div className={styles.hero}><p className={styles.eyebrow}>Рабочее пространство</p><h1>Центр управления</h1><p>Заявки и настройки уведомлений. Вся рабочая информация — в CRM.</p></div>
    <div className={styles.grid}><OwnerInbox variant="control"/><aside className={styles.aside} aria-label="Настройки приложения">
      <h2 className={styles.asideHeading}>Управление</h2>
      <a className={styles.crmLink} href="/admin">Сегодня в CRM <span aria-hidden="true">↗</span></a>
      <OwnerControlInstall />
      <OwnerPushControls />
    </aside></div>
    <footer className={styles.footer}>ИркПортал · Личный центр управления</footer>
  </main>;
}
