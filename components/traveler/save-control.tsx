"use client";
import { useState, type ReactNode } from "react";
import { sameRef, type Ref } from "@/lib/traveler/guest";
import { fetchPublicCatalog, useSaved } from "./use-saved";
import styles from "./traveler.module.css";
export function SaveControl({ target, extraAction, myLabel }: { target: Ref; extraAction?:ReactNode; myLabel?:string }) {
  const { refs, problem, change } = useSaved();
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  const saved = !!refs?.some((r) => sameRef(r, target));
  async function toggle() {
    if (busy || !refs) return;
    setBusy(true);
    setNote("");
    try {
      if (
        !saved &&
        !(await fetchPublicCatalog()).some((x) => sameRef(x, target))
      ) {
        setNote("Материал больше недоступен. Обновите страницу.");
        return;
      }
      if (change(target, !saved))
        setNote(
          saved ? "Убрано из списка." : "Сохранено только в этом браузере.",
        );
    } catch {
      setNote("Не удалось проверить публикацию. Список не изменён.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.saveControl} data-traveler-save={target.kind}>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          aria-pressed={saved}
          disabled={refs === null || busy}
          onClick={toggle}
        >
          {saved ? "Сохранено у меня" : "Сохранить у себя"}
        </button>
        {extraAction}
        {/* A full navigation keeps previously loaded site analytics out of the private-list document. */}
        <a href="/my#saved" className={`${styles.secondary} ${styles.myAction}`}>
          {myLabel ?? "Мой Иркутск"}
        </a>
      </div>
      <p role="status" className={styles.hint}>
        {problem || note || "Без регистрации, только на этом устройстве."}
      </p>
    </div>
  );
}
