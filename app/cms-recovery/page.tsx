"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

export default function RecoveryPage() {
  const token = useRef("");
  const [state, setState] = useState<"ready" | "saving" | "invalid" | "done">("ready");
  const [error, setError] = useState("");

  useEffect(() => {
    if (token.current) return;
    token.current = location.hash.slice(1);
    history.replaceState(history.state, "", location.pathname);
    if (!/^[a-f0-9]{40}$/.test(token.current)) setState("invalid");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = data.get("password");
    if (password !== data.get("confirm")) return setError("Пароли не совпадают.");
    setError("");
    setState("saving");
    try {
      const response = await fetch("/api/users/reset-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.current, password }),
        credentials: "omit", redirect: "error",
      });
      if (response.ok) {
        token.current = "";
        form.reset();
        return setState("done");
      }
      if ([400, 403].includes(response.status)) return setState("invalid");
    } catch { /* Allow retry after a network error. */ }
    setError("Не удалось сохранить пароль. Попробуйте ещё раз.");
    setState("ready");
  }

  return (
    <html lang="ru">
      <head><title>Новый пароль — Полезно про Иркутск</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="referrer" content="no-referrer" /></head>
      <body>
        <main style={{ maxWidth: "26rem", margin: "10vh auto", padding: "1rem", fontFamily: "system-ui" }}>
          <h1>Новый пароль</h1>
          {state === "done" ? <p>Пароль сохранён. <a href="/admin/login">Войти в панель управления</a></p>
            : state === "invalid" ? <p>Ссылка недействительна или устарела. <a href="/admin/forgot">Запросить новую ссылку</a></p>
            : <form onSubmit={submit} style={{ display: "grid", gap: "1rem" }}>
              <label htmlFor="password">Новый пароль (от 12 символов)</label>
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
              <label htmlFor="confirm">Повторите пароль</label>
              <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
              <button disabled={state === "saving"} type="submit">Сохранить пароль</button>
              <span role="alert">{error}</span>
            </form>}
        </main>
      </body>
    </html>
  );
}
