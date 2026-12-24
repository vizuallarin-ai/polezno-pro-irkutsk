import type { Where } from "payload";
import { ACTIVE_LEAD_STATUSES, OWNER_TIMEZONE, UNSCHEDULED_SIGNAL_STATUSES, calendarDateInTimeZone } from "@/lib/leads/crm";

/** One filter definition for the database and the admin list URL. The current
 * project is Irkutsk only; its UTC+08 civil day has no DST. */
export type TodayPeriod = 1 | 7 | 30;
export function todayPeriod(value: unknown): TodayPeriod {
  if (value === "1" || value === 1) return 1;
  if (value === "30" || value === 30) return 30;
  return 7;
}

const DAY = 86_400_000;
const dateOnly = (x: number) => new Date(x).toISOString();
export function todayFilters(now: Date, period: TodayPeriod) {
  const localDate = calendarDateInTimeZone(now, OWNER_TIMEZONE);
  const start = Date.parse(`${localDate}T00:00:00+08:00`);
  const instant = now.toISOString();
  const tomorrow = dateOnly(start + DAY);
  const weekEnd = dateOnly(start + 7 * DAY);
  const periodStart = dateOnly(start - (period - 1) * DAY);
  const active: Where = { status: { in: [...ACTIVE_LEAD_STATUSES] } };
  const draft: Where = { status: { equals: "draft" } };
  const published: Where = { status: { equals: "published" } };
  const working: Where = { status: { in: ["draft", "published"] } };
  // Flat missing-field alternatives keep dashboard list URLs inside Payload's
  // qs parser depth (the Local API accepts arbitrarily nested Where objects).
  function missing(field: string): Where[] { return [{ [field]: { exists: false } }, { [field]: { equals: "" } }]; }

  return {
    localDate, instant, tomorrow, weekEnd, periodStart,
    filters: {
      published,
      draft,
      photosPublished: { and: [published, { moderationStatus: { equals: "approved" } }] } as Where,
      photosPending: { moderationStatus: { in: ["pending", "needs_review"] } } as Where,
      photoRights: { and: [working, { or: [
        { permissionConfirmed: { equals: false } }, { permissionConfirmed: { exists: false } },
        { rightsType: { equals: "unknown" } }, { rightsType: { exists: false } },
        { and: [{ rightsType: { equals: "licensed" } }, { or: [...missing("licenseText"), ...missing("sourceUrl"), ...missing("authorName")] }] },
      ] }] } as Where,
      eventsIncomplete: { and: [working, { or: [{ startDate: { exists: false } }, ...missing("venue")] }] } as Where,
      eventsWeek: { and: [published, { startDate: { greater_than_equal: instant } }, { startDate: { less_than: weekEnd } }] } as Where,
      leadsNew: { status: { equals: "new" } } as Where,
      leadsReceived: { and: [{ status: { not_equals: "spam" } }, { createdAt: { greater_than_equal: periodStart } }, { createdAt: { less_than_equal: instant } }] } as Where,
      leadsOverdue: { and: [active, { nextContactAt: { less_than: instant } }, { nextContactAt: { exists: true } }] } as Where,
      leadsDueToday: { and: [active, { nextContactAt: { greater_than_equal: instant } }, { nextContactAt: { less_than: tomorrow } }] } as Where,
      leadsUnscheduled: { and: [{ status: { in: [...UNSCHEDULED_SIGNAL_STATUSES] } }, { nextContactAt: { exists: false } }] } as Where,
      leadsWeek: { and: [active, { nextContactAt: { greater_than_equal: instant } }, { nextContactAt: { less_than: weekEnd } }] } as Where,
    },
  };
}

/** Payload admin list uses qs-style nested where parameters. Only trusted
 * internally derived filters are allowed, encoded without names or contacts. */
export function todayListHref(collection: string, where?: Where, sort?: string): string {
  const base = `/admin/collections/${encodeURIComponent(collection)}`;
  const pairs: string[] = [];
  function walk(key: string, value: unknown): void {
    if (value == null) return;
    if (Array.isArray(value)) { value.forEach((v, i) => walk(`${key}[${i}]`, v)); return; }
    if (typeof value === "object") { Object.entries(value).forEach(([k, v]) => walk(`${key}[${k}]`, v)); return; }
    pairs.push(`${key}=${encodeURIComponent(String(value))}`);
  }
  if (where) walk("where", where);
  if (sort) pairs.push(`sort=${encodeURIComponent(sort)}`);
  return pairs.length ? `${base}?${pairs.join("&")}` : base;
}
export function todayEditHref(collection: string, id: string | number): string {
  return `/admin/collections/${encodeURIComponent(collection)}/${encodeURIComponent(String(id))}`;
}
