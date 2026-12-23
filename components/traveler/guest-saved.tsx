"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  projectSaved,
  publicHref,
  type CatalogItem,
} from "@/lib/traveler/guest";
import { fetchPublicCatalog, useSaved } from "./use-saved";
import styles from "./traveler.module.css";

type Status = { state: "reading" | "failed" | "ready"; items: CatalogItem[] };
const initial: Status = { state: "reading", items: [] };
export function GuestSaved() {
  const { refs, problem, refresh, change, clear } = useSaved();
  const [catalog, setCatalog] = useState<Status>(initial);
  const [retry, setRetry] = useState(0),
    [confirming, setConfirming] = useState(false),
    [note, setNote] = useState("");
  const needsCatalog = !!refs?.length;
  useEffect(() => {
    // Re-check the current PUBLIC directory on returning to a tab/page, including the back/forward cache.
    // Saved ids never leave this browser, even as a query string or a request body.
    if (!needsCatalog) return;
    let active = true,
      controller: AbortController | undefined;
    function off() {
      controller?.abort();
      setCatalog(initial);
    }
    function offline() {
      controller?.abort();
      setCatalog({ state: "failed", items: [] });
    }
    async function read() {
      if (document.visibilityState === "hidden") {
        off();
        return;
      }
      controller?.abort();
      const req = new AbortController();
      controller = req;
      setCatalog(initial);
      try {
        const items = await fetchPublicCatalog(req.signal);
        if (active && !req.signal.aborted)
          setCatalog({ state: "ready", items });
      } catch {
        if (active && !req.signal.aborted)
          setCatalog({ state: "failed", items: [] });
      }
    }
    void read();
    const update = () => {
      void read();
    };
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    window.addEventListener("offline", offline);
    window.addEventListener("pageshow", update);
    window.addEventListener("pagehide", off);
    document.addEventListener("visibilitychange", update);
    return () => {
      active = false;
      controller?.abort();
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", offline);
      window.removeEventListener("pageshow", update);
      window.removeEventListener("pagehide", off);
      document.removeEventListener("visibilitychange", update);
    };
  }, [needsCatalog, retry]);
  const entries =
    catalog.state === "ready" && refs ? projectSaved(refs, catalog.items) : [];
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#saved">
        К сохранённому
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link prefetch={false} href="/" className={styles.brand}>
            Полезно про Иркутск
          </Link>
          <span className={styles.guest}>Гостевой режим</span>
        </div>
      </header>
      <main id="saved" className={styles.main}>
        <div className={styles.intro}>
          <span className={styles.kicker}>Личный путеводитель</span>
          <h1 className={styles.title}>Мой Иркутск</h1>
          <p className={styles.lead}>
            Откладывайте городские места и маршруты, чтобы вернуться к ним перед
            прогулкой.
          </p>
        </div>
        <div className={styles.grid}>
          <section
            className={styles.collection}
            aria-labelledby="guest-heading"
          >
            <div className={styles.sectionHead}>
              <h2 id="guest-heading">Сохранённое</h2>
              {refs !== null && (
                <span
                  className={styles.count}
                  aria-label={"Записей в этом браузере: " + refs.length}
                >
                  {refs.length}
                </span>
              )}
            </div>
            {refs === null && !problem && (
              <p role="status">Открываем список на этом устройстве…</p>
            )}
            {problem && (
              <div className={styles.error} role="status">
                <p>{problem}</p>
                <button className={styles.secondary} onClick={refresh}>
                  Проверить снова
                </button>
              </div>
            )}
            {refs && refs.length === 0 && (
              <div className={styles.empty}>
                <span className={styles.bookmark} aria-hidden="true">
                  <svg viewBox="0 0 32 32">
                    <path
                      d="M8 5h16v23l-8-5-8 5Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                  </svg>
                </span>
                <h3>Что хочется увидеть?</h3>
                <p>
                  На странице места или маршрута нажмите «Сохранить у себя».
                  Здесь появится ваша первая запись.
                </p>
                <div className={styles.actions}>
                  <Link className={styles.primary} href="/#home-places">
                    Найти место
                  </Link>
                  <Link className={styles.secondary} href="/map">
                    Открыть каталог
                  </Link>
                </div>
              </div>
            )}
            {needsCatalog && catalog.state === "reading" && (
              <p role="status">
                Проверяем, какие материалы по-прежнему опубликованы…
              </p>
            )}
            {needsCatalog && catalog.state === "failed" && (
              <div className={styles.error} role="status">
                <h3>Не удалось открыть каталог</h3>
                <p>
                  Список остался в браузере. Без связи мы не показываем
                  устаревшие карточки.
                </p>
                <button
                  className={styles.secondary}
                  onClick={() => setRetry((x) => x + 1)}
                >
                  Попробовать ещё раз
                </button>
              </div>
            )}
            {needsCatalog && catalog.state === "ready" && (
              <ul className={styles.list}>
                {entries.map(({ ref, item }) => (
                  <li key={ref.kind + ":" + ref.id}>
                    <div>
                      <small>
                        {ref.kind === "place" ? "Место" : "Маршрут"}
                      </small>
                      {item ? (
                        <Link
                          href={publicHref(item)}
                          prefetch={false}
                          className={styles.itemTitle}
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <span className={styles.itemTitle}>
                          Материал больше недоступен
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label={
                        "Убрать: " + (item?.title ?? "недоступный материал")
                      }
                      onClick={() => {
                        if (change(ref, false))
                          setNote("Запись убрана из списка.");
                      }}
                    >
                      Убрать
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.hint} role="status">
              {note}
            </p>
          </section>
          <aside className={styles.aside}>
            <span className={styles.kicker}>На этом устройстве</span>
            <h2>Без регистрации</h2>
            <p>
              Список хранится только в этом браузере. На другом устройстве он не
              появится. Если очистить данные сайта, сохранения исчезнут.
            </p>
            {(needsCatalog || problem) && (
              <div className={styles.clear}>
                {confirming ? (
                  <>
                    <p>Удалить весь список из этого браузера?</p>
                    <div className={styles.actions}>
                      <button
                        className={styles.secondary}
                        onClick={() => {
                          if (clear()) {
                            setConfirming(false);
                            setNote("Список очищен.");
                          }
                        }}
                      >
                        Да, очистить
                      </button>
                      <button
                        className={styles.remove}
                        onClick={() => setConfirming(false)}
                      >
                        Оставить
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    className={styles.remove}
                    onClick={() => setConfirming(true)}
                  >
                    Очистить список
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
        <Link href="/" prefetch={false} className={styles.back}>
          ← На главную
        </Link>
      </main>
    </div>
  );
}
