import type { AdminViewServerProps } from "payload";
import { Gutter } from "@payloadcms/ui";
import { redirect } from "next/navigation";
import { fetchEditorialShortcuts } from "../dashboard/editorial-shortcuts";
import { EditorialShortcutsPanel } from "./EditorialShortcutsPanel";
import { OwnerDashboardPanel } from "./OwnerDashboardPanel";
import { fetchOwnerDashboard } from "../dashboard/fetch-owner-dashboard";

/**
 * Owner landing at /admin — replaces default collection-card dashboard.
 */
export default async function OwnerDashboardView({
  initPageResult,
}: AdminViewServerProps) {
  const {
    req: { payload, user },
  } = initPageResult;

  if (!user) {
    redirect("/admin/login");
  }

  const role = (user as { role?: string | null }).role;
  const includeLeads = role === "admin" || role === "developer";

  const [model, shortcuts] = await Promise.all([
    fetchOwnerDashboard(payload, { includeLeads }).catch(() => null),
    fetchEditorialShortcuts(initPageResult.req),
  ]);
  const editorialTools = <EditorialShortcutsPanel shortcuts={shortcuts} />;

  return (
    <Gutter className="dashboard">
      {model ? (
        <OwnerDashboardPanel model={model} editorialTools={editorialTools} />
      ) : (
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Главная</h1>
          <p>
            Не удалось загрузить обзор проекта. Откройте нужный раздел в меню.
          </p>
          {editorialTools}
        </div>
      )}
    </Gutter>
  );
}
