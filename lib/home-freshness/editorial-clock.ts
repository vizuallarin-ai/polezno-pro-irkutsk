import { addCalendarDays, irkutskDay, irkutskMidnight, parseEventInstant } from "@/lib/events/calendar";

export const EDITORIAL_DAYS = 7 as const;
export type PublicationClock = { value: unknown; precision: "civil" | "instant" };
export type EditorialClock = { kind: "published" | "announcement"; date: string; time: number; precision: "civil" | "instant" };

/** Today and the preceding six Irkutsk calendar dates; eighth day drops at local midnight. */
export function editorialWindowStart(now: Date): string {
  return irkutskMidnight(addCalendarDays(irkutskDay(now), 1 - EDITORIAL_DAYS));
}

/** Shared home/archive clock. A real later editorial action wins; an older or
 * equal announcement is not a second publication. A civil-only source cannot
 * prove a same-day announcement was later than the original publication. */
export function effectiveEditorialClock(publication: PublicationClock | undefined, announcementAt: unknown, now: Date, archive = false): EditorialClock | undefined {
  const at = now.getTime();
  if (!Number.isFinite(at)) return;
  let clock: EditorialClock | undefined;
  if (publication) {
    const {value, precision} = publication;
    const instant = parseEventInstant(value);
    if (!instant || typeof value !== "string") return; // explicit bad source must not be rescued by announcement
    if (precision === "civil") {
      const day = irkutskDay(instant.ms);
      if (day > irkutskDay(now)) return;
      clock = {kind:"published", date:day, time:Date.parse(irkutskMidnight(day)), precision};
    } else if (precision === "instant" && instant.ms <= at) {
      clock = {kind:"published", date:value, time:instant.ms, precision};
    } else return;
  }
  const announcement = parseEventInstant(announcementAt);
  if (announcement && typeof announcementAt === "string" && announcement.ms <= at &&
      (!clock || (clock.precision === "civil" ? irkutskDay(announcement.ms) > clock.date : announcement.ms > clock.time))) {
    clock = {kind:"announcement", date:announcementAt, time:announcement.ms, precision:"instant"};
  }
  if (!clock || (!archive && clock.time < Date.parse(editorialWindowStart(now)))) return;
  return clock;
}
