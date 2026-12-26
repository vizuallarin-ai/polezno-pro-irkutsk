"use client";

import { useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { sharePublicTarget, type PublicShareTarget, type ShareOutcome } from "@/lib/public-share";
import styles from "./share-button.module.css";

export function ShareButton({ kind, slug, title, publicDate }: PublicShareTarget) {
  const busy = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  async function activate() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setOutcome(null);
    const result = await sharePublicTarget({ kind, slug, title, publicDate }, window.location.origin, {
      share: typeof navigator.share === "function" ? (payload) => navigator.share(payload) : undefined,
      canShare: typeof navigator.canShare === "function" ? (payload) => navigator.canShare(payload) : undefined,
      copy: typeof navigator.clipboard?.writeText === "function" ? (url) => navigator.clipboard.writeText(url) : undefined,
    });
    setOutcome(result);
    setPending(false);
    busy.current = false;
  }
  return (
    <div className={styles.control} data-public-share={kind}>
      <button type="button" className={`sh-button sh-button--secondary ${styles.button}`} onClick={activate}
        aria-busy={pending} disabled={pending} aria-label={`Поделиться: ${title}`}>
        <Share2 size={16} aria-hidden="true" /> Поделиться
      </button>
      <p className={styles.status} role="status">
        {outcome?.state === "shared" ? "Ссылка передана в меню отправки." :
          outcome?.state === "copied" ? "Ссылка скопирована." :
          outcome?.state === "manual" ? "Скопируйте ссылку вручную." :
          outcome?.state === "unavailable" ? "Ссылкой можно поделиться с опубликованного сайта." : ""}
      </p>
      {outcome?.state === "manual" && (
        <input ref={inputRef} className={styles.manual} type="url" readOnly value={outcome.url}
          aria-label="Публичная ссылка для копирования" onFocus={() => inputRef.current?.select()}
          onClick={() => inputRef.current?.select()} />
      )}
    </div>
  );
}