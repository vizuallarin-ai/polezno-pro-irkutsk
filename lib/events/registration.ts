import { buildContactHref } from "@/lib/cta-constants";
import { classifyMediaPath } from "@/lib/media-file-barrier";
import { publicMediaSignal } from "@/lib/search/media";
import { isValidSlug } from "@/lib/slug";
import { addCalendarDays, calendarEventRange, irkutskDay, irkutskMidnight, parseEventInstant, projectCalendarEvent, type CalendarEvent } from "./calendar";

export const EVENT_REGISTRATION_SOURCES = ["event-register-list", "event-register-detail"] as const;
export type EventRegistrationSource = typeof EVENT_REGISTRATION_SOURCES[number];

export function isEventRegistrationSource(value: unknown): value is EventRegistrationSource {
  return typeof value === "string" && EVENT_REGISTRATION_SOURCES.some(source => source === value);
}

export function eventRegistrationHref(slug: string, sourceBlock: EventRegistrationSource) {
  if (!isValidSlug(slug) || !isEventRegistrationSource(sourceBlock)) throw new Error("Invalid event registration context");
  return buildContactHref({ intent: "event", slug, sourceBlock });
}

/** Actual city instants; the legacy saved isPast flag is not authoritative. */
export function eventIsUpcoming(input: object, now = new Date()): boolean {
  const event = projectCalendarEvent(input);
  if (!event || !Number.isFinite(now.getTime())) return false;
  const start = parseEventInstant(event.startDate);
  if (!start) return false;
  if (start.ms >= now.getTime()) return true;
  const end = parseEventInstant(event.endDate);
  if (!end || end.ms < start.ms) return false;
  const effectiveEnd = end.dateOnly ? Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(end.ms), 1))) : end.ms;
  return effectiveEnd > now.getTime();
}

export function canRegisterForEvent(input: object, now = new Date()): boolean {
  return (input as { hasApplicationForm?: unknown }).hasApplicationForm === true && eventIsUpcoming(input, now);
}

/** Exact dates/times remain visible as text; poster is not the only accessible source. */
export function eventDateTimeLabel(event: CalendarEvent): string {
  const range = calendarEventRange(event);
  if (!event.startTime) return range;
  if (!event.endTime) return `${range}, ${event.startTime}`;
  if (event.firstDay === event.endDay) return `${range}, ${event.startTime} - ${event.endTime}`;
  return `${range}, начало ${event.startTime}, окончание ${event.endTime}`;
}

/** Public invitations need a year, but cross-year ranges already show both years. */
export function eventPublicDateLabel(event: CalendarEvent): string {
  const label = eventDateTimeLabel(event);
  return event.firstDay.slice(0,4) === event.lastDay.slice(0,4) ? `${label} · ${event.firstDay.slice(0,4)}` : label;
}

/** Public original only. Do not pass hydrated media documents or cropped derivatives. */
export function publicEventPoster(raw: unknown, title: string) {
  const media = publicMediaSignal(raw);
  if (!media?.url || /[?#]/u.test(media.url)) return null;
  const file = classifyMediaPath(media.url);
  if (file.kind !== "managed" || file.filename.startsWith("pending-")) return null;
  const { width, height } = raw as { width?: unknown; height?: unknown };
  const valid = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 20000;
  const dimensions = valid(width) && valid(height) ? { width, height } : { width: 1080, height: 1920 };
  return { url: file.nativePath, alt: media.alt?.trim() || `Афиша: ${title}`, ...dimensions };
}
