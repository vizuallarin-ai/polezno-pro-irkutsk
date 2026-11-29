import type { AdminViewServerProps } from "payload";
import { Gutter } from "@payloadcms/ui";
import { redirect } from "next/navigation";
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

  let model;
  try {
    model = await fetchOwnerDashboard(payload, { includeLeads });
  } catch {
    model = null;
  }

  return (
    <Gutter className="dashboard">
      {model ? (
        <OwnerDashboardPanel model={model} />
      ) : (
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Главная</h1>
          <p>
            Не удалось загрузить обзор проекта. Откройте разделы слева:
            Заявки, Экскурсии, Маршруты.
          </p>
        </div>
      )}
    </Gutter>
  );
}
