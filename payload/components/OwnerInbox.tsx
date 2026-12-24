"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { publishOwnerBadge } from "@/lib/owner-inbox-badge";

type Event = { leadId: number; createdAt: string; readAt: string | null; label: string; href: string };
type Inbox = { unread: number; events: Event[] };

export function OwnerInbox() {
  const [data, setData] = useState<Inbox | null>(null);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const badge = useCallback((count: number | null) => {
    // The distinct installed owner shell must opt in explicitly via its manifest scope.
    const privateStandalone = window.matchMedia("(display-mode: standalone)").matches && location.pathname.startsWith("/owner-control/") && document.querySelector('meta[name="irkportal-private-owner-shell"][content="true"]') !== null;
    void publishOwnerBadge(navigator, count, privateStandalone);
  }, []);
  const refresh = useCallback(async () => {
    const token = ++generation.current;
    try {
      const res = await fetch("/api/admin/owner-inbox", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const inbox = await res.json() as Inbox;
      if (token !== generation.current) return;
      setData(inbox); setFailed(false); badge(inbox.unread);
    } catch { if (token === generation.current) { setData(null); setFailed(true); badge(null); } }
  }, [badge]);
  useEffect(() => {
    badge(null); void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener("focus", refresh);
    const clear = () => { ++generation.current; badge(null); };
    window.addEventListener("pagehide", clear);
    return () => { clear(); window.clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("pagehide", clear); };
  }, [refresh, badge]);
  const ack = async (leadId: number) => {
    try {
      const res = await fetch("/api/admin/owner-inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId }) });
      if (!res.ok) throw new Error();
      await refresh();
    } catch { setData(null); setFailed(true); badge(null); }
  };
  return <section aria-label="Уведомления о заявках" style={{ marginBlock: "1rem", padding: "1rem", border: "1px solid var(--theme-elevation-150)", borderRadius: "8px" }}>
    <h2>Уведомления о заявках {data ? `(${data.unread} новых)` : ""}</h2>
    {failed ? <p role="alert">Уведомления временно недоступны. <button type="button" onClick={refresh}>Повторить</button></p> : !data ? <p role="status">Загрузка...</p> : data.events.length === 0 ? <p>Нет новых событий.</p> : <ul>
      {data.events.map(event => <li key={event.leadId} style={{ marginBlock: ".5rem" }}><a href={event.href}>{event.label}</a>{" · "}<time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Irkutsk" })}</time>{" "}
        {!event.readAt ? <button type="button" onClick={() => void ack(event.leadId)}>Отметить прочитанным</button> : <span>Прочитано</span>}
      </li>)}
    </ul>}
  </section>;
}
