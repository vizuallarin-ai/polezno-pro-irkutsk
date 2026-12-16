/**
 * Demo-данные из кода — только для локальной разработки без БД
 * или при явном ALLOW_DEMO_FALLBACK=true. Значение false всегда отключает их.
 *
 * Production is fail-closed: missing DATABASE_URL does NOT enable demo.
 * Opt-in only via ALLOW_DEMO_FALLBACK=true (discouraged on the public site).
 */
export function allowDemoFallback(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  if (env.ALLOW_DEMO_FALLBACK === "true") return true;
  if (env.ALLOW_DEMO_FALLBACK === "false") return false;
  if (env.NODE_ENV === "production") return false;
  return !env.DATABASE_URL;
}
