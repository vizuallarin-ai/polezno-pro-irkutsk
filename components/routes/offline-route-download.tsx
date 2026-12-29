"use client";

import { useState } from "react";
import type { RouteOfflineSheet } from "@/lib/route-offline-sheet";

/** Explicit download only. This does not save data in app storage or cache
 * and cannot guarantee the device actually retained the file. */
export function OfflineRouteDownload({ sheet }: { sheet: RouteOfflineSheet | null }) {
  const [message, setMessage] = useState("");
  if (!sheet) return null;

  function download() {
    let url: string | undefined;
    let link: HTMLAnchorElement | undefined;
    try {
      if (!sheet) return;
      link = document.createElement("a");
      if (!("download" in link)) throw Error("download unavailable");
      // BOM gives UTF-8 readers on Windows an explicit encoding.
      url = URL.createObjectURL(new Blob(["\uFEFF", sheet.text], { type: "text/plain;charset=utf-8" }));
      link.href = url;
      link.download = sheet.filename;
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      setMessage("Файл подготовлен. Убедитесь, что он доступен в загрузках устройства.");
    } catch {
      setMessage("Не удалось подготовить файл. Сохраните снимки остановок до прогулки.");
    } finally {
      link?.remove();
      // Do not revoke synchronously while the browser is starting download.
      if (url) {
        const downloadedUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(downloadedUrl), 60_000);
      }
    }
  }

  return (
    <div data-route-offline-download className="space-y-1">
      <button type="button" onClick={download} className="sh-button sh-button--secondary min-h-[44px]">
        Скачать маршрут офлайн
      </button>
      <p className="text-sm text-muted-foreground">Текстовый файл с остановками и опубликованными условиями получения печатей, если они есть. Скачайте его до выхода на маршрут.</p>
      <p role="status" className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
