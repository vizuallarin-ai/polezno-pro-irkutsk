import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayloadClient } from "@/lib/payload";
import { roleOf, type UserWithRole } from "@/payload/roles";
import { OwnerInbox } from "@/payload/components/OwnerInbox";
import { OwnerControlInstall } from "./install";
import { OwnerPushControls } from "./push-controls";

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
  return <main style={{maxWidth:"760px", margin:"auto", padding:"1rem"}}>
    <h1>Центр управления</h1>
    <p>Входящие заявки Алёны</p>
    <OwnerControlInstall />
    <OwnerInbox />
    <OwnerPushControls />
    <p><a href="/admin">Сегодня в CRM</a></p>
  </main>;
}
