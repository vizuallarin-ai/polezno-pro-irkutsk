import Link from "next/link";
import type { CSSProperties } from "react";
import type { EditorialShortcuts } from "../dashboard/editorial-shortcuts";

const item: CSSProperties = {
  flex: "1 1 17rem",
  minWidth: 0,
  border: "1px solid var(--theme-elevation-150)",
  borderRadius: 12,
  background: "var(--theme-elevation-50)",
  padding: "0.85rem 1rem",
};

const copy: CSSProperties = { margin: "0.4rem 0", lineHeight: 1.45, fontSize: "0.875rem" };
const action: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 44, textDecoration: "underline" };

export function EditorialShortcutsPanel({ shortcuts }: { shortcuts: EditorialShortcuts | null }) {
  if (!shortcuts) return null;
  const { project, pendingPhotosHref } = shortcuts;
  return (
    <section aria-labelledby="editorial-tools-heading" style={{ maxWidth: 960, marginBottom: "1.5rem" }}>
      <h2 id="editorial-tools-heading" style={{ fontSize: "1rem", margin: "0 0 0.65rem" }}>Для редактора</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
        <div style={item}>
          <h3 style={{ fontSize: "0.9375rem", margin: 0 }}>СМИ о нас</h3>
          <p style={copy}>
            {project.state === "found"
              ? "Публикации СМИ редактируются в паспорте, в записи «О проекте». Черновики не видны читателям."
              : project.state === "missing"
                ? "Среди доступных страниц паспорта нет записи «О проекте». Взрослый и детский паспорта менять не нужно."
                : "Не удалось проверить запись «О проекте». Можно поискать её в списке страниц паспорта."}
          </p>
          <div style={{ display: "flex", gap: "0 1rem", flexWrap: "wrap" }}>
            <a href={project.href} style={action}>
              {project.state === "found" ? "Открыть запись «О проекте»" : "Проверить список страниц"}
            </a>
            <a href="/passport" target="_blank" rel="noopener noreferrer" style={action}>
              Паспорт на сайте <span aria-label="в новой вкладке">↗</span>
            </a>
          </div>
        </div>
        <div style={item}>
          <h3 style={{ fontSize: "0.9375rem", margin: 0 }}>Фото на проверке</h3>
          <p style={copy}>В очереди только снимки, ожидающие решения. Если список загрузился и в нём нет снимков, проверять нечего.</p>
          <a href={pendingPhotosHref} style={action}>Открыть очередь фото</a>
          <Link href="/admin/passport-readiness" prefetch={false} style={action}>Готовность паспорта и точек</Link>
          <Link href="/admin/geo-calendar-readiness" prefetch={false} style={action}>Геоданные и календарь</Link>
          <Link href="/admin/curated-readiness" prefetch={false} style={action}>Готовность подборок</Link>
          <Link href="/admin/related-content" prefetch={false} style={action}>Связи материалов</Link>
          <Link href="/admin/media-rights" prefetch={false} style={action}>Права на медиа · отчёт</Link>
        </div>
      </div>
    </section>
  );
}
