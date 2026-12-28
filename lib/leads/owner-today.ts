import {isNativeLeadId,parseNativeLeadId} from "./native-id";

/** OP1 presents independent existing CRM counters, never their sum. */
export const OWNER_TODAY_BUCKETS = [
  { bucket: "overdue", label: "Просрочено", detail: "Следующий контакт уже прошёл" },
  { bucket: "today", label: "На сегодня", detail: "Следующий контакт сегодня" },
  { bucket: "new", label: "Новые", detail: "Ещё не обработаны" },
  { bucket: "unscheduled", label: "Без следующего шага", detail: "Контакт ещё не назначен" },
] as const;
export type OwnerTodayBucket = typeof OWNER_TODAY_BUCKETS[number]["bucket"];
export type OwnerLeadBucket = OwnerTodayBucket | "all";
export function ownerLeadBucket(value: unknown): OwnerLeadBucket {
  return OWNER_TODAY_BUCKETS.some(item => item.bucket === value) ? value as OwnerTodayBucket : "all";
}
export function ownerLeadHref(bucket: OwnerLeadBucket = "all") {
  return "/owner-control/inbox?view=leads" + (bucket === "all" ? "" : "&bucket=" + bucket);
}
/** Only a canonical positive integer from a private link; arrays and coercions are invalid. */
export function ownerLeadId(value: unknown): number | undefined {
  return parseNativeLeadId(value);
}
/** Browser history can restore older server props; only the current URL may auto-open. */
export function ownerLeadFromLocation(url:URL):number|undefined {
 const views=url.searchParams.getAll("view"),ids=url.searchParams.getAll("leadId");
 return url.pathname==="/owner-control/inbox"&&views.length===1&&views[0]==="leads"&&ids.length===1
  ? ownerLeadId(ids[0]) : undefined;
}
export function ownerInboxLeadHref(id: unknown): string {
  return isNativeLeadId(id)
    ? ownerLeadHref() + "&leadId=" + id
    : ownerLeadHref();
}
export function ownerTodayCounts(value: unknown): Record<OwnerTodayBucket, number> | null {
  if (!value || typeof value !== "object") return null;
  const data = value as { role?: unknown; totals?: Record<string, unknown> };
  if (data.role !== "admin" || !data.totals || typeof data.totals !== "object") return null;
  const result = {} as Record<OwnerTodayBucket, number>;
  const total = data.totals.all;
  if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) return null;
  for (const {bucket} of OWNER_TODAY_BUCKETS) {
    const count = data.totals[bucket];
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0 || count > total) return null;
    result[bucket] = count;
  }
  // These three follow-up buckets are mutually exclusive; status new can overlap them.
  if (result.overdue + result.today + result.unscheduled > total) return null;
  return result;
}

/** Optional context narrows the already-authenticated native CRM route, never grants access. */
export function ownerContextMatches(expected: string|null, role: unknown, id:number): boolean {
  return expected === null || (role === "admin" && expected === String(id));
}